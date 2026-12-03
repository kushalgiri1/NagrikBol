import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { analyzeAccountability } from "@/lib/accountability";
import {
  appendComplaintHistory,
  getComplaint,
  isSessionActive,
  recordAuditLog,
} from "@/lib/db";
import { verifyComplaintEvidence } from "@/lib/evidence";
import {
  canAccessOrganisation,
  CITIZEN_COOKIE,
  isAuthorityRole,
  SESSION_COOKIE,
  verifyCitizenToken,
  verifySameOrigin,
  verifySessionToken,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Complaint id is required." }, { status: 400 });
  }
  const complaint = getComplaint(id);
  if (!complaint) {
    return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
  }

  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  const citizenId = verifyCitizenToken(store.get(CITIZEN_COOKIE)?.value);
  const isOwner = Boolean(citizenId && complaint.citizen_id === citizenId);
  const isAuth = Boolean(session && isSessionActive(session.nonce) && isAuthorityRole(session.role));

  if (!isOwner && !isAuth) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (
    !isOwner &&
    session &&
    !canAccessOrganisation(session, complaint.assigned_org, complaint.assigned_org_id)
  ) {
    return NextResponse.json(
      { error: "Forbidden: complaint is assigned to another organisation." },
      { status: 403 },
    );
  }

  return NextResponse.json({
    report: analyzeAccountability(complaint),
    evidence: verifyComplaintEvidence(complaint),
  });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }

  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce) || !isAuthorityRole(session.role)) {
    return NextResponse.json(
      { error: "Authority authentication required to approve public posts." },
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
    complaintId?: unknown;
    approved?: unknown;
    postText?: unknown;
  };

  if (payload.approved !== true) {
    return NextResponse.json(
      { error: "Explicit human approval is required before publishing any post." },
      { status: 400 },
    );
  }

  const complaintId = typeof payload.complaintId === "string" ? payload.complaintId : "";
  const postText = typeof payload.postText === "string" ? payload.postText.trim().slice(0, 280) : "";

  if (!complaintId || postText.length < 10) {
    return NextResponse.json({ error: "Valid complaint ID and post text are required." }, { status: 400 });
  }

  const target = getComplaint(complaintId);
  if (!target) {
    return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
  }
  if (!canAccessOrganisation(session, target.assigned_org, target.assigned_org_id)) {
    return NextResponse.json(
      { error: "Forbidden: complaint is assigned to another organisation." },
      { status: 403 },
    );
  }

  const updated = appendComplaintHistory(complaintId, {
    actor: session.name,
    role: session.role,
    action: "Approved simulated X accountability post",
    note: postText,
  });

  if (!updated) {
    return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
  }

  recordAuditLog({
    actor: session.name,
    role: session.role,
    action: "accountability_post_approved",
    targetId: complaintId,
    details: postText,
  });

  return NextResponse.json({
    published: true,
    simulated: true,
    approvedBy: session.name,
    approvedAt: new Date().toISOString(),
  });
}
