"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRightIcon, BuildingIcon, ShieldIcon } from "@/components/Icons";
import { ROLE_PROFILES, useDemoRole } from "@/components/RoleProvider";
import type { DemoRole } from "@/lib/types";

const AUTHORITY_ROLES: DemoRole[] = ["municipal", "ngo", "officer", "supervisor", "admin"];

export default function DemoSectionPage() {
  const router = useRouter();
  const { role, session, setRole, logout } = useDemoRole();
  const [loadingRole, setLoadingRole] = useState<DemoRole | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function enterDemoRole(targetRole: DemoRole) {
    setLoadingRole(targetRole);
    setError(null);
    const result = await setRole(targetRole);
    setLoadingRole(null);
    if (!result.ok) {
      setError(result.error || "Demo login is disabled or failed.");
      return;
    }
    if (targetRole === "citizen") {
      router.push("/dashboard");
    } else {
      router.push("/authority/dashboard");
    }
    router.refresh();
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-20 pt-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="pill inline-flex items-center gap-1.5 bg-plum-soft px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-plum">
            <ShieldIcon className="h-3.5 w-3.5" />
            Interactive Demo Section
          </span>
          <h1 className="mt-3 font-serif text-3xl tracking-tight text-ink sm:text-4xl">
            Explore NagrikBol Demo Roles
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
            Jump straight into the Citizen Dashboard with sample complaints or enter the Authority
            Console as a Municipal Officer, NGO Coordinator, Supervisor, or Admin — no password
            needed in prototype mode.
          </p>
        </div>

        {session && (
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.refresh();
            }}
            className="pill border border-hairline bg-paper px-4 py-2 text-xs font-semibold text-ink hover:border-rose-300 hover:text-rose-700"
          >
            Exit current session ({session.name})
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {/* Citizen Demo Card */}
        <section className="card flex flex-col justify-between p-6">
          <div>
            <span className="pill inline-flex items-center gap-1.5 bg-cream-deep px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-ink-soft">
              Citizen View
            </span>
            <h2 className="mt-3 font-serif text-2xl text-ink">Demo Citizen Account</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              View the 8 pre-loaded sample complaints across Marathi, Hindi, and English, test
              citizen verification, dispute resolution, and social sharing.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={loadingRole !== null}
              onClick={() => void enterDemoRole("citizen")}
              className="inline-flex items-center gap-2 rounded-full bg-plum px-5 py-3 text-sm font-semibold text-white transition hover:bg-plum-deep disabled:opacity-50"
            >
              {loadingRole === "citizen" ? "Entering…" : "Enter Demo Citizen"}
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* Authority Demo Card */}
        <section className="card flex flex-col justify-between p-6">
          <div>
            <span className="pill inline-flex items-center gap-1.5 bg-ink px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-cream">
              <BuildingIcon className="h-3.5 w-3.5" />
              Authority Console
            </span>
            <h2 className="mt-3 font-serif text-2xl text-ink">Demo Authority Roles</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Select any authority role below to open the Authority Dashboard immediately and manage
              complaints, upload completion evidence, and track SLAs.
            </p>
          </div>

          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            {AUTHORITY_ROLES.map((r) => {
              const active = session?.role === r && role === r;
              return (
                <button
                  key={r}
                  type="button"
                  disabled={loadingRole !== null}
                  onClick={() => void enterDemoRole(r)}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition disabled:opacity-50 ${
                    active
                      ? "border-ink bg-ink text-cream"
                      : "border-hairline bg-cream/40 text-ink hover:border-plum hover:bg-paper"
                  }`}
                >
                  <span className="truncate">{ROLE_PROFILES[r].label}</span>
                  <ArrowRightIcon className="h-3.5 w-3.5 shrink-0 opacity-70" />
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-hairline bg-paper/70 px-4 py-3 text-xs text-ink-soft">
        <span>
          Prototype Demo Mode is active — switch freely between Citizen and Authority views.
        </span>
        <Link href="/authority/dashboard" className="font-semibold text-plum hover:underline">
          Open Authority Dashboard
        </Link>
      </div>
    </div>
  );
}
