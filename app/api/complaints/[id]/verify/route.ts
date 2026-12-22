import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import {
  escalateComplaint,
  getComplaint,
  getPolicyConfig,
  recordAuditLog,
  saveUploadToDb,
  submitCitizenVerification,
  upsertSyncedComplaint,
} from "@/lib/db";
import { sendComplaintLifecycleEmail } from "@/lib/email";
import { verifyComplaintEvidence } from "@/lib/evidence";
import {
  buildUpdatedSyncCookie,
  CITIZEN_SYNC_COOKIE,
  resolveCitizenIdFromCookies,
  saveUploadedImage,
  verifyCitizenSyncCookie,
  verifySameOrigin,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_DECISIONS = new Set([
  "verified",
  "partially_resolved",
  "evidence_mismatch",
  "disputed",
]);

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }

  const { id } = await context.params;
  const cookieStore = await cookies();
  const citizenId = resolveCitizenIdFromCookies(cookieStore);
  if (citizenId) {
    const syncRaw = cookieStore.get(CITIZEN_SYNC_COOKIE)?.value;
    for (const item of verifyCitizenSyncCookie(syncRaw)) {
      if (item.id === id) {
        upsertSyncedComplaint(item, citizenId);
      }
    }
  }

  const existing = getComplaint(id);
  if (!existing) {
    return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
  }

  if (!citizenId || existing.citizen_id !== citizenId) {
    return NextResponse.json(
      { error: "Not authorised to verify this complaint." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const payload = (body ?? {}) as {
    decision?: unknown;
    note?: unknown;
    photo?: unknown;
  };

  if (typeof payload.decision !== "string" || !VALID_DECISIONS.has(payload.decision)) {
    return NextResponse.json(
      { error: "Invalid verification decision." },
      { status: 400 },
    );
  }
  const decision = payload.decision as
    | "verified"
    | "partially_resolved"
    | "evidence_mismatch"
    | "disputed";

  const note = typeof payload.note === "string" ? payload.note.trim().slice(0, 800) : "";
  let photo: string | null = null;
  if (payload.photo !== undefined && payload.photo !== null) {
    const saved = saveUploadedImage(payload.photo, 2_000_000);
    if (!saved.ok) {
      return NextResponse.json(
        { error: saved.error || "Invalid verification image." },
        { status: 400 },
      );
    }
    saveUploadToDb(saved.filename, saved.mime, saved.base64Data);
    photo = saved.url;
  }

  if (decision !== "verified" && note.length < 4) {
    return NextResponse.json(
      { error: "Please briefly explain what remains unresolved or mismatched." },
      { status: 400 },
    );
  }

  const updated = submitCitizenVerification(id, {
    decision,
    note: note || null,
    photo,
  });

  // Automatically escalate to the next higher authority when a citizen disputes completion
  let finalComplaint = updated;
  if (updated && decision !== "verified") {
    const config = getPolicyConfig();
    const targetLevel = Math.min(2, (updated.escalation_level ?? 0) + 1);
    const escalatedTo =
      targetLevel >= 2 ? "Level 4 · Municipal Administrator" : "Level 3 · Department Supervisor";
    const esc = escalateComplaint({
      complaintId: id,
      targetLevel,
      escalatedTo,
      reason: `Citizen disputed completion: ${note}`,
      triggerType: "disputed",
      requestedBy: "Citizen",
      requestedByRole: "citizen",
      nextActionRequired: `${escalatedTo} to compare citizen and team evidence`,
      deadlineHours: config.supervisor_response_hours,
    });
    if (esc.complaint) finalComplaint = esc.complaint;
  }

  const evidence = finalComplaint ? verifyComplaintEvidence(finalComplaint) : null;

  recordAuditLog({
    actor: citizenId,
    role: "citizen",
    action: `citizen_verification_${decision}`,
    targetId: id,
    details: evidence ? `Evidence outcome: ${evidence.outcome}` : undefined,
  });

  const emailDelivery = finalComplaint
    ? await sendComplaintLifecycleEmail(
        finalComplaint,
        decision === "verified" ? "complaint_verified" : "citizen_disputed",
      )
    : null;

  const res = NextResponse.json({ complaint: finalComplaint, evidence, emailDelivery });
  if (finalComplaint) {
    const synced = buildUpdatedSyncCookie(cookieStore.get(CITIZEN_SYNC_COOKIE)?.value, finalComplaint);
    res.cookies.set(CITIZEN_SYNC_COOKIE, synced, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 180,
    });
  }
  return res;
}
