import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { escalateComplaint, getComplaint, getPolicyConfig } from "@/lib/db";
import { resolveCitizenIdFromCookies, verifySameOrigin } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
  const citizenId = resolveCitizenIdFromCookies(cookieStore);
  if (!citizenId || existing.citizen_id !== citizenId) {
    return NextResponse.json(
      { error: "Not authorised to escalate this complaint." },
      { status: 403 },
    );
  }

  if (existing.status === "resolved") {
    return NextResponse.json(
      { error: "Resolved complaints cannot be escalated." },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const payload = (body ?? {}) as { reason?: unknown };
  const reason =
    typeof payload.reason === "string" ? payload.reason.trim().slice(0, 500) : "";
  if (reason.length < 5) {
    return NextResponse.json(
      { error: "Please tell us why you want to send this to a higher officer." },
      { status: 400 },
    );
  }

  const config = getPolicyConfig();
  const nextLevel = Math.min(2, (existing.escalation_level ?? 0) + 1);
  const escalatedTo =
    nextLevel >= 2 ? "Level 4 · Municipal Administrator" : "Level 3 · Department Supervisor";

  const result = escalateComplaint({
    complaintId: id,
    targetLevel: nextLevel,
    escalatedTo,
    reason,
    triggerType: "citizen_request",
    requestedBy: "Citizen",
    requestedByRole: "citizen",
    nextActionRequired: `${escalatedTo} to review citizen escalation and take action`,
    deadlineHours: config.supervisor_response_hours,
  });

  if (!result.escalated) {
    return NextResponse.json(
      { error: `Complaint is already escalated to ${escalatedTo}.` },
      { status: 409 },
    );
  }

  return NextResponse.json({ complaint: result.complaint, escalated: true });
}
