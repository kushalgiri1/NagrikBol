"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function CitizenRegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("mr");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          mobile,
          preferredLanguage,
          password,
          confirmPassword,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Registration failed.");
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
    <div className="mx-auto flex min-h-[75vh] w-full max-w-md items-center px-4 py-10 sm:px-6">
      <form onSubmit={handleSubmit} className="card w-full p-6 sm:p-8">
        <h1 className="font-serif text-3xl tracking-tight text-ink">Create Citizen Account</h1>
        <p className="mt-1.5 text-sm text-ink-soft">
          Register once to save your complaints and receive status updates.
        </p>

        <div className="mt-5 space-y-3.5">
          <div>
            <label htmlFor="reg-name" className="text-xs font-semibold text-ink">
              Full name
            </label>
            <input
              id="reg-name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Ananya Patil"
              className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink focus:border-plum focus:bg-paper focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="text-xs font-semibold text-ink">
              Email address
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink focus:border-plum focus:bg-paper focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-mobile" className="text-xs font-semibold text-ink">
                Mobile number
              </label>
              <input
                id="reg-mobile"
                type="tel"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="9876543210"
                className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink focus:border-plum focus:bg-paper focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="reg-lang" className="text-xs font-semibold text-ink">
                Preferred language
              </label>
              <select
                id="reg-lang"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3 py-2.5 text-sm text-ink focus:border-plum focus:bg-paper focus:outline-none"
              >
                <option value="mr">मराठी (Marathi)</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="hg">Hinglish</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="reg-pw" className="text-xs font-semibold text-ink">
              Password (minimum 8 characters)
            </label>
            <input
              id="reg-pw"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink focus:border-plum focus:bg-paper focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-pw2" className="text-xs font-semibold text-ink">
              Confirm password
            </label>
            <input
              id="reg-pw2"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink focus:border-plum focus:bg-paper focus:outline-none"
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
          {loading ? "Creating account…" : "Create Citizen Account"}
        </button>

        <p className="mt-5 text-center text-xs text-ink-soft">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-plum hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
