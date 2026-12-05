"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useDemoRole } from "@/components/RoleProvider";

interface ProfileData {
  id: string;
  fullName: string;
  email: string | null;
  mobile: string | null;
  preferredLanguage: string;
  emailVerified: boolean;
  isDemo?: boolean;
}

export default function CitizenProfilePage() {
  const router = useRouter();
  const { logout, refreshSession } = useDemoRole();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyToken, setVerifyToken] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/auth/profile", { cache: "no-store" });
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { profile: ProfileData };
          setProfile(data.profile);
        } else {
          setError("Could not load profile.");
        }
      } catch {
        setError("Network error while loading profile.");
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: profile.fullName,
          mobile: profile.mobile,
          preferredLanguage: profile.preferredLanguage,
        }),
      });
      const raw = await res.text();
      let data: { profile?: ProfileData; error?: string } = {};
      try {
        data = JSON.parse(raw) as { profile?: ProfileData; error?: string };
      } catch {
        // Non-JSON response
      }
      if (!res.ok) {
        setError(data.error || `Could not update profile (HTTP ${res.status}).`);
        return;
      }
      if (data.profile) {
        setProfile((prev) => (prev ? { ...prev, ...data.profile } : prev));
      }
      await refreshSession();
      setMsg("Profile updated.");
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRequestVerification() {
    setVerifying(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as {
        sent?: boolean;
        alreadyVerified?: boolean;
        demoToken?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Could not send verification email.");
        return;
      }
      if (data.alreadyVerified) {
        setProfile((p) => (p ? { ...p, emailVerified: true } : p));
        setMsg("Your email is already verified.");
      } else if (data.demoToken) {
        setVerifyToken(data.demoToken);
        setMsg("Prototype mode (no SMTP): verification token generated below. Click Verify Token to confirm.");
      } else {
        setMsg("Verification email sent. Check your inbox for the token.");
      }
    } catch {
      setError("Network error while requesting verification.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleConfirmVerification() {
    if (!verifyToken.trim()) return;
    setVerifying(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: verifyToken.trim() }),
      });
      const data = (await res.json()) as { verified?: boolean; error?: string };
      if (!res.ok || !data.verified) {
        setError(data.error || "Verification failed.");
        return;
      }
      setProfile((p) => (p ? { ...p, emailVerified: true } : p));
      setVerifyToken("");
      setMsg("Email verified!");
    } catch {
      setError("Network error while verifying token.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleLogout() {
    await logout();
    router.push("/");
    router.refresh();
  }

  if (loading) {
    return <div className="mx-auto max-w-xl px-4 py-12 text-sm text-ink-soft">Loading profile…</div>;
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-sm text-rose-700">
        {error || "Profile unavailable."}{" "}
        <Link href="/login" className="font-semibold text-plum underline">
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10 sm:px-6">
      <div className="flex items-center justify-between">
        <h1 className="font-serif text-3xl tracking-tight text-ink">My Profile</h1>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="pill border border-hairline bg-paper px-4 py-2 text-xs font-semibold text-ink hover:border-rose-300 hover:text-rose-700"
        >
          Sign Out
        </button>
      </div>

      {profile.isDemo && (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          You are using a Demo session.{" "}
          <Link href="/register" className="font-semibold underline">
            Create a citizen account
          </Link>{" "}
          to save your own profile and contact details.
        </div>
      )}

      <form onSubmit={handleSave} className="card mt-6 space-y-4 p-6">
        <div>
          <label htmlFor="prof-name" className="text-xs font-semibold text-ink">
            Full name
          </label>
          <input
            id="prof-name"
            disabled={profile.isDemo}
            value={profile.fullName}
            onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
            className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink disabled:opacity-60"
          />
        </div>

        <div>
          <p className="text-xs font-semibold text-ink">Email</p>
          <div className="mt-1 flex items-center justify-between rounded-xl border border-hairline bg-cream/30 px-3.5 py-2.5 text-sm text-ink-soft">
            <span>{profile.email || "—"}</span>
            <span
              className={`pill px-2.5 py-0.5 text-[0.65rem] font-semibold ${
                profile.emailVerified
                  ? "bg-emerald-50 text-emerald-800"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              {profile.emailVerified ? "Verified" : "Unverified"}
            </span>
          </div>
          {!profile.isDemo && !profile.emailVerified && profile.email && (
            <div className="mt-2 space-y-2 rounded-xl border border-hairline bg-cream/30 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[0.72rem] text-ink-soft">
                  Verify your email address to receive status updates.
                </span>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => void handleRequestVerification()}
                  className="pill border border-hairline bg-paper px-3 py-1 text-[0.7rem] font-semibold text-plum hover:border-plum disabled:opacity-50"
                >
                  {verifying ? "Working…" : "Get verification token"}
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={verifyToken}
                  onChange={(e) => setVerifyToken(e.target.value)}
                  placeholder="Paste verification token"
                  className="flex-1 rounded-lg border border-hairline bg-paper px-2.5 py-1.5 font-mono text-xs text-ink"
                />
                <button
                  type="button"
                  disabled={verifying || verifyToken.trim().length < 16}
                  onClick={() => void handleConfirmVerification()}
                  className="pill bg-plum px-3 py-1.5 text-[0.7rem] font-semibold text-white disabled:opacity-50"
                >
                  Verify Token
                </button>
              </div>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="prof-mobile" className="text-xs font-semibold text-ink">
            Mobile number
          </label>
          <input
            id="prof-mobile"
            disabled={profile.isDemo}
            value={profile.mobile || ""}
            onChange={(e) => setProfile({ ...profile, mobile: e.target.value })}
            className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink disabled:opacity-60"
          />
        </div>

        <div>
          <label htmlFor="prof-lang" className="text-xs font-semibold text-ink">
            Preferred language
          </label>
          <select
            id="prof-lang"
            disabled={profile.isDemo}
            value={profile.preferredLanguage || "en"}
            onChange={(e) => setProfile({ ...profile, preferredLanguage: e.target.value })}
            className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3 py-2.5 text-sm text-ink disabled:opacity-60"
          >
            <option value="mr">मराठी (Marathi)</option>
            <option value="hi">हिन्दी (Hindi)</option>
            <option value="hg">Hinglish</option>
            <option value="en">English</option>
          </select>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </p>
        )}
        {msg && (
          <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
            {msg}
          </p>
        )}

        <div className="flex items-center justify-between pt-2">
          <Link href="/dashboard" className="text-xs font-semibold text-plum hover:underline">
            Back to My Complaints
          </Link>
          {!profile.isDemo && (
            <button
              type="submit"
              disabled={saving}
              className="pill bg-ink px-5 py-2.5 text-xs font-semibold text-cream disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save Changes"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
