"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const urlToken = searchParams.get("token") || "";
  const [email, setEmail] = useState("");
  const [token, setToken] = useState(urlToken);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [step, setStep] = useState<"request" | "reset">(urlToken ? "reset" : "request");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (urlToken) {
      setToken(urlToken);
      setStep("reset");
    }
  }, [urlToken]);

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as {
        message?: string;
        emailDeliveryError?: string | null;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Request failed.");
        return;
      }
      setMessage(
        data.emailDeliveryError
          ? `${data.message} (Email note: ${data.emailDeliveryError})`
          : data.message || "Reset instructions sent if account exists.",
      );
      setStep("reset");
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, confirmPassword }),
      });
      const data = (await res.json()) as { reset?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error || "Could not reset password.");
        return;
      }
      setMessage("Password updated! You can now sign in with your new password.");
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-md items-center px-4 py-12 sm:px-6">
      <div className="card w-full p-6 sm:p-8">
        <h1 className="font-serif text-2xl tracking-tight text-ink">
          {step === "request" ? "Forgot Password" : "Reset Password"}
        </h1>
        <p className="mt-1.5 text-sm text-ink-soft">
          {step === "request"
            ? "Enter your citizen email to request a password reset token."
            : "Enter the reset token from your email and choose a new password."}
        </p>

        {step === "request" ? (
          <form onSubmit={handleRequest} className="mt-5 space-y-4">
            <div>
              <label htmlFor="fp-email" className="text-xs font-semibold text-ink">
                Email address
              </label>
              <input
                id="fp-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-plum px-5 py-3 text-sm font-semibold text-white"
            >
              {loading ? "Sending…" : "Send Reset Link"}
            </button>
            <button
              type="button"
              onClick={() => setStep("reset")}
              className="w-full text-xs font-semibold text-plum hover:underline"
            >
              Already have a reset token?
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="mt-5 space-y-3.5">
            <div>
              <label htmlFor="rp-token" className="text-xs font-semibold text-ink">
                Reset token
              </label>
              <input
                id="rp-token"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 font-mono text-xs text-ink"
              />
            </div>
            <div>
              <label htmlFor="rp-pw" className="text-xs font-semibold text-ink">
                New password
              </label>
              <input
                id="rp-pw"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="rp-pw2" className="text-xs font-semibold text-ink">
                Confirm password
              </label>
              <input
                id="rp-pw2"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-plum px-5 py-3 text-sm font-semibold text-white"
            >
              {loading ? "Updating…" : "Update Password"}
            </button>
          </form>
        )}

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
            {message}
          </p>
        )}

        <p className="mt-5 text-center text-xs text-ink-soft">
          <Link href="/login" className="font-semibold text-plum hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-[70vh] w-full max-w-md items-center px-4 py-12 text-sm text-ink-soft sm:px-6">
          Loading…
        </div>
      }
    >
      <ForgotPasswordForm />
    </Suspense>
  );
}
