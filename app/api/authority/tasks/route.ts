import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isSessionActive, listComplaints, upsertSyncedComplaint } from "@/lib/db";
import { runEscalationCheck } from "@/lib/escalation";
import {
  canAccessComplaint,
  CITIZEN_SYNC_COOKIE,
  resolveAuthoritySessionFromCookies,
  verifyCitizenSyncCookie,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const store = await cookies();
  const session = resolveAuthoritySessionFromCookies(store, isSessionActive);
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const synced = verifyCitizenSyncCookie(store.get(CITIZEN_SYNC_COOKIE)?.value);
  for (const item of synced) {
    upsertSyncedComplaint(item, null);
  }

  runEscalationCheck();

  const all = listComplaints().filter((c) => canAccessComplaint(session, c));
  const myTasks = all.filter(
    (c) =>
      c.assigned_officer_id === session.userId ||
      c.escalated_to_user_id === session.userId ||
      (session.role === "ngo" && c.assigned_org_id === session.orgId) ||
      (session.role === "field_supervisor" && c.assigned_org_id === session.orgId) ||
      (session.role === "area_officer" && c.assigned_org_id === session.orgId),
  );

  const now = Date.now();
  const newAssignments = myTasks.filter(
    (c) => c.assignment_status === "assigned" || (c.status === "assigned" && !c.accepted_at),
  );
  const accepted = myTasks.filter(
    (c) => c.assignment_status === "accepted" && c.status !== "in_progress" && c.status !== "resolved",
  );
  const inProgress = myTasks.filter((c) => c.status === "in_progress");
  const completed = myTasks.filter(
    (c) => c.status === "awaiting_verification" || c.status === "resolved",
  );
  const overdue = myTasks.filter(
    (c) =>
      c.deadline_at &&
      c.status !== "resolved" &&
      new Date(c.deadline_at).getTime() < now,
  );
  const escalated = myTasks.filter(
    (c) => (c.escalation_level ?? 0) >= 1 || c.status === "under_review" || c.status === "disputed",
  );

  return NextResponse.json(
    {
      userId: session.userId,
      role: session.role,
      tasks: myTasks.map(({ citizen_id: _omitted, ...safe }) => safe),
      buckets: {
        newAssignments: newAssignments.length,
        accepted: accepted.length,
        inProgress: inProgress.length,
        completed: completed.length,
        overdue: overdue.length,
        escalated: escalated.length,
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
