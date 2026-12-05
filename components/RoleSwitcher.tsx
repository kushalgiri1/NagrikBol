"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BuildingIcon, ShieldIcon } from "./Icons";
import { ROLE_PROFILES, useDemoRole } from "./RoleProvider";
import type { DemoRole } from "@/lib/types";

const ROLES: DemoRole[] = ["citizen", "municipal", "ngo", "officer", "supervisor", "admin"];

export function RoleSwitcher({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const { role, profile, setRole } = useDemoRole();
  const [error, setError] = useState<string | null>(null);

  async function handleSelect(next: DemoRole) {
    setError(null);
    const res = await setRole(next);
    if (!res.ok) {
      setError(res.error || "Could not switch demo role.");
      return;
    }
    if (next === "citizen") {
      router.push("/dashboard");
    }
    router.refresh();
  }

  if (compact) {
    return (
      <div className="flex items-center gap-1.5">
        <span className="hidden items-center gap-1 rounded-full bg-cream-deep px-2.5 py-1 text-[0.68rem] font-semibold text-ink-soft lg:inline-flex">
          <ShieldIcon className="h-3 w-3 text-plum" />
          {profile.label}
        </span>
        <select
          value={role}
          aria-label="Demo role selector"
          onChange={(e) => void handleSelect(e.target.value as DemoRole)}
          className="pill h-9 cursor-pointer border border-hairline bg-paper px-2.5 text-xs font-semibold text-ink focus:border-plum focus:outline-none"
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              Role: {ROLE_PROFILES[r].label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div className="card p-4 sm:p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-plum">
            <BuildingIcon className="h-3.5 w-3.5" />
            Demo Role &amp; Organisation Switcher
          </p>
          <p className="mt-1 text-sm font-semibold text-ink">
            Signed in as: <span className="text-plum">{profile.label}</span> ·{" "}
            <span className="font-normal text-ink-soft">{profile.organisation}</span>
          </p>
          <p className="mt-0.5 text-[0.7rem] text-ink-faint">
            Prototype role selector — no real government login or municipal integration.
          </p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Select demo role">
          {ROLES.map((r) => {
            const active = role === r;
            return (
              <button
                key={r}
                type="button"
                aria-pressed={active}
                onClick={() => void handleSelect(r)}
                className={`pill px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-ink text-cream shadow-sm"
                    : "border border-hairline bg-cream/60 text-ink-soft hover:bg-cream-deep hover:text-ink"
                }`}
              >
                {ROLE_PROFILES[r].label}
              </button>
            );
          })}
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </p>
      )}
    </div>
  );
}
