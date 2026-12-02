"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface ProfileData {
  id: string;
  fullName: string;
  email: string | null;
  mobile: string | null;
  preferredLanguage: string;
  emailVerified: boolean;
}

export default function CitizenProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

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
        }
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
      if (res.ok) setMsg("Profile updated.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  if (loading) {
    return <div className="mx-auto max-w-xl px-4 py-12 text-sm text-ink-soft">Loading profile…</div>;
  }

  if (!profile) return null;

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

      <form onSubmit={handleSave} className="card mt-6 space-y-4 p-6">
        <div>
          <label htmlFor="prof-name" className="text-xs font-semibold text-ink">
            Full name
          </label>
          <input
            id="prof-name"
            value={profile.fullName}
            onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
            className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink"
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
        </div>

        <div>
          <label htmlFor="prof-mobile" className="text-xs font-semibold text-ink">
            Mobile number
          </label>
          <input
            id="prof-mobile"
            value={profile.mobile || ""}
            onChange={(e) => setProfile({ ...profile, mobile: e.target.value })}
            className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-sm text-ink"
          />
        </div>

        <div>
          <label htmlFor="prof-lang" className="text-xs font-semibold text-ink">
            Preferred language
          </label>
          <select
            id="prof-lang"
            value={profile.preferredLanguage}
            onChange={(e) => setProfile({ ...profile, preferredLanguage: e.target.value })}
            className="mt-1 w-full rounded-xl border border-hairline bg-cream/40 px-3 py-2.5 text-sm text-ink"
          >
            <option value="mr">मराठी (Marathi)</option>
            <option value="hi">हिन्दी (Hindi)</option>
            <option value="hg">Hinglish</option>
            <option value="en">English</option>
          </select>
        </div>

        {msg && <p className="text-xs font-medium text-emerald-700">{msg}</p>}

        <div className="flex items-center justify-between pt-2">
          <Link href="/dashboard" className="text-xs font-semibold text-plum hover:underline">
            Back to My Complaints
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="pill bg-ink px-5 py-2.5 text-xs font-semibold text-cream"
          >
            {saving ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
