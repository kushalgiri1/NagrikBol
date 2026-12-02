import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import {
  checkRateLimit,
  createComplaint,
  listComplaints,
  recordAuditLog,
} from "@/lib/db";
import { findDuplicateCandidates } from "@/lib/duplicates";
import { sendComplaintLifecycleEmail } from "@/lib/email";
import {
  CITIZEN_COOKIE,
  signCitizenId,
  validateImageDataUrl,
  verifyCitizenToken,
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
  const citizenId = verifyCitizenToken(store.get(CITIZEN_COOKIE)?.value);
  if (!citizenId) {
    return NextResponse.json({ complaints: [] }, { headers: { "Cache-Control": "no-store" } });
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
  for (const item of rawPhotos) {
    const check = validateImageDataUrl(item);
    if (!check.valid) {
      return NextResponse.json(
        { error: check.error || "Invalid image upload." },
        { status: 400 },
      );
    }
    photos.push(item as string);
  }

  const totalPhotoBytes = photos.reduce((sum, photo) => sum + photo.length, 0);
  if (totalPhotoBytes > MAX_TOTAL_PHOTO_BYTES) {
    return NextResponse.json({ error: "Photographs are too large." }, { status: 413 });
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
  let citizenId = verifyCitizenToken(cookieStore.get(CITIZEN_COOKIE)?.value);
  const isNewCitizen = !citizenId;
  if (!citizenId) citizenId = crypto.randomUUID();

  const existingPool = listComplaints();
  const duplicateCandidates = findDuplicateCandidates(
    { category, location, description },
    existingPool,
  );

  const complaint = createComplaint(citizenId, {
    language,
    category,
    description,
    location,
    duration,
    urgency,
    photos,
    citizen_email: citizenEmail,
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
  if (isNewCitizen) {
    response.cookies.set(CITIZEN_COOKIE, signCitizenId(citizenId), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && process.env.NAGRIKBOL_ALLOW_HTTP !== "true",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return response;
}
