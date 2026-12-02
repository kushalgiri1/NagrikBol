import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  addNotification,
  getComplaint,
  isSessionActive,
  recordAuditLog,
  updateAuthorityAction,
} from "@/lib/db";
import { sendComplaintLifecycleEmail } from "@/lib/email";
import {
  canAccessOrganisation,
  isAuthorityRole,
  SESSION_COOKIE,
  validateImageDataUrl,
  verifySameOrigin,
  verifySessionToken,
} from "@/lib/security";
import { STATUSES, type Status } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_AUTHORITY_PHOTO_BYTES = 3_000_000;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }

  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce)) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!isAuthorityRole(session.role)) {
    return NextResponse.json({ error: "Forbidden: insufficient role." }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = getComplaint(id);
  if (!existing) {
    return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
  }
  if (!canAccessOrganisation(session, existing.assigned_org, existing.assigned_org_id)) {
    return NextResponse.json(
      { error: "Forbidden: complaint is assigned to another organisation." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const payload = (body ?? {}) as Record<string, unknown>;
  const status = STATUSES.includes(payload.status as Status)
    ? (payload.status as Status)
    : null;

  const note =
    typeof payload.note === "string" ? payload.note.trim().slice(0, 1200) : "";
  const progressNotes =
    typeof payload.progress_notes === "string"
      ? payload.progress_notes.trim().slice(0, 1200)
      : undefined;
  const isSupervisorOrAdmin =
    session.role === "supervisor" ||
    session.role === "system_admin" ||
    session.role === "admin";
  // Never trust browser-supplied org unless caller is supervisor/system_admin
  const assignedOrg =
    isSupervisorOrAdmin && typeof payload.assigned_org === "string" && payload.assigned_org.trim()
      ? payload.assigned_org.trim().slice(0, 120)
      : session.organisation;
  const assignedOrgId =
    isSupervisorOrAdmin &&
    typeof payload.assigned_org_id === "string" &&
    payload.assigned_org_id.trim()
      ? payload.assigned_org_id.trim().slice(0, 60)
      : session.orgId;
  const assignedOfficerId =
    typeof payload.assigned_officer_id === "string"
      ? payload.assigned_officer_id.trim().slice(0, 80)
      : undefined;
  const assignedOfficerName =
    typeof payload.assigned_officer_name === "string"
      ? payload.assigned_officer_name.trim().slice(0, 120)
      : undefined;
  const priorityScore =
    typeof payload.priority_score === "number" &&
    payload.priority_score >= 1 &&
    payload.priority_score <= 10
      ? Math.round(payload.priority_score)
      : undefined;
  const assignedRole =
    payload.assigned_role === "municipal" ||
    payload.assigned_role === "ngo" ||
    payload.assigned_role === "officer" ||
    payload.assigned_role === "supervisor" ||
    payload.assigned_role === "admin"
      ? payload.assigned_role
      : (session.role as "municipal" | "ngo" | "officer" | "supervisor" | "admin");

  let authorityPhotos: string[] | undefined;
  if (Array.isArray(payload.authority_photos)) {
    authorityPhotos = [];
    for (const item of payload.authority_photos.slice(0, 3)) {
      const check = validateImageDataUrl(item);
      if (!check.valid) {
        return NextResponse.json(
          { error: check.error || "Invalid completion photo." },
          { status: 400 },
        );
      }
      authorityPhotos.push(item as string);
    }
    const totalBytes = authorityPhotos.reduce((sum, p) => sum + p.length, 0);
    if (totalBytes > MAX_AUTHORITY_PHOTO_BYTES) {
      return NextResponse.json(
        { error: "Completion photos are too large." },
        { status: 413 },
      );
    }
  }

  if (!status) {
    return NextResponse.json({ error: "A valid status is required." }, { status: 400 });
  }
  if (
    (status === "awaiting_verification" || status === "resolved") &&
    note.length < 5
  ) {
    return NextResponse.json(
      { error: "A resolution explanation is required when marking a complaint resolved." },
      { status: 400 },
    );
  }

  const updated = updateAuthorityAction(id, {
    status,
    assignedOrg,
    assignedOrgId,
    assignedOfficerId,
    assignedOfficerName,
    assignedRole,
    progressNotes: progressNotes ?? null,
    resolutionNote: note || null,
    authorityPhotos,
    priorityScore,
    actor: session.name,
    actorRole: session.role as "municipal" | "ngo" | "officer" | "supervisor" | "org_admin" | "system_admin" | "admin",
  });

  if (!updated) {
    return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
  }

  recordAuditLog({
    actor: session.name,
    role: session.role,
    action: `authority_status_${status}`,
    targetId: id,
    details: `${assignedOrg} · ${note || progressNotes || "status updated"}`,
  });

  addNotification({
    recipientId: existing.citizen_id,
    complaintId: id,
    eventType:
      status === "awaiting_verification"
        ? "citizen_verification_requested"
        : `complaint_${status}`,
    message:
      status === "awaiting_verification"
        ? `${assignedOrg} marked ${id} resolved. Please verify if the issue is fixed.`
        : `Status of ${id} updated to ${status.replace(/_/g, " ")} by ${assignedOrg}.`,
  });

  const emailDelivery = await sendComplaintLifecycleEmail(
    updated,
    status === "awaiting_verification"
      ? "citizen_verification_requested"
      : "status_updated",
  );

  const { citizen_id: _omitted, ...safeComplaint } = updated;
  return NextResponse.json({ complaint: safeComplaint, emailDelivery });
}
