"use client";

import { useState } from "react";
import { CATEGORIES, type Category } from "@/lib/types";

export function AdminHierarchyPanel({
  organisations,
  wards,
  onCreated,
}: {
  organisations: Array<{ id: string; name: string; type: string }>;
  wards: Array<{ id: string; name: string; zone: string }>;
  onCreated: () => void;
}) {
  const [wardName, setWardName] = useState("");
  const [wardZone, setWardZone] = useState("Maharashtra Zone");
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState<"municipal" | "ngo">("ngo");
  const [deptName, setDeptName] = useState("");
  const [deptCat, setDeptCat] = useState<Category>("pothole");
  const [deptOrg, setDeptOrg] = useState(organisations[0]?.id || "ORG-MUNI-PUNE");

  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffRole, setStaffRole] = useState<"officer" | "supervisor" | "ngo">("officer");
  const [staffOrgId, setStaffOrgId] = useState(organisations[0]?.id || "ORG-MUNI-PUNE");
  const [staffWard, setStaffWard] = useState(wards[0]?.name || "");

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function postHierarchy(body: Record<string, unknown>, successText: string) {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/admin/hierarchy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErr(data.error || "Failed to save.");
        return;
      }
      setMsg(successText);
      onCreated();
    } catch {
      setErr("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <h2 className="font-display text-base font-bold text-navy">
          Maharashtra Authority, Ward &amp; NGO Management
        </h2>
        <p className="mt-1 text-xs text-ink-soft">
          Add wards or local areas (e.g., Vashi Naka), municipal departments, approved NGO partners,
          and field staff with explicit jurisdiction.
        </p>

        {msg && (
          <p className="mt-3 rounded-lg border border-teal/30 bg-teal-soft px-3 py-2 text-xs font-semibold text-navy">
            {msg}
          </p>
        )}
        {err && (
          <p className="mt-3 rounded-lg border border-[#E8BABA] bg-[#FBEAEA] px-3 py-2 text-xs font-semibold text-[#B83A3A]">
            {err}
          </p>
        )}

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {/* Add Ward / Local Area */}
          <div className="rounded-xl border border-hairline bg-cream/40 p-4">
            <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-navy">
              Add Ward / Local Area
            </h3>
            <div className="mt-3 space-y-2.5">
              <input
                type="text"
                value={wardName}
                onChange={(e) => setWardName(e.target.value)}
                placeholder="e.g., Vashi Naka"
                className="w-full rounded-lg border border-hairline bg-paper px-3 py-2 text-xs text-ink"
              />
              <input
                type="text"
                value={wardZone}
                onChange={(e) => setWardZone(e.target.value)}
                placeholder="Zone (e.g., Navi Mumbai / M-East)"
                className="w-full rounded-lg border border-hairline bg-paper px-3 py-2 text-xs text-ink"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void postHierarchy(
                    { kind: "ward", name: wardName, zone: wardZone },
                    `Added local area: ${wardName}`,
                  ).then(() => setWardName(""))
                }
                className="btn-primary px-4 py-2 text-xs"
              >
                Add Ward / Area
              </button>
            </div>
          </div>

          {/* Add Organisation / NGO */}
          <div className="rounded-xl border border-hairline bg-cream/40 p-4">
            <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-navy">
              Register Authority or NGO Partner
            </h3>
            <div className="mt-3 space-y-2.5">
              <input
                type="text"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="Organisation or NGO name"
                className="w-full rounded-lg border border-hairline bg-paper px-3 py-2 text-xs text-ink"
              />
              <select
                value={orgType}
                onChange={(e) => setOrgType(e.target.value as "municipal" | "ngo")}
                className="w-full rounded-lg border border-hairline bg-paper px-3 py-2 text-xs text-ink"
              >
                <option value="ngo">Approved NGO Implementation Partner</option>
                <option value="municipal">Municipal / Local Authority Body</option>
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void postHierarchy(
                    { kind: "organisation", name: orgName, type: orgType },
                    `Registered ${orgType.toUpperCase()}: ${orgName}`,
                  ).then(() => setOrgName(""))
                }
                className="btn-primary px-4 py-2 text-xs"
              >
                Register Organisation
              </button>
            </div>
          </div>

          {/* Add Department */}
          <div className="rounded-xl border border-hairline bg-cream/40 p-4">
            <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-navy">
              Add Department
            </h3>
            <div className="mt-3 space-y-2.5">
              <input
                type="text"
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                placeholder="e.g., Ward Roads & Pothole Cell"
                className="w-full rounded-lg border border-hairline bg-paper px-3 py-2 text-xs text-ink"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={deptCat}
                  onChange={(e) => setDeptCat(e.target.value as Category)}
                  className="rounded-lg border border-hairline bg-paper px-2.5 py-2 text-xs text-ink"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={deptOrg}
                  onChange={(e) => setDeptOrg(e.target.value)}
                  className="rounded-lg border border-hairline bg-paper px-2.5 py-2 text-xs text-ink"
                >
                  {organisations.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void postHierarchy(
                    { kind: "department", name: deptName, category: deptCat, org_id: deptOrg },
                    `Added department: ${deptName}`,
                  ).then(() => setDeptName(""))
                }
                className="btn-primary px-4 py-2 text-xs"
              >
                Add Department
              </button>
            </div>
          </div>

          {/* Add Authority / NGO Staff */}
          <div className="rounded-xl border border-hairline bg-cream/40 p-4">
            <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-navy">
              Add Staff / Field Officer
            </h3>
            <div className="mt-3 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="Full name"
                  className="rounded-lg border border-hairline bg-paper px-3 py-2 text-xs text-ink"
                />
                <input
                  type="email"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="Email"
                  className="rounded-lg border border-hairline bg-paper px-3 py-2 text-xs text-ink"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value as "officer" | "supervisor" | "ngo")}
                  className="rounded-lg border border-hairline bg-paper px-2 py-2 text-xs text-ink"
                >
                  <option value="officer">Ward Officer</option>
                  <option value="supervisor">Supervisor</option>
                  <option value="ngo">NGO Member</option>
                </select>
                <select
                  value={staffOrgId}
                  onChange={(e) => setStaffOrgId(e.target.value)}
                  className="rounded-lg border border-hairline bg-paper px-2 py-2 text-xs text-ink"
                >
                  {organisations.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={staffWard}
                  onChange={(e) => setStaffWard(e.target.value)}
                  placeholder="Ward / Area"
                  className="rounded-lg border border-hairline bg-paper px-2.5 py-2 text-xs text-ink"
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const org = organisations.find((o) => o.id === staffOrgId);
                  void postHierarchy(
                    {
                      kind: "staff",
                      full_name: staffName,
                      email: staffEmail,
                      role: staffRole,
                      org_id: staffOrgId,
                      organisation_name: org?.name,
                      assigned_ward: staffWard,
                    },
                    `Added staff member: ${staffName}`,
                  ).then(() => {
                    setStaffName("");
                    setStaffEmail("");
                  });
                }}
                className="btn-primary px-4 py-2 text-xs"
              >
                Add Staff Member
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
