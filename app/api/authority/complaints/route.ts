import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  complaintStats,
  getPolicyConfig,
  isSessionActive,
  listAuthorityStaff,
  listComplaints,
  listDepartments,
  listEscalationsFull,
  listOrganisations,
  listTeams,
  listWards,
  upsertSyncedComplaint,
} from "@/lib/db";
import { runEscalationCheck } from "@/lib/escalation";
import {
  canAccessComplaint,
  CITIZEN_SYNC_COOKIE,
  getAuthorityTierLabel,
  resolveAuthoritySessionFromCookies,
  verifyCitizenSyncCookie,
} from "@/lib/security";
import {
  CATEGORIES,
  STATUSES,
  type Category,
  type Status,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const store = await cookies();
  const session = resolveAuthoritySessionFromCookies(store, isSessionActive);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required for Authority Console." },
      { status: 401 },
    );
  }

  const synced = verifyCitizenSyncCookie(store.get(CITIZEN_SYNC_COOKIE)?.value);
  for (const item of synced) {
    upsertSyncedComplaint(item, null);
  }

  // Automatically evaluate expired deadlines and unacknowledged queues
  runEscalationCheck();

  const params = request.nextUrl.searchParams;
  const statusParam = params.get("status");
  const categoryParam = params.get("category");
  const wardParam = (params.get("ward") || "").trim().toLowerCase();
  const priorityParam = params.get("priority");
  const escalatedOnly = params.get("escalated") === "1";
  const overdueOnly = params.get("overdue") === "1";
  const sortMode = params.get("sort") || "newest";
  const q = (params.get("q") || "").trim().toLowerCase();

  const status = STATUSES.includes(statusParam as Status)
    ? (statusParam as Status)
    : undefined;
  const category = CATEGORIES.includes(categoryParam as Category)
    ? (categoryParam as Category)
    : undefined;

  const orgVisibleAll = listComplaints().filter((c) => canAccessComplaint(session, c));
  const nowMs = Date.now();

  const filtered = listComplaints({ status, category })
    .filter((c) => canAccessComplaint(session, c))
    .filter((c) => {
      if (wardParam && wardParam !== "all") {
        const w = (c.ward || c.location).toLowerCase();
        if (!w.includes(wardParam)) return false;
      }
      if (priorityParam && priorityParam !== "all") {
        if (c.priority_level !== priorityParam) return false;
      }
      if (escalatedOnly && (c.escalation_level ?? 0) === 0 && !c.escalated_at) {
        return false;
      }
      if (overdueOnly) {
        if (!c.deadline_at || c.status === "resolved") return false;
        if (new Date(c.deadline_at).getTime() >= nowMs) return false;
      }
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        (c.ward?.toLowerCase().includes(q) ?? false) ||
        (c.department_name?.toLowerCase().includes(q) ?? false)
      );
    })
    .sort((a, b) => {
      if (sortMode === "priority") {
        if ((b.escalation_level ?? 0) !== (a.escalation_level ?? 0)) {
          return (b.escalation_level ?? 0) - (a.escalation_level ?? 0);
        }
        if (b.priority_score !== a.priority_score) {
          return b.priority_score - a.priority_score;
        }
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    })
    .map(({ citizen_id: _omitted, ...safeComplaint }) => safeComplaint);

  const overdueCount = orgVisibleAll.filter(
    (c) =>
      c.status !== "resolved" &&
      c.deadline_at &&
      new Date(c.deadline_at).getTime() < nowMs,
  ).length;
  const escalatedCount = orgVisibleAll.filter(
    (c) => (c.escalation_level ?? 0) > 0 || Boolean(c.escalated_at),
  ).length;
  const urgentCount = orgVisibleAll.filter(
    (c) =>
      c.priority_level === "Urgent" ||
      c.priority_level === "Critical" ||
      c.priority_level === "High",
  ).length;

  return NextResponse.json(
    {
      complaints: filtered,
      stats: {
        ...complaintStats(orgVisibleAll),
        overdue: overdueCount,
        escalated: escalatedCount,
        urgent: urgentCount,
      },
      session: {
        userId: session.userId,
        role: session.role,
        tierLabel: getAuthorityTierLabel(session.role),
        orgId: session.orgId,
        organisation: session.organisation,
        assignedWard: session.assignedWard ?? null,
        name: session.name,
      },
      departments: listDepartments(),
      teams: listTeams(),
      staff: listAuthorityStaff(),
      wards: listWards(),
      organisations: listOrganisations(),
      escalations: listEscalationsFull(),
      policyConfig: getPolicyConfig(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
