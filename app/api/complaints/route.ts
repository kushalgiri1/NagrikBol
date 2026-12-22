import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import {
  checkRateLimit,
  createComplaint,
  listComplaints,
  recordAuditLog,
  saveUploadToDb,
  upsertSyncedComplaint,
} from "@/lib/db";
import { findDuplicateCandidates } from "@/lib/duplicates";
import { sendComplaintLifecycleEmail } from "@/lib/email";
import {
  CITIZEN_COOKIE,
  CITIZEN_SYNC_COOKIE,
  isHttpsRequest,
  resolveCitizenIdFromCookies,
  saveUploadedImage,
  signCitizenId,
  signCitizenSyncCookie,
  verifyCitizenSyncCookie,
  verifySameOrigin,
} from "@/lib/security";
import {
  CATEGORIES,
  LANGUAGES,
  URGENCIES,
  type Category,
  type Language,
  type Urgency,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_TOTAL_PHOTO_BYTES = 3_000_000;

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function GET() {
  const store = await cookies();
  const citizenId = resolveCitizenIdFromCookies(store);
  if (!citizenId) {
    return NextResponse.json({ complaints: [] }, { headers: { "Cache-Control": "no-store" } });
  }
  const synced = verifyCitizenSyncCookie(store.get(CITIZEN_SYNC_COOKIE)?.value);
  for (const item of synced) {
    upsertSyncedComplaint(item, citizenId);
  }
  return NextResponse.json(
    { complaints: listComplaints({ citizenId }) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }

  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`complaint:${clientIp}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before submitting again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const payload = (body ?? {}) as Record<string, unknown>;

  const language = LANGUAGES.includes(payload.language as Language)
    ? (payload.language as Language)
    : null;
  const category = CATEGORIES.includes(payload.category as Category)
    ? (payload.category as Category)
    : null;
  const urgency = URGENCIES.includes(payload.urgency as Urgency)
    ? (payload.urgency as Urgency)
    : null;

  const description = text(payload.description, 2000);
  const location = text(payload.location, 240);
  const duration = text(payload.duration, 120);
  const rawEmail = text(payload.email, 160);
  const citizenEmail =
    rawEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : null;

  const rawPhotos = Array.isArray(payload.photos) ? payload.photos.slice(0, 3) : [];
  const photos: string[] = [];
  let totalPhotoBytes = 0;
  for (const item of rawPhotos) {
    const saved = saveUploadedImage(item);
    if (!saved.ok) {
      return NextResponse.json(
        { error: saved.error || "Invalid image upload." },
        { status: 400 },
      );
    }
    totalPhotoBytes += saved.byteLength;
    if (totalPhotoBytes > MAX_TOTAL_PHOTO_BYTES) {
      return NextResponse.json({ error: "Photographs are too large." }, { status: 413 });
    }
    saveUploadToDb(saved.filename, saved.mime, saved.base64Data);
    photos.push(saved.url);
  }

  if (!language || !category || !urgency) {
    return NextResponse.json(
      { error: "Language, category and urgency are required." },
      { status: 400 },
    );
  }
  if (description.length < 6) {
    return NextResponse.json(
      { error: "A short description is required." },
      { status: 400 },
    );
  }
  if (location.length < 3) {
    return NextResponse.json(
      { error: "A location is required. We never guess it." },
      { status: 400 },
    );
  }
  if (duration.length < 1) {
    return NextResponse.json({ error: "Duration is required." }, { status: 400 });
  }

  const cookieStore = await cookies();
  let citizenId = resolveCitizenIdFromCookies(cookieStore);
  const isNewCitizen = !citizenId;
  if (!citizenId) citizenId = crypto.randomUUID();

  const existingPool = listComplaints();
  const duplicateCandidates = findDuplicateCandidates(
    { category, location, description },
    existingPool,
  );

  const lat =
    typeof payload.lat === "number" && Number.isFinite(payload.lat) ? payload.lat : null;
  const lng =
    typeof payload.lng === "number" && Number.isFinite(payload.lng) ? payload.lng : null;
  const safetyRisk = payload.safety_risk === true;
  const ward = text(payload.ward, 80) || null;
  const idempotencyKey = text(payload.idempotency_key, 80) || null;

  const complaint = createComplaint(citizenId, {
    language,
    category,
    description,
    location,
    duration,
    urgency,
    photos,
    citizen_email: citizenEmail,
    lat,
    lng,
    safety_risk: safetyRisk,
    ward,
    idempotency_key: idempotencyKey,
  });

  const emailDelivery = await sendComplaintLifecycleEmail(complaint, "complaint_submitted");

  recordAuditLog({
    actor: citizenId,
    role: "citizen",
    action: "complaint_created",
    targetId: complaint.id,
    details: `${category} at ${location}`,
  });

  const response = NextResponse.json(
    { complaint, duplicateCandidates, emailDelivery },
    { status: 201 },
  );
  const secure = isHttpsRequest(request);
  if (isNewCitizen) {
    response.cookies.set(CITIZEN_COOKIE, signCitizenId(citizenId), {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  const priorSynced = verifyCitizenSyncCookie(cookieStore.get(CITIZEN_SYNC_COOKIE)?.value).filter(
    (item) => item.citizen_id === citizenId && item.id !== complaint.id,
  );
  const nextSynced = [
    {
      id: complaint.id,
      citizen_id: complaint.citizen_id,
      language: complaint.language,
      category: complaint.category,
      description: complaint.description,
      location: complaint.location,
      duration: complaint.duration,
      urgency: complaint.urgency,
      status: complaint.status,
      resolution_note: complaint.resolution_note,
      assigned_org: complaint.assigned_org,
      assigned_team: complaint.assigned_team ?? null,
      department_name: complaint.department_name ?? null,
      created_at: complaint.created_at,
      updated_at: complaint.updated_at,
    },
    ...priorSynced,
  ];
  response.cookies.set(CITIZEN_SYNC_COOKIE, signCitizenSyncCookie(nextSynced), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
