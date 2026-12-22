"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CameraIcon, CheckIcon } from "@/components/Icons";
import { formatDateTime } from "@/lib/labels";
import { PRIORITY_LEVELS, type ComplaintAssignment, type Department, type EscalationRecord, type PriorityLevel } from "@/lib/types";

function compressCompletionPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const max = 1024;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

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
  const isNgo = userRole === "ngo" || userRole === "ngo_member";
  const isFieldWorker = userRole === "field_worker" || userRole === "ngo_member";
  const canOverride =
    userRole === "supervisor" ||
    userRole === "zone_supervisor" ||
    userRole === "org_admin" ||
    userRole === "system_admin" ||
    userRole === "admin";

  const [staffList, setStaffList] = useState<Array<{ id: string; full_name: string; role: string; org_id: string | null; designation?: string | null; assigned_ward?: string | null }>>([]);
  const [selectedOfficerId, setSelectedOfficerId] = useState("");
  const [deptId, setDeptId] = useState(currentDepartmentId || departments[0]?.id || "");
  const [orgId, setOrgId] = useState(currentOrgId || organisations[0]?.id || "ORG-LOCAL-VASHINAKA");
  const [teamName, setTeamName] = useState(currentTeam || "");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/hierarchy")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { staff?: typeof staffList } | null) => {
        if (active && data?.staff) setStaffList(data.staff);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);

  const [escalateReason, setEscalateReason] = useState("");
  const [showEscalate, setShowEscalate] = useState(false);

  const [overrideLevel, setOverrideLevel] = useState<PriorityLevel>(currentPriority);
  const [overrideReason, setOverrideReason] = useState("");
  const [progressNote, setProgressNote] = useState("");
  const [completionNote, setCompletionNote] = useState("");
  const [completionPhotos, setCompletionPhotos] = useState<string[]>([]);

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
      <div className="rounded-xl border border-teal/30 bg-teal-soft/50 px-4 py-3 text-xs text-navy">
        <span className="font-bold">Workflow steps:</span>{" "}
        <span>1. Assign to an officer/team</span> {"→ "}
        <span>2. Click Accept Task &amp; Update Progress</span> {"→ "}
        <span>3. Enter completion summary &amp; click Mark Complete &amp; Ask Citizen to Verify</span>
      </div>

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

          {!isFieldWorker && (
            <label className="text-xs font-semibold text-ink-soft">
              Assign to Officer / Personnel
              <select
                value={selectedOfficerId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedOfficerId(id);
                  const found = staffList.find((s) => s.id === id);
                  if (found && !teamName.trim()) {
                    setTeamName(found.full_name);
                  }
                }}
                className="mt-1 w-full rounded-xl border border-hairline bg-paper px-3 py-2 text-sm text-ink"
              >
                <option value="">-- Select Officer / Field Worker --</option>
                {staffList
                  .filter((s) => (!isNgo ? true : s.org_id === orgId))
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.designation || s.role}{s.assigned_ward ? ` · ${s.assigned_ward}` : ""})
                    </option>
                  ))}
              </select>
            </label>
          )}

          <label className="text-xs font-semibold text-ink-soft">
            {isNgo ? "NGO Field Worker / Team" : "Field Team / Officer Name"}
            <input
              type="text"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder={isNgo ? "e.g., JanAwaaz Field Team B" : "e.g., Vashi Naka Road Maintenance Team"}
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
          {!isFieldWorker && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const chosenStaff = staffList.find((s) => s.id === selectedOfficerId);
                void postPatch(
                  {
                    action: "assign",
                    org_id: orgId,
                    org_name: selectedOrg?.name,
                    department_id: selectedDept?.id,
                    department_name: selectedDept?.name,
                    team_or_officer_id: selectedOfficerId || undefined,
                    team_or_officer_name: teamName.trim() || chosenStaff?.full_name || undefined,
                    expected_completion_at: expectedDate ? new Date(expectedDate).toISOString() : undefined,
                    notes: notes.trim() || undefined,
                  },
                  "Work assignment recorded and assignee notified. Next: the assigned officer accepts the task, updates progress, and marks it complete.",
                );
              }}
              className="pill bg-ink px-4 py-2 text-xs font-semibold text-cream transition hover:bg-[#16264f] disabled:opacity-50"
            >
              {isNgo ? "Assign Field Worker" : "Assign / Delegate"}
            </button>
          )}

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

      {/* Step 2 & 3: Progress Update & Complete Task */}
      <div className="card p-5 space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
          Work Progress &amp; Completion
        </h2>

        <div>
          <label className="text-xs font-semibold text-ink-soft">
            Field Progress Note
            <input
              type="text"
              value={progressNote}
              onChange={(e) => setProgressNote(e.target.value)}
              placeholder="e.g., Crew arrived on site, patching started"
              className="mt-1 w-full rounded-xl border border-hairline bg-paper px-3 py-2 text-sm text-ink"
            />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void postPatch(
                {
                  status: "in_progress",
                  progress_notes: progressNote.trim() || "Field work in progress",
                },
                "Progress updated.",
              )
            }
            className="btn-secondary mt-2 px-4 py-2 text-xs"
          >
            Update Progress (In Progress)
          </button>
        </div>

        <div className="border-t border-hairline pt-4">
          <label className="text-xs font-semibold text-ink-soft">
            Completion Summary (required to mark complete)
            <textarea
              rows={2}
              value={completionNote}
              onChange={(e) => setCompletionNote(e.target.value)}
              placeholder="Explain what work was completed..."
              className="mt-1 w-full rounded-xl border border-hairline bg-paper px-3 py-2 text-sm text-ink"
            />
          </label>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-hairline bg-cream px-3 py-1.5 text-xs font-semibold text-navy hover:border-teal">
              <CameraIcon className="h-3.5 w-3.5 text-teal" />
              <span>Add completion photo ({completionPhotos.length}/3)</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={async (e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  if (files.length === 0) return;
                  try {
                    const encoded = await Promise.all(
                      files.slice(0, 3 - completionPhotos.length).map(compressCompletionPhoto),
                    );
                    setCompletionPhotos((prev) => [...prev, ...encoded]);
                  } catch {
                    setErr("Could not read one of the photos.");
                  }
                }}
              />
            </label>
          </div>

          {completionPhotos.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {completionPhotos.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={i}
                  src={src}
                  alt={`Completion ${i + 1}`}
                  className="h-16 w-16 rounded-lg border border-hairline object-cover"
                />
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (completionNote.trim().length < 5) {
                setErr("Please enter a short completion note (at least 5 characters) before marking complete.");
                return;
              }
              void postPatch(
                {
                  status: "awaiting_verification",
                  note: completionNote.trim(),
                  authority_photos: completionPhotos,
                },
                "Marked complete! Citizen has been notified to verify the work.",
              );
            }}
            className="btn-primary mt-3 px-4 py-2.5 text-xs"
          >
            <CheckIcon className="h-4 w-4" />
            <span>Mark Complete &amp; Ask Citizen to Verify</span>
          </button>
        </div>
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
