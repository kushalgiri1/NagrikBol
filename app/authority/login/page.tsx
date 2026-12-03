"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BuildingIcon, ShieldIcon } from "@/components/Icons";
import { ROLE_PROFILES, useDemoRole } from "@/components/RoleProvider";
import type { DemoRole } from "@/lib/types";

const AUTHORITY_ROLES: DemoRole[] = ["municipal", "ngo", "officer", "supervisor", "admin"];

export default function AuthorityLoginPage() {
  const router = useRouter();
  const { setRole } = useDemoRole();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState<DemoRole>("municipal");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCredentialLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, portal: "authority" }),
      });
      const raw = await res.text();
      let data: { error?: string } = {};
      try {
        data = JSON.parse(raw) as { error?: string };
      } catch {
        // Non-JSON response
      }
      if (!res.ok) {
        setError(data.error || `Authority sign-in failed (HTTP ${res.status}).`);
        return;
      }
      router.push("/authority/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoSwitch() {
    setLoading(true);
    setError(null);
    try {
      await setRole(selectedRole);
      const check = await fetch("/api/auth/session", { cache: "no-store" });
      const data = (await check.json()) as { session?: { role?: string } | null };
      if (!data.session || data.session.role === "citizen") {
        setError("Demo login is disabled or failed.");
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
              Authority Console Sign-In
            </h1>
            <p className="text-xs text-ink-faint">
              Officer · Supervisor · Org Admin · System Admin
            </p>
          </div>
        </div>

        <form onSubmit={handleCredentialLogin} className="mt-6 space-y-3.5">
          <div>
            <label htmlFor="auth-email" className="text-xs font-semibold text-ink">
              Official email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="officer@organisation.org"
              className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink focus:border-plum focus:bg-paper focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="auth-pw" className="text-xs font-semibold text-ink">
              Password
            </label>
            <input
              id="auth-pw"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink focus:border-plum focus:bg-paper focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-ink px-5 py-3 text-sm font-semibold text-cream transition hover:bg-[#16264f] disabled:opacity-50"
          >
            {loading ? "Signing in…" : "Sign In to Authority Dashboard"}
          </button>
        </form>

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </p>
        )}

        <div className="mt-6 border-t border-hairline pt-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
            <ShieldIcon className="h-3.5 w-3.5 text-plum" />
            Prototype Demo Mode (Role Switcher)
          </p>
          <p className="mt-1 text-[0.7rem] text-ink-faint">
            Disabled automatically when <code>NAGRIKBOL_DEMO_MODE=false</code>. Authority accounts
            cannot be created via public citizen registration.
          </p>
          <div className="mt-3 flex gap-2">
            <select
              value={selectedRole}
              aria-label="Select demo authority role"
              onChange={(e) => setSelectedRole(e.target.value as DemoRole)}
              className="flex-1 rounded-xl border border-hairline bg-cream/40 px-3 py-2 text-xs font-semibold text-ink"
            >
              {AUTHORITY_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_PROFILES[r].label} ({ROLE_PROFILES[r].organisation})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleDemoSwitch()}
              className="pill shrink-0 border border-hairline bg-paper px-3.5 py-2 text-xs font-semibold text-ink hover:border-plum"
            >
              Demo Enter
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
