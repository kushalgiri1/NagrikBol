"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldIcon } from "@/components/Icons";

export default function CitizenLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, portal: "citizen" }),
      });
      const raw = await res.text();
      let data: { error?: string } = {};
      try {
        data = JSON.parse(raw) as { error?: string };
      } catch {
        // Non-JSON response
      }
      if (!res.ok) {
        setError(data.error || `Sign in failed (HTTP ${res.status}).`);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-md items-center px-4 py-12 sm:px-6">
      <form onSubmit={handleSubmit} className="card w-full p-6 sm:p-8">
        <h1 className="font-serif text-3xl tracking-tight text-ink">Citizen Sign In</h1>
        <p className="mt-1.5 text-sm text-ink-soft">
          Sign in to track your complaints and verify completed work.
        </p>

        <div className="mt-6 space-y-4">
          <div>
            <label htmlFor="cit-email" className="text-xs font-semibold text-ink">
              Email address
            </label>
            <input
              id="cit-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink focus:border-plum focus:bg-paper focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="cit-password" className="text-xs font-semibold text-ink">
                Password
              </label>
              <Link href="/forgot-password" className="text-xs font-semibold text-plum hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="cit-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink focus:border-plum focus:bg-paper focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-6 w-full rounded-full bg-plum px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-plum-deep disabled:opacity-50"
        >
          {loading ? "Signing in…" : "Sign In"}
        </button>

        <p className="mt-5 text-center text-xs text-ink-soft">
          New to NagrikBol?{" "}
          <Link href="/register" className="font-semibold text-plum hover:underline">
            Create a citizen account
          </Link>
        </p>

        <p className="mt-4 flex items-center justify-center gap-1.5 border-t border-hairline pt-4 text-[0.7rem] text-ink-faint">
          <ShieldIcon className="h-3.5 w-3.5" />
          Protected with scrypt password hashing and HttpOnly cookies.
        </p>
      </form>
    </div>
  );
}
