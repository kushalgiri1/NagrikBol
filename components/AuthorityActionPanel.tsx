"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateTime } from "@/lib/labels";
import { PRIORITY_LEVELS, type ComplaintAssignment, type Department, type EscalationRecord, type PriorityLevel } from "@/lib/types";

export function AuthorityActionPanel({
  complaintId,
  userRole,
  currentPriority,
  currentDepartmentId,
  currentOrgId,
  currentTeam,
  departments,
  organisations,
  assignments,
  escalations,
}: {
  complaintId: string;
  userRole: string;
  currentPriority: PriorityLevel;
  currentDepartmentId: string | null;
  currentOrgId: string | null;
  currentTeam: string | null;
  departments: Department[];
  organisations: Array<{ id: string; name: string; type: string }>;
  assignments: ComplaintAssignment[];
  escalations: EscalationRecord[];
}) {
  const router = useRouter();
  const isNgo = userRole === "ngo";
  const canOverride =
    userRole === "supervisor" ||
    userRole === "org_admin" ||
    userRole === "system_admin" ||
    userRole === "admin";

  const [deptId, setDeptId] = useState(currentDepartmentId || departments[0]?.id || "");
  const [orgId, setOrgId] = useState(currentOrgId || organisations[0]?.id || "ORG-MUNI-PUNE");
  const [teamName, setTeamName] = useState(currentTeam || "");
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);

  const [escalateReason, setEscalateReason] = useState("");
  const [showEscalate, setShowEscalate] = useState(false);

  const [overrideLevel, setOverrideLevel] = useState<PriorityLevel>(currentPriority);
  const [overrideReason, setOverrideReason] = useState("");

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function postPatch(body: Record<string, unknown>, successText: string) {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch(`/api/authority/complaints/${complaintId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErr(data.error || "Action failed.");
        return;
      }
      setMsg(successText);
      setShowReject(false);
      setShowEscalate(false);
      router.refresh();
    } catch {
      setErr("Network error.");
    } finally {
      setBusy(false);
    }
  }

  const selectedDept = departments.find((d) => d.id === deptId);
  const selectedOrg = organisations.find((o) => o.id === orgId);

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
          {isNgo ? "NGO Field Team Assignment" : "Department, Team & NGO Assignment"}
        </h2>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {!isNgo && (
            <>
              <label className="text-xs font-semibold text-ink-soft">
                Assign to Local Authority (Maharashtra) or Approved NGO
                <select
                  value={orgId}
                  onChange={(e) => setOrgId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-hairline bg-paper px-3 py-2 text-sm text-ink"
                >
                  <optgroup label="Maharashtra Local Ward &amp; Municipal Offices">
                    {organisations
                      .filter((o) => o.type === "municipal")
                      .map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="Approved NGO Implementation Partners">
                    {organisations
                      .filter((o) => o.type === "ngo")
                      .map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                  </optgroup>
                </select>
              </label>

              <label className="text-xs font-semibold text-ink-soft">
                Department
                <select
                  value={deptId}
                  onChange={(e) => setDeptId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-hairline bg-paper px-3 py-2 text-sm text-ink"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}

          <label className="text-xs font-semibold text-ink-soft">
            {isNgo ? "NGO Field Worker / Team" : "Field Team / Officer Name"}
            <input
              type="text"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder={isNgo ? "e.g., JanAwaaz Field Team B" : "e.g., Ward Roads Crew 2"}
              className="mt-1 w-full rounded-xl border border-hairline bg-paper px-3 py-2 text-sm text-ink"
            />
          </label>

          <label className="text-xs font-semibold text-ink-soft">
            Expected Completion Date
            <input
              type="date"
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-hairline bg-paper px-3 py-2 text-sm text-ink"
            />
          </label>
        </div>

        <label className="mt-3 block text-xs font-semibold text-ink-soft">
          Assignment Notes
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Instructions for the field team"
            className="mt-1 w-full rounded-xl border border-hairline bg-paper px-3 py-2 text-sm text-ink"
          />
        </label>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void postPatch(
                {
                  action: "assign",
                  org_id: orgId,
                  org_name: selectedOrg?.name,
                  department_id: selectedDept?.id,
                  department_name: selectedDept?.name,
                  team_or_officer_name: teamName.trim() || undefined,
                  expected_completion_at: expectedDate ? new Date(expectedDate).toISOString() : undefined,
                  notes: notes.trim() || undefined,
                },
                "Work assignment recorded.",
              )
            }
            className="pill bg-ink px-4 py-2 text-xs font-semibold text-cream transition hover:bg-[#16264f] disabled:opacity-50"
          >
            {isNgo ? "Assign Field Worker" : "Assign / Reassign"}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void postPatch(
                { action: "accept", notes: notes.trim() || "Accepted assignment" },
                "Assignment accepted.",
              )
            }
            className="pill border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
          >
            Accept Task
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => setShowReject((v) => !v)}
            className="pill border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-900 hover:bg-rose-100"
          >
            Reject with Reason
          </button>

          {!isNgo && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowEscalate((v) => !v)}
              className="pill border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              Escalate to Higher Authority
            </button>
          )}
        </div>

        {showReject && (
          <div className="mt-3 space-y-2 rounded-xl border border-rose-200 bg-rose-50/60 p-3">
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain why this assignment is rejected (e.g., outside jurisdiction)"
              className="w-full rounded-xl border border-rose-200 bg-paper px-3 py-2 text-xs text-ink"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void postPatch(
                  { action: "reject", rejection_reason: rejectReason },
                  "Assignment rejected and returned for review.",
                )
              }
              className="pill bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              Confirm Rejection
            </button>
          </div>
        )}

        {showEscalate && (
          <div className="mt-3 space-y-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
            <input
              type="text"
              value={escalateReason}
              onChange={(e) => setEscalateReason(e.target.value)}
              placeholder="Reason for escalating to Supervisor / Municipal Administrator"
              className="w-full rounded-xl border border-amber-200 bg-paper px-3 py-2 text-xs text-ink"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void postPatch(
                  { action: "escalate", reason: escalateReason },
                  "Complaint escalated to higher authority.",
                )
              }
              className="pill bg-amber-700 px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              Confirm Escalation
            </button>
          </div>
        )}

        {msg && <p className="mt-3 text-xs font-medium text-emerald-700">{msg}</p>}
        {err && <p className="mt-3 text-xs font-medium text-rose-700">{err}</p>}
      </div>

      {canOverride && (
        <div className="card p-5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
            Priority Override (Supervisor / Admin)
          </h2>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <select
              value={overrideLevel}
              onChange={(e) => setOverrideLevel(e.target.value as PriorityLevel)}
              className="rounded-xl border border-hairline bg-paper px-3 py-2 text-xs font-semibold text-ink"
            >
              {PRIORITY_LEVELS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="Recorded reason for priority override"
              className="min-w-[200px] flex-1 rounded-xl border border-hairline bg-paper px-3 py-2 text-xs text-ink"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void postPatch(
                  {
                    action: "override_priority",
                    priority_level: overrideLevel,
                    reason: overrideReason,
                  },
                  `Priority overridden to ${overrideLevel}.`,
                )
              }
              className="pill bg-plum px-4 py-2 text-xs font-semibold text-white hover:bg-plum-deep"
            >
              Override Priority
            </button>
          </div>
        </div>
      )}

      {(assignments.length > 0 || escalations.length > 0) && (
        <div className="card p-5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
            Assignment &amp; Escalation Audit Trail
          </h2>
          {escalations.length > 0 && (
            <ul className="mt-3 space-y-2">
              {escalations.map((esc) => (
                <li
                  key={esc.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs"
                >
                  <p className="font-semibold text-amber-950">
                    Escalation Level {esc.level} → {esc.escalated_to}
                  </p>
                  <p className="mt-0.5 text-amber-900">
                    From: {esc.from_authority || "Lower authority"} · Reason: {esc.reason}
                  </p>
                  <p className="mt-0.5 text-[0.68rem] text-amber-800">
                    {formatDateTime(esc.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {assignments.length > 0 && (
            <ul className="mt-3 space-y-2">
              {assignments.map((a) => (
                <li
                  key={a.id}
                  className="rounded-xl border border-hairline bg-cream/40 p-3 text-xs"
                >
                  <p className="font-semibold text-ink">
                    [{a.status.toUpperCase()}] {a.org_name}
                    {a.department_name ? ` · ${a.department_name}` : ""}
                    {a.team_or_officer_name ? ` · ${a.team_or_officer_name}` : ""}
                  </p>
                  {(a.notes || a.rejection_reason) && (
                    <p className="mt-0.5 text-ink-soft">{a.rejection_reason || a.notes}</p>
                  )}
                  <p className="mt-0.5 text-[0.68rem] text-ink-faint">
                    By {a.assigned_by_name} ({a.assigned_by_role}) · {formatDateTime(a.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
