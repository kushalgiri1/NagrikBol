import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getComplaint, recordAuditLog, submitCitizenVerification } from "@/lib/db";
import { sendComplaintLifecycleEmail } from "@/lib/email";
import { verifyComplaintEvidence } from "@/lib/evidence";
import {
  CITIZEN_COOKIE,
  validateImageDataUrl,
  verifyCitizenToken,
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
  const existing = getComplaint(id);
  if (!existing) {
    return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
  }

  const cookieStore = await cookies();
  const citizenId = verifyCitizenToken(cookieStore.get(CITIZEN_COOKIE)?.value);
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
    const check = validateImageDataUrl(payload.photo, 2_000_000);
    if (!check.valid) {
      return NextResponse.json(
        { error: check.error || "Invalid verification image." },
        { status: 400 },
      );
    }
    photo = payload.photo as string;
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

  const evidence = updated ? verifyComplaintEvidence(updated) : null;

  recordAuditLog({
    actor: citizenId,
    role: "citizen",
    action: `citizen_verification_${decision}`,
    targetId: id,
    details: evidence ? `Evidence outcome: ${evidence.outcome}` : undefined,
  });

  const emailDelivery = updated
    ? await sendComplaintLifecycleEmail(
        updated,
        decision === "verified" ? "complaint_verified" : "citizen_disputed",
      )
    : null;

  return NextResponse.json({ complaint: updated, evidence, emailDelivery });
}
