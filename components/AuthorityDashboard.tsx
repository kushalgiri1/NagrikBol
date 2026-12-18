"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRightIcon,
  BuildingIcon,
  CategoryIcon,
  ClockIcon,
  FilterIcon,
  ListIcon,
  PinIcon,
  RefreshIcon,
  SearchIcon,
  ShieldIcon,
} from "@/components/Icons";
import { AdminHierarchyPanel } from "@/components/AdminHierarchyPanel";
import { NotificationBell } from "@/components/NotificationBell";
import { StatusBadge } from "@/components/StatusBadge";
import { useDemoRole } from "@/components/RoleProvider";
import { CATEGORY_LABELS, PRIORITY_STYLES, STATUS_LABELS, formatDate } from "@/lib/labels";
import {
  PRIORITY_LEVELS,
  STATUSES,
  type Category,
  type Complaint,
  type Department,
  type EscalationRecord,
  type PolicyConfig,
  type PriorityLevel,
  type Status,
} from "@/lib/types";

type Stats = {
  total: number;
  pending: number;
  in_progress: number;
  marked_resolved: number;
  disputed: number;
  awaiting_verification: number;
  resolved: number;
  overdue: number;
  escalated: number;
  urgent: number;
};

type SessionInfo = {
  userId: string;
  role: string;
  tierLabel: string;
  orgId: string | null;
  organisation: string;
  assignedWard: string | null;
  name: string;
};

type SidebarSection =
  | "overview"
  | "tasks"
  | "complaints"
  | "clusters"
  | "escalations"
  | "teams"
  | "hierarchy"
  | "settings";

type FilterStatus = "all" | Status;
type FilterCategory = "all" | Category;

export function AuthorityDashboard() {
  const { role } = useDemoRole();
  const [section, setSection] = useState<SidebarSection>("overview");
  const [status, setStatus] = useState<FilterStatus>("all");
  const [category, setCategory] = useState<FilterCategory>("all");
  const [priority, setPriority] = useState<"all" | PriorityLevel>("all");
  const [wardFilter, setWardFilter] = useState<string>("all");
  const [escalatedOnly, setEscalatedOnly] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [organisations, setOrganisations] = useState<
    Array<{ id: string; name: string; type: string }>
  >([]);
  const [wards, setWards] = useState<Array<{ id: string; name: string; zone: string }>>([]);
  const [escalations, setEscalations] = useState<EscalationRecord[]>([]);
  const [policy, setPolicy] = useState<PolicyConfig | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [myTasks, setMyTasks] = useState<Complaint[]>([]);
  const [taskBuckets, setTaskBuckets] = useState<{
    newAssignments: number;
    accepted: number;
    inProgress: number;
    completed: number;
    overdue: number;
    escalated: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [escalationMsg, setEscalationMsg] = useState<string | null>(null);
  const [policyMsg, setPolicyMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: "initial" | "refresh" | "quiet" = "quiet") => {
      if (mode === "initial") setLoading(true);
      if (mode === "refresh") setRefreshing(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (status !== "all") params.set("status", status);
        if (category !== "all") params.set("category", category);
        if (priority !== "all") params.set("priority", priority);
        if (wardFilter !== "all") params.set("ward", wardFilter);
        if (escalatedOnly) params.set("escalated", "1");
        if (overdueOnly) params.set("overdue", "1");
        if (query.trim()) params.set("q", query.trim());
        const response = await fetch(`/api/authority/complaints?${params.toString()}`, {
          cache: "no-store",
        });
        if (response.status === 401 || response.status === 403) {
          setComplaints([]);
          setStats(null);
          setError(
            "Authority access required: sign in or select an authority role in Demo Roles.",
          );
          return;
        }
        if (!response.ok) throw new Error("Could not load complaints");
        const data = (await response.json()) as {
          complaints: Complaint[];
          stats: Stats;
          session: SessionInfo;
          departments: Department[];
          organisations: Array<{ id: string; name: string; type: string }>;
          wards: Array<{ id: string; name: string; zone: string }>;
          escalations: EscalationRecord[];
          policyConfig: PolicyConfig;
        };
        setComplaints(data.complaints);
        setStats(data.stats);
        setSessionInfo(data.session);
        setDepartments(data.departments || []);
        setOrganisations(data.organisations || []);
        setWards(data.wards || []);
        setEscalations(data.escalations || []);
        setPolicy(data.policyConfig || null);

        const taskRes = await fetch("/api/authority/tasks", { cache: "no-store" });
        if (taskRes.ok) {
          const taskData = (await taskRes.json()) as {
            tasks?: Complaint[];
            buckets?: typeof taskBuckets;
          };
          setMyTasks(taskData.tasks || []);
          setTaskBuckets(taskData.buckets || null);
        }
      } catch {
        setError("Could not load complaints. Please try again.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [status, category, priority, wardFilter, escalatedOnly, overdueOnly, query, role],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void load("quiet");
    }, query ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, query]);

  async function handleRunEscalationCheck() {
    setEscalationMsg(null);
    try {
      const res = await fetch("/api/escalations", { method: "POST" });
      if (!res.ok) return;
      const data = (await res.json()) as { checked: number; newlyEscalated: number };
      setEscalationMsg(
        `Checked ${data.checked} complaints · ${data.newlyEscalated} newly escalated.`,
      );
      void load("refresh");
    } catch {
      setEscalationMsg("Could not run escalation check.");
    }
  }

  async function handleSavePolicy(e: React.FormEvent) {
    e.preventDefault();
    if (!policy) return;
    setPolicyMsg(null);
    try {
      const res = await fetch("/api/admin/policy", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(policy),
      });
      const data = (await res.json()) as { config?: PolicyConfig; error?: string };
      if (!res.ok) {
        setPolicyMsg(data.error || "Failed to save policy.");
        return;
      }
      if (data.config) setPolicy(data.config);
      setPolicyMsg("Priority & escalation thresholds updated.");
    } catch {
      setPolicyMsg("Network error saving policy.");
    }
  }

  const isSupervisorOrAdmin =
    sessionInfo?.role === "supervisor" ||
    sessionInfo?.role === "zone_supervisor" ||
    sessionInfo?.role === "org_admin" ||
    sessionInfo?.role === "system_admin" ||
    sessionInfo?.role === "admin";
  const isAdmin =
    sessionInfo?.role === "org_admin" ||
    sessionInfo?.role === "system_admin" ||
    sessionInfo?.role === "admin";

  const sidebarItems: Array<{ key: SidebarSection; label: string; show: boolean }> = [
    { key: "overview", label: "Overview", show: true },
    { key: "tasks", label: `My Tasks (${myTasks.length})`, show: true },
    { key: "complaints", label: "All Complaints", show: true },
    { key: "clusters", label: "Complaint Clusters", show: true },
    { key: "escalations", label: `Escalations (${stats?.escalated ?? 0})`, show: true },
    { key: "teams", label: "Departments & Teams", show: true },
    { key: "hierarchy", label: "Hierarchy & NGOs", show: isAdmin },
    { key: "settings", label: "Policy Settings", show: isAdmin },
  ];

  // Root clusters (complaints with multiple unique citizens or safety risk)
  const clusters = complaints.filter(
    (c) => !c.parent_complaint_id && ((c.unique_citizen_count ?? 1) > 1 || c.safety_risk),
  );

  // Department workload from real records
  const deptWorkload = departments.map((dept) => {
    const items = complaints.filter(
      (c) => c.department_id === dept.id || c.category === dept.category,
    );
    const open = items.filter((c) => c.status !== "resolved").length;
    const escalated = items.filter((c) => (c.escalation_level ?? 0) > 0).length;
    return { dept, total: items.length, open, escalated };
  });

  const kpis = [
    { label: "Total in scope", value: stats?.total ?? 0, tone: "text-navy" },
    { label: "Pending review", value: stats?.pending ?? 0, tone: "text-[#8A5A10]" },
    { label: "In progress", value: stats?.in_progress ?? 0, tone: "text-teal" },
    { label: "Overdue", value: stats?.overdue ?? 0, tone: "text-[#B83A3A]" },
    { label: "Escalated", value: stats?.escalated ?? 0, tone: "text-[#4C3592]" },
    { label: "High / Urgent", value: stats?.urgent ?? 0, tone: "text-[#9C4E12]" },
  ];

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[220px_1fr]">
      {/* Operational Sidebar */}
      <aside className="space-y-4">
        <nav
          aria-label="Authority console sections"
          className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
        >
          {sidebarItems
            .filter((i) => i.show)
            .map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setSection(item.key)}
                className={`shrink-0 rounded-lg px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                  section === item.key
                    ? "bg-navy text-white"
                    : "border border-hairline bg-paper text-ink-soft hover:bg-cream hover:text-navy lg:border-transparent lg:bg-transparent"
                }`}
              >
                {item.label}
              </button>
            ))}
        </nav>

        <div className="card hidden p-3.5 lg:block">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink-faint">
            Notifications
          </p>
          <div className="mt-2">
            <NotificationBell scope="authority" baseHref="/authority" />
          </div>
          {isSupervisorOrAdmin && (
            <button
              type="button"
              onClick={handleRunEscalationCheck}
              className="btn-secondary mt-3 w-full px-3 py-2 text-xs"
            >
              <ShieldIcon className="h-3.5 w-3.5 text-[#B7791F]" />
              <span>Run Escalation Check</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Operational Workspace */}
      <div className="min-w-0 space-y-5">
        {/* Clear 3-Step Guide for Officers */}
        <div className="rounded-xl border border-hairline bg-teal-soft/50 px-4 py-3 text-xs text-navy">
          <span className="font-bold">How to handle complaints:</span>{" "}
          <span>1. Click any complaint below</span> ·{" "}
          <span>2. Assign it to a Maharashtra Local Office, Department, or NGO</span> ·{" "}
          <span>3. Update status &amp; upload completion photo</span>
        </div>

        {escalationMsg && (
          <div className="rounded-lg border border-[#E8D5A7] bg-[#FDF6E7] px-4 py-2.5 text-xs font-medium text-[#8A5A10]">
            {escalationMsg}
          </div>
        )}

        {/* KPI Strip on Overview */}
        {section === "overview" && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {kpis.map((kpi) => (
              <div key={kpi.label} className="card p-4">
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-ink-soft">
                  {kpi.label}
                </p>
                <p className={`mt-1.5 font-display text-2xl font-bold ${kpi.tone}`}>
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Assigned Work / My Tasks Inbox */}
        {section === "tasks" && (
          <div className="space-y-4">
            {taskBuckets && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { label: "New Assignments", val: taskBuckets.newAssignments },
                  { label: "Accepted", val: taskBuckets.accepted },
                  { label: "In Progress", val: taskBuckets.inProgress },
                  { label: "Completed", val: taskBuckets.completed },
                  { label: "Overdue", val: taskBuckets.overdue },
                  { label: "Escalated", val: taskBuckets.escalated },
                ].map((b) => (
                  <div key={b.label} className="card p-3.5">
                    <p className="text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-ink-soft">
                      {b.label}
                    </p>
                    <p className="mt-1 font-display text-xl font-bold text-navy">{b.val}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="card p-5">
              <h2 className="font-display text-base font-bold text-navy">
                Assigned Work &amp; My Tasks
              </h2>
              <p className="mt-1 text-xs text-ink-soft">
                Tasks explicitly assigned or escalated to {sessionInfo?.name || "your account"}.
              </p>

              {myTasks.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-hairline bg-cream/50 p-6 text-center text-xs text-ink-soft">
                  No tasks are currently assigned directly to you.
                </p>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {myTasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-cream/40 p-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-navy">{t.id}</span>
                          <StatusBadge status={t.status} />
                          <span className="text-xs font-semibold text-teal">
                            {CATEGORY_LABELS.en[t.category]}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-medium text-ink">{t.location}</p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-ink-soft">{t.description}</p>
                      </div>
                      <Link
                        href={`/authority/${t.id}`}
                        className="btn-primary px-3.5 py-2 text-xs"
                      >
                        Open Task
                        <ArrowRightIcon className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Hierarchy & NGOs View */}
        {section === "hierarchy" && isAdmin && (
          <AdminHierarchyPanel
            organisations={organisations}
            wards={wards}
            onCreated={() => void load("refresh")}
          />
        )}

        {/* Settings View (Admin Policy Config) */}
        {section === "settings" && policy && isAdmin && (
          <form onSubmit={handleSavePolicy} className="card p-5">
            <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3">
              <div>
                <h2 className="font-display text-base font-bold text-navy">
                  Priority Thresholds &amp; Escalation Policy
                </h2>
                <p className="text-xs text-ink-soft">
                  Configure unique-citizen report thresholds, clustering radius, and response
                  windows.
                </p>
              </div>
              {policy.updated_by && (
                <span className="text-xs text-ink-faint">Updated by {policy.updated_by}</span>
              )}
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <label className="text-xs font-semibold text-ink-soft">
                Normal max reports
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={policy.normal_max}
                  onChange={(e) => setPolicy({ ...policy, normal_max: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-hairline bg-paper px-3 py-2 text-sm text-ink"
                />
              </label>
              <label className="text-xs font-semibold text-ink-soft">
                Medium max reports
                <input
                  type="number"
                  min={5}
                  max={50}
                  value={policy.medium_max}
                  onChange={(e) => setPolicy({ ...policy, medium_max: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-hairline bg-paper px-3 py-2 text-sm text-ink"
                />
              </label>
              <label className="text-xs font-semibold text-ink-soft">
                High max reports
                <input
                  type="number"
                  min={10}
                  max={200}
                  value={policy.high_max}
                  onChange={(e) => setPolicy({ ...policy, high_max: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-hairline bg-paper px-3 py-2 text-sm text-ink"
                />
              </label>
              <label className="text-xs font-semibold text-ink-soft">
                Cluster radius (m)
                <input
                  type="number"
                  min={25}
                  max={2000}
                  value={policy.cluster_radius_meters}
                  onChange={(e) =>
                    setPolicy({ ...policy, cluster_radius_meters: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-hairline bg-paper px-3 py-2 text-sm text-ink"
                />
              </label>
              <label className="text-xs font-semibold text-ink-soft">
                Rolling window (days)
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={policy.cluster_window_days}
                  onChange={(e) =>
                    setPolicy({ ...policy, cluster_window_days: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-hairline bg-paper px-3 py-2 text-sm text-ink"
                />
              </label>
              <label className="text-xs font-semibold text-ink-soft">
                Ward response (hrs)
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={policy.ward_response_hours}
                  onChange={(e) =>
                    setPolicy({ ...policy, ward_response_hours: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-hairline bg-paper px-3 py-2 text-sm text-ink"
                />
              </label>
              <label className="text-xs font-semibold text-ink-soft">
                Supervisor escalation (hrs)
                <input
                  type="number"
                  min={2}
                  max={336}
                  value={policy.supervisor_response_hours}
                  onChange={(e) =>
                    setPolicy({ ...policy, supervisor_response_hours: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-hairline bg-paper px-3 py-2 text-sm text-ink"
                />
              </label>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <button type="submit" className="btn-primary px-4 py-2 text-xs">
                Save Policy
              </button>
              {policyMsg && <span className="text-xs font-medium text-teal">{policyMsg}</span>}
            </div>
          </form>
        )}

        {/* Complaint Clusters View */}
        {section === "clusters" && (
          <div className="card p-5">
            <h2 className="font-display text-base font-bold text-navy">
              Priority Issue Clusters &amp; Safety Flags
            </h2>
            <p className="mt-1 text-xs text-ink-soft">
              Grouped by category, location radius, and unique citizen accounts. Safety-hazard
              reports are elevated regardless of report count.
            </p>
            {clusters.length === 0 ? (
              <p className="mt-6 text-center text-xs text-ink-faint">
                No multi-report clusters or safety-flagged issues in current scope.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {clusters.map((c) => (
                  <Link
                    key={c.id}
                    href={`/authority/${c.id}`}
                    className="rounded-lg border border-hairline bg-cream/40 p-4 transition hover:border-teal"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-navy">{c.id}</span>
                      <span
                        className={`pill px-2.5 py-0.5 text-[0.68rem] font-semibold ring-1 ${
                          PRIORITY_STYLES[c.priority_level ?? "Normal"] || PRIORITY_STYLES.Normal
                        }`}
                      >
                        {c.priority_level ?? "Normal"}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-navy">
                      {CATEGORY_LABELS.en[c.category]} · {c.ward || c.location}
                    </p>
                    <p className="mt-1 text-xs text-ink-soft">
                      Unique citizen reports:{" "}
                      <strong className="text-navy">{c.unique_citizen_count ?? 1}</strong>
                      {c.safety_risk ? " · Safety risk flagged" : ""}
                    </p>
                    <p className="mt-1 text-xs text-ink-faint">
                      Dept: {c.department_name || "Unassigned"} · First reported{" "}
                      {formatDate(c.created_at)}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Escalations View */}
        {section === "escalations" && (
          <div className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-navy">
                  Escalated Complaints &amp; Audit Log
                </h2>
                <p className="text-xs text-ink-soft">
                  Complaints escalated due to missed deadlines, unacknowledged queues, or citizen
                  requests.
                </p>
              </div>
              {isSupervisorOrAdmin && (
                <button
                  type="button"
                  onClick={handleRunEscalationCheck}
                  className="btn-secondary px-3 py-2 text-xs"
                >
                  Run Escalation Check
                </button>
              )}
            </div>
            {escalations.length === 0 ? (
              <p className="mt-6 text-center text-xs text-ink-faint">
                No escalation records yet.
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {escalations.map((esc) => (
                  <li
                    key={esc.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E8D5A7] bg-[#FDF6E7]/60 p-3.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-navy">
                        {esc.complaint_id} · Level {esc.level} → {esc.escalated_to}
                      </p>
                      <p className="mt-0.5 text-ink-soft">
                        From: {esc.from_authority || "Lower authority"} · Reason: {esc.reason}
                      </p>
                    </div>
                    <Link
                      href={`/authority/${esc.complaint_id}`}
                      className="font-semibold text-teal hover:underline"
                    >
                      Review Case →
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Departments & Teams View */}
        {section === "teams" && (
          <div className="card p-5">
            <h2 className="font-display text-base font-bold text-navy">
              Departments &amp; Live Workload
            </h2>
            <p className="mt-1 text-xs text-ink-soft">
              Counts computed directly from stored complaint records in your scope.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {deptWorkload.map(({ dept, total, open, escalated }) => (
                <div key={dept.id} className="rounded-lg border border-hairline bg-cream/40 p-4">
                  <p className="text-sm font-semibold text-navy">{dept.name}</p>
                  <p className="mt-1 text-xs text-ink-soft">
                    Supervisor: {dept.supervisor_name || "Assigned"}
                  </p>
                  <div className="mt-3 flex items-center gap-3 text-xs">
                    <span className="font-semibold text-navy">{open} open</span>
                    <span className="text-ink-faint">{total} total</span>
                    {escalated > 0 && (
                      <span className="font-semibold text-[#B83A3A]">
                        {escalated} escalated
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Complaint Management Table (Overview & All Complaints) */}
        {(section === "overview" || section === "complaints") && (
          <>
            <div className="card p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative w-full lg:max-w-sm">
                  <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search ID, ward, department..."
                    aria-label="Search complaints"
                    className="w-full rounded-lg border border-hairline bg-cream/60 py-2 pl-9 pr-3 text-xs text-ink placeholder:text-ink-faint focus:border-teal focus:bg-paper focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <FilterIcon className="h-4 w-4 text-ink-faint" />
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as FilterStatus)}
                    aria-label="Filter by status"
                    className="rounded-lg border border-hairline bg-paper px-2.5 py-1.5 text-xs font-medium text-ink"
                  >
                    <option value="all">All statuses</option>
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>

                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FilterCategory)}
                    aria-label="Filter by category"
                    className="rounded-lg border border-hairline bg-paper px-2.5 py-1.5 text-xs font-medium text-ink"
                  >
                    <option value="all">All categories</option>
                    {(Object.keys(CATEGORY_LABELS.en) as Category[]).map((key) => (
                      <option key={key} value={key}>
                        {CATEGORY_LABELS.en[key]}
                      </option>
                    ))}
                  </select>

                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as "all" | PriorityLevel)}
                    aria-label="Filter by priority"
                    className="rounded-lg border border-hairline bg-paper px-2.5 py-1.5 text-xs font-medium text-ink"
                  >
                    <option value="all">All priorities</option>
                    {PRIORITY_LEVELS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>

                  {wards.length > 0 && (
                    <select
                      value={wardFilter}
                      onChange={(e) => setWardFilter(e.target.value)}
                      aria-label="Filter by ward"
                      className="rounded-lg border border-hairline bg-paper px-2.5 py-1.5 text-xs font-medium text-ink"
                    >
                      <option value="all">All wards</option>
                      {wards.map((w) => (
                        <option key={w.id} value={w.name}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => setEscalatedOnly((v) => !v)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                      escalatedOnly
                        ? "border-[#E8D5A7] bg-[#FDF6E7] text-[#8A5A10]"
                        : "border-hairline bg-paper text-ink-soft"
                    }`}
                  >
                    Escalated
                  </button>

                  <button
                    type="button"
                    onClick={() => setOverdueOnly((v) => !v)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                      overdueOnly
                        ? "border-[#E8BABA] bg-[#FBEAEA] text-[#B83A3A]"
                        : "border-hairline bg-paper text-ink-soft"
                    }`}
                  >
                    Overdue
                  </button>

                  <button
                    type="button"
                    onClick={() => void load("refresh")}
                    disabled={refreshing}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <RefreshIcon className={`h-3.5 w-3.5 ${refreshing ? "spin" : ""}`} />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[0, 1, 2].map((index) => (
                  <div key={index} className="card h-20 animate-pulse bg-paper p-4" />
                ))}
              </div>
            ) : error ? (
              <div className="card flex items-center justify-between gap-4 p-6">
                <p className="text-sm text-[#B83A3A]">{error}</p>
                <button
                  type="button"
                  onClick={() => void load("initial")}
                  className="btn-primary px-4 py-2 text-xs"
                >
                  Retry
                </button>
              </div>
            ) : complaints.length === 0 ? (
              <div className="card flex flex-col items-center px-6 py-12 text-center">
                <BuildingIcon className="h-8 w-8 text-ink-faint" />
                <p className="mt-3 text-sm font-semibold text-navy">
                  No complaints in your current scope
                </p>
                <p className="mt-1 text-xs text-ink-soft">
                  Adjust your filters or search query to view other records.
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Operational Table */}
                <div className="card hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-hairline bg-cream-deep/70 text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-ink-soft">
                      <tr>
                        <th className="px-3.5 py-3">ID</th>
                        <th className="px-3.5 py-3">Category</th>
                        <th className="px-3.5 py-3">Location</th>
                        <th className="px-3.5 py-3">Priority</th>
                        <th className="px-3.5 py-3">Reports</th>
                        <th className="px-3.5 py-3">Dept / Team</th>
                        <th className="px-3.5 py-3">Deadline</th>
                        <th className="px-3.5 py-3">Status</th>
                        <th className="px-3.5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {complaints.map((c) => {
                        const isOverdue = Boolean(
                          c.deadline_at &&
                            c.status !== "resolved" &&
                            Date.now() > new Date(c.deadline_at).getTime(),
                        );
                        return (
                          <tr key={c.id} className="transition hover:bg-cream/40">
                            <td className="px-3.5 py-3 font-mono font-semibold text-navy">
                              {c.id}
                              {(c.escalation_level ?? 0) > 0 && (
                                <span className="ml-1.5 rounded bg-[#FDF6E7] px-1.5 py-0.5 text-[0.65rem] text-[#8A5A10]">
                                  L{c.escalation_level}
                                </span>
                              )}
                            </td>
                            <td className="px-3.5 py-3 font-medium text-navy">
                              {CATEGORY_LABELS.en[c.category]}
                            </td>
                            <td className="max-w-[160px] truncate px-3.5 py-3 text-ink-soft">
                              {c.location}
                            </td>
                            <td className="px-3.5 py-3">
                              <span
                                className={`pill inline-flex px-2 py-0.5 text-[0.68rem] font-semibold ring-1 ${
                                  PRIORITY_STYLES[c.priority_level ?? "Normal"] ||
                                  PRIORITY_STYLES.Normal
                                }`}
                              >
                                {c.priority_level ?? "Normal"}
                              </span>
                            </td>
                            <td className="px-3.5 py-3 font-semibold text-navy">
                              {c.unique_citizen_count ?? 1}
                            </td>
                            <td className="max-w-[160px] truncate px-3.5 py-3 text-ink-soft">
                              {c.assigned_team || c.department_name || "Unassigned"}
                            </td>
                            <td className="px-3.5 py-3">
                              {c.deadline_at ? (
                                <span className={isOverdue ? "font-semibold text-[#B83A3A]" : "text-ink-soft"}>
                                  {formatDate(c.deadline_at)}
                                  {isOverdue ? " (Overdue)" : ""}
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="px-3.5 py-3">
                              <StatusBadge status={c.status} />
                            </td>
                            <td className="px-3.5 py-3 text-right">
                              <Link
                                href={`/authority/${c.id}`}
                                className="inline-flex items-center gap-1 font-semibold text-teal hover:underline"
                              >
                                Manage
                                <ArrowRightIcon className="h-3 w-3" />
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Structured List */}
                <ul className="space-y-3 md:hidden">
                  {complaints.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/authority/${c.id}`}
                        className="card block p-4 transition hover:border-teal"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-semibold text-navy">
                              {c.id}
                            </span>
                            <StatusBadge status={c.status} />
                            <span
                              className={`pill px-2 py-0.5 text-[0.68rem] font-semibold ring-1 ${
                                PRIORITY_STYLES[c.priority_level ?? "Normal"] ||
                                PRIORITY_STYLES.Normal
                              }`}
                            >
                              {c.priority_level ?? "Normal"}
                            </span>
                          </div>
                          <ListIcon className="h-4 w-4 text-ink-faint" />
                        </div>
                        <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-navy">
                          <CategoryIcon category={c.category} className="h-4 w-4 text-teal" />
                          {CATEGORY_LABELS.en[c.category]}
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs text-ink-soft">{c.description}</p>
                        <div className="mt-2.5 flex flex-wrap gap-3 border-t border-hairline pt-2 text-[0.7rem] text-ink-faint">
                          <span className="inline-flex items-center gap-1">
                            <PinIcon className="h-3 w-3" />
                            {c.location}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <ClockIcon className="h-3 w-3" />
                            {formatDate(c.created_at)}
                          </span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
