"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRightIcon, BuildingIcon, ShieldIcon } from "@/components/Icons";
import { ROLE_PROFILES, useDemoRole } from "@/components/RoleProvider";
import type { DemoRole } from "@/lib/types";

const AUTHORITY_ROLES: DemoRole[] = ["municipal", "ngo", "officer", "supervisor", "admin"];

export default function AuthorityDemoEntryPage() {
  const router = useRouter();
  const { setRole } = useDemoRole();
  const [selectedRole, setSelectedRole] = useState<DemoRole>("municipal");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDemoSwitch(targetRole: DemoRole = selectedRole) {
    setLoading(true);
    setError(null);
    try {
      const result = await setRole(targetRole);
      if (!result.ok) {
        setError(result.error || "Demo mode is disabled or failed.");
        return;
      }
      router.push("/authority/dashboard");
      router.refresh();
    } catch {
      setError("Demo login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[75vh] w-full max-w-md items-center px-4 py-10 sm:px-6">
      <div className="card w-full p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink text-cream">
            <BuildingIcon className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-serif text-2xl tracking-tight text-ink">
              Authority Demo Console
            </h1>
            <p className="text-xs text-ink-faint">
              Municipal · NGO · Officer · Supervisor · Admin
            </p>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-ink-soft">
          Choose a demo authority role to enter the Authority Dashboard immediately — no password
          required.
        </p>

        <div className="mt-4 grid gap-2">
          {AUTHORITY_ROLES.map((r) => (
            <button
              key={r}
              type="button"
              disabled={loading}
              onClick={() => void handleDemoSwitch(r)}
              className="flex items-center justify-between rounded-xl border border-hairline bg-cream/40 px-4 py-2.5 text-left text-xs font-semibold text-ink transition hover:border-plum hover:bg-paper disabled:opacity-50"
            >
              <span>
                {ROLE_PROFILES[r].label}{" "}
                <span className="font-normal text-ink-faint">
                  · {ROLE_PROFILES[r].organisation}
                </span>
              </span>
              <ArrowRightIcon className="h-3.5 w-3.5 shrink-0 text-plum" />
            </button>
          ))}
        </div>

        <div className="mt-4 flex gap-2 border-t border-hairline pt-4">
          <select
            value={selectedRole}
            aria-label="Select demo authority role"
            onChange={(e) => setSelectedRole(e.target.value as DemoRole)}
            className="flex-1 rounded-xl border border-hairline bg-cream/40 px-3 py-2 text-xs font-semibold text-ink"
          >
            {AUTHORITY_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_PROFILES[r].label}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleDemoSwitch(selectedRole)}
            className="pill shrink-0 bg-plum px-4 py-2 text-xs font-semibold text-white hover:bg-plum-deep disabled:opacity-50"
          >
            {loading ? "Entering…" : "Open Dashboard"}
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-hairline pt-4 text-xs text-ink-soft">
          <Link href="/demo" className="inline-flex items-center gap-1 font-semibold text-plum hover:underline">
            <ShieldIcon className="h-3.5 w-3.5" />
            Demo Hub
          </Link>
          <Link href="/" className="hover:text-ink hover:underline">
            Back to Citizen Home
          </Link>
        </div>
      </div>
    </div>
  );
}
