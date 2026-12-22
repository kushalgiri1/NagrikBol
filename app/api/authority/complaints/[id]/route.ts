import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  addNotification,
  createAssignment,
  escalateComplaint,
  getComplaint,
  getUserById,
  isSessionActive,
  listAssignments,
  listEscalationsFull,
  overrideComplaintPriority,
  recordAuditLog,
  saveUploadToDb,
  updateAuthorityAction,
  upsertSyncedComplaint,
} from "@/lib/db";
import { sendComplaintLifecycleEmail } from "@/lib/email";
import {
  buildUpdatedSyncCookie,
  canAccessComplaint,
  canEscalateToHigherAuthority,
  canOverridePriority,
  CITIZEN_SYNC_COOKIE,
  isHttpsRequest,
  resolveAuthoritySessionFromCookies,
  saveUploadedImage,
  verifyCitizenSyncCookie,
  verifySameOrigin,
} from "@/lib/security";
import {
  PRIORITY_LEVELS,
  STATUSES,
  type AssignmentStatus,
  type PriorityLevel,
  type Status,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_AUTHORITY_PHOTO_BYTES = 3_000_000;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const store = await cookies();
  const session = resolveAuthoritySessionFromCookies(store, isSessionActive);
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const { id } = await context.params;
  const synced = verifyCitizenSyncCookie(store.get(CITIZEN_SYNC_COOKIE)?.value);
  for (const item of synced) {
    upsertSyncedComplaint(item, null);
  }
  const existing = getComplaint(id);
  if (!existing) {
    return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
  }
  if (!canAccessComplaint(session, existing)) {
    return NextResponse.json(
      { error: "Forbidden: outside your ward, department, or organisation scope." },
      { status: 403 },
    );
  }
  const { citizen_id: _omitted, ...safeComplaint } = existing;
  return NextResponse.json({
    complaint: safeComplaint,
    assignments: listAssignments(id),
    escalations: listEscalationsFull(id),
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }

  const store = await cookies();
  const session = resolveAuthoritySessionFromCookies(store, isSessionActive);
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  const synced = verifyCitizenSyncCookie(store.get(CITIZEN_SYNC_COOKIE)?.value);
  for (const item of synced) {
    upsertSyncedComplaint(item, null);
  }
  const existing = getComplaint(id);
  if (!existing) {
    return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
  }
  if (!canAccessComplaint(session, existing)) {
    return NextResponse.json(
      { error: "Forbidden: complaint is outside your ward, department, or organisation scope." },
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
  const action = typeof payload.action === "string" ? payload.action : "status_update";

  // 1. Priority override (Supervisor / Admin only)
  if (action === "override_priority") {
    if (!canOverridePriority(session.role)) {
      return NextResponse.json(
        { error: "Forbidden: only Supervisors or Administrators can override priority." },
        { status: 403 },
      );
    }
    const level = PRIORITY_LEVELS.includes(payload.priority_level as PriorityLevel)
      ? (payload.priority_level as PriorityLevel)
      : null;
    const reason =
      typeof payload.reason === "string" ? payload.reason.trim().slice(0, 400) : "";
    if (!level || reason.length < 4) {
      return NextResponse.json(
        { error: "A valid priority level and reason (min 4 chars) are required." },
        { status: 400 },
      );
    }
    const updated = overrideComplaintPriority(id, level, reason, session.name, session.role);
    if (!updated) return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
    const { citizen_id: _omitted, ...safeComplaint } = updated;
    const res = NextResponse.json({ complaint: safeComplaint });
    const synced = buildUpdatedSyncCookie(store.get(CITIZEN_SYNC_COOKIE)?.value, updated);
    res.cookies.set(CITIZEN_SYNC_COOKIE, synced, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 180,
    });
    return res;
  }

  // 2. Escalation to higher authority
  if (action === "escalate") {
    if (!canEscalateToHigherAuthority(session.role)) {
      return NextResponse.json(
        { error: "Forbidden: your role cannot escalate complaints." },
        { status: 403 },
      );
    }
    const reason =
      typeof payload.reason === "string" ? payload.reason.trim().slice(0, 500) : "";
    if (reason.length < 5) {
      return NextResponse.json(
        { error: "Please provide a clear escalation reason (min 5 characters)." },
        { status: 400 },
      );
    }
    const nextLevel = Math.min(2, (existing.escalation_level ?? 0) + 1);
    const escalatedTo =
      nextLevel >= 2 ? "Level 4 · Municipal Administrator" : "Level 3 · Department Supervisor";
    const res = escalateComplaint({
      complaintId: id,
      targetLevel: nextLevel,
      escalatedTo,
      reason,
      triggerType: "manual_intervention",
      requestedBy: session.name,
      requestedByRole: session.role,
      nextActionRequired: `${escalatedTo} review and action required`,
      deadlineHours: 24,
    });
    if (!res.complaint) {
      return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
    }
    const { citizen_id: _omitted, ...safeComplaint } = res.complaint;
    const response = NextResponse.json({ complaint: safeComplaint, escalated: res.escalated });
    const synced = buildUpdatedSyncCookie(store.get(CITIZEN_SYNC_COOKIE)?.value, res.complaint);
    response.cookies.set(CITIZEN_SYNC_COOKIE, synced, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 180,
    });
    return response;
  }

  // 3. Structured Assignment Actions (assign, reassign, transfer, accept, reject, info_requested)
  if (
    action === "assign" ||
    action === "reassign" ||
    action === "transfer" ||
    action === "accept" ||
    action === "reject" ||
    action === "info_requested"
  ) {
    const rejectionReason =
      typeof payload.rejection_reason === "string"
        ? payload.rejection_reason.trim().slice(0, 500)
        : "";
    if (action === "reject" && rejectionReason.length < 4) {
      return NextResponse.json(
        { error: "A reason is required when rejecting an assignment." },
        { status: 400 },
      );
    }

    if (
      (session.role === "field_worker" || session.role === "ngo_member") &&
      (action === "assign" || action === "reassign" || action === "transfer")
    ) {
      return NextResponse.json(
        { error: "Field workers cannot reassign or transfer complaints to other personnel." },
        { status: 403 },
      );
    }

    const isSupervisorOrAdmin =
      session.role === "supervisor" ||
      session.role === "zone_supervisor" ||
      session.role === "org_admin" ||
      session.role === "system_admin" ||
      session.role === "admin";
    const isWardOrAbove =
      isSupervisorOrAdmin ||
      session.role === "officer" ||
      session.role === "area_officer" ||
      session.role === "field_supervisor" ||
      session.role === "municipal";

    const teamOrOfficerId =
      typeof payload.team_or_officer_id === "string" && payload.team_or_officer_id.trim()
        ? payload.team_or_officer_id.trim().slice(0, 80)
        : null;

    let resolvedOfficerName: string | null = null;
    let resolvedOfficerOrgId: string | null = null;
    let resolvedOfficerOrgName: string | null = null;
    if (teamOrOfficerId) {
      const targetUser = getUserById(teamOrOfficerId);
      if (!targetUser) {
        return NextResponse.json(
          { error: "Selected officer does not exist." },
          { status: 404 },
        );
      }
      if ((targetUser.active ?? 1) === 0) {
        return NextResponse.json(
          { error: "Cannot assign work to an inactive officer account." },
          { status: 400 },
        );
      }
      if ((session.role === "ngo" || session.role === "ngo_member") && targetUser.org_id !== session.orgId) {
        return NextResponse.json(
          { error: "NGOs can only assign work to members of their own NGO." },
          { status: 403 },
        );
      }
      resolvedOfficerName = targetUser.full_name;
      resolvedOfficerOrgId = targetUser.org_id;
      resolvedOfficerOrgName = targetUser.organisation_name;
    }

    // NGOs can only accept, reject, or assign to their own NGO field workers — never transfer to municipal or other orgs
    const targetOrgId =
      session.role === "ngo" || session.role === "ngo_member"
        ? session.orgId
        : isWardOrAbove && typeof payload.org_id === "string" && payload.org_id.trim()
          ? payload.org_id.trim().slice(0, 60)
          : resolvedOfficerOrgId || existing.assigned_org_id || session.orgId;

    const targetOrgName =
      session.role === "ngo" || session.role === "ngo_member"
        ? session.organisation
        : isWardOrAbove && typeof payload.org_name === "string" && payload.org_name.trim()
          ? payload.org_name.trim().slice(0, 120)
          : resolvedOfficerOrgName || existing.assigned_org || session.organisation;

    const departmentId =
      typeof payload.department_id === "string" ? payload.department_id.trim().slice(0, 60) : null;
    const departmentName =
      typeof payload.department_name === "string"
        ? payload.department_name.trim().slice(0, 120)
        : null;
    const teamOrOfficerName =
      typeof payload.team_or_officer_name === "string" && payload.team_or_officer_name.trim()
        ? payload.team_or_officer_name.trim().slice(0, 120)
        : resolvedOfficerName;
    const expectedCompletionAt =
      typeof payload.expected_completion_at === "string" && payload.expected_completion_at.trim()
        ? payload.expected_completion_at.trim().slice(0, 60)
        : null;
    const notes =
      typeof payload.notes === "string" ? payload.notes.trim().slice(0, 800) : null;

    const assignStatusMap: Record<string, AssignmentStatus> = {
      assign: "assigned",
      reassign: "assigned",
      transfer: "transferred",
      accept: "accepted",
      reject: "rejected",
      info_requested: "info_requested",
    };

    const updated = createAssignment({
      complaintId: id,
      orgId: targetOrgId,
      orgName: targetOrgName,
      departmentId,
      departmentName,
      teamOrOfficerId: teamOrOfficerId || (action === "accept" ? session.userId : null),
      teamOrOfficerName: teamOrOfficerName || (action === "accept" ? session.name : null),
      assignedById: session.userId,
      assignedByName: session.name,
      assignedByRole: session.role,
      status: assignStatusMap[action],
      expectedCompletionAt,
      notes,
      rejectionReason: rejectionReason || null,
    });

    if (!updated) return NextResponse.json({ error: "Complaint not found." }, { status: 404 });

    recordAuditLog({
      actor: session.name,
      role: session.role,
      action: `assignment_${action}`,
      targetId: id,
      details: `${targetOrgName}${departmentName ? ` · ${departmentName}` : ""}${teamOrOfficerName ? ` · ${teamOrOfficerName}` : ""}`,
    });

    const { citizen_id: _omitted, ...safeComplaint } = updated;
    const response = NextResponse.json({
      complaint: safeComplaint,
      assignments: listAssignments(id),
    });
    const synced = buildUpdatedSyncCookie(store.get(CITIZEN_SYNC_COOKIE)?.value, updated);
    response.cookies.set(CITIZEN_SYNC_COOKIE, synced, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 180,
    });
    return response;
  }

  // 4. Standard Status Update & Completion Evidence
  const status = STATUSES.includes(payload.status as Status)
    ? (payload.status as Status)
    : null;

  // NGOs must not directly mark a government complaint as permanently "resolved"
  if (session.role === "ngo" && status === "resolved") {
    return NextResponse.json(
      { error: "NGOs cannot close complaints directly; submit completion evidence for verification." },
      { status: 403 },
    );
  }

  const note =
    typeof payload.note === "string" ? payload.note.trim().slice(0, 1200) : "";
  const progressNotes =
    typeof payload.progress_notes === "string"
      ? payload.progress_notes.trim().slice(0, 1200)
      : undefined;
  const isSupervisorOrAdmin =
    session.role === "supervisor" ||
    session.role === "org_admin" ||
    session.role === "system_admin" ||
    session.role === "admin";

  const assignedOrg =
    isSupervisorOrAdmin && typeof payload.assigned_org === "string" && payload.assigned_org.trim()
      ? payload.assigned_org.trim().slice(0, 120)
      : existing.assigned_org || session.organisation;
  const assignedOrgId =
    isSupervisorOrAdmin &&
    typeof payload.assigned_org_id === "string" &&
    payload.assigned_org_id.trim()
      ? payload.assigned_org_id.trim().slice(0, 60)
      : existing.assigned_org_id || session.orgId;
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
    let totalBytes = 0;
    for (const item of payload.authority_photos.slice(0, 3)) {
      const saved = saveUploadedImage(item);
      if (!saved.ok) {
        return NextResponse.json(
          { error: saved.error || "Invalid completion photo." },
          { status: 400 },
        );
      }
      totalBytes += saved.byteLength;
      if (totalBytes > MAX_AUTHORITY_PHOTO_BYTES) {
        return NextResponse.json(
          { error: "Completion photos are too large." },
          { status: 413 },
        );
      }
      saveUploadToDb(saved.filename, saved.mime, saved.base64Data);
      authorityPhotos.push(saved.url);
    }
  }

  if (!status) {
    return NextResponse.json({ error: "A valid status is required." }, { status: 400 });
  }
  if (
    (session.role === "field_worker" || session.role === "ngo_member") &&
    status === "resolved"
  ) {
    return NextResponse.json(
      { error: "Field workers cannot mark complaints permanently resolved; submit completion evidence for verification." },
      { status: 403 },
    );
  }
  const effectiveStatus: Status =
    status === "resolved" && existing.citizen_verification_status !== "verified"
      ? "awaiting_verification"
      : status;
  if (
    (effectiveStatus === "awaiting_verification" || effectiveStatus === "resolved") &&
    note.length < 5
  ) {
    return NextResponse.json(
      { error: "A resolution explanation is required when marking a complaint resolved." },
      { status: 400 },
    );
  }

  const updated = updateAuthorityAction(id, {
    status: effectiveStatus,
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
  const response = NextResponse.json({ complaint: safeComplaint, emailDelivery });
  response.cookies.set(
    CITIZEN_SYNC_COOKIE,
    buildUpdatedSyncCookie(store.get(CITIZEN_SYNC_COOKIE)?.value, updated),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest(request),
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    },
  );
  return response;
}
