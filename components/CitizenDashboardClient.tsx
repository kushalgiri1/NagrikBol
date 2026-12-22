"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRightIcon,
  BuildingIcon,
  CategoryIcon,
  ClockIcon,
  MicIcon,
  PinIcon,
  SearchIcon,
} from "@/components/Icons";
import { useLanguage } from "@/components/LanguageProvider";
import { ReadAloudButton } from "@/components/ReadAloudButton";
import { StatusBadge } from "@/components/StatusBadge";
import { CITIZEN_STATUS_SIMPLE } from "@/lib/i18n";
import { CATEGORY_LABELS, formatDate } from "@/lib/labels";
import type { Complaint, Language } from "@/lib/types";

type TabKey = "all" | "active" | "verify" | "escalated" | "resolved";

const EMPTY_COPY: Record<
  Language,
  { title: string; subtitle: string; cta: string; speech: string }
> = {
  en: {
    title: "You have not reported any problems yet.",
    subtitle: "Press the button below to speak or write about a problem in your area.",
    cta: "Report your first problem.",
    speech: "You have not reported any problems yet. Press Report your first problem to begin.",
  },
  mr: {
    title: "तुम्ही अजून कोणतीही समस्या नोंदवलेली नाही.",
    subtitle: "तुमच्या परिसरातील समस्या बोलून किंवा लिहून सांगण्यासाठी खालील बटण दाबा.",
    cta: "तुमची पहिली समस्या नोंदवा.",
    speech: "तुम्ही अजून कोणतीही समस्या नोंदवलेली नाही. सुरू करण्यासाठी खालील बटण दाबा.",
  },
  hi: {
    title: "आपने अभी तक कोई समस्या दर्ज नहीं की है।",
    subtitle: "अपने इलाके की समस्या बोलकर या लिखकर बताने के लिए नीचे दिया बटन दबाएं।",
    cta: "अपनी पहली समस्या दर्ज करें।",
    speech: "आपने अभी तक कोई समस्या दर्ज नहीं की है। शुरू करने के लिए नीचे दिया बटन दबाएं।",
  },
  hg: {
    title: "Aapne abhi tak koi problem report nahi ki hai.",
    subtitle: "Apne area ki problem bolkar ya likhkar batane ke liye neeche button dabayein.",
    cta: "Apni pehli problem report karein.",
    speech: "Aapne abhi tak koi problem report nahi ki hai. Shuru karne ke liye button dabayein.",
  },
};

export function CitizenDashboardClient({ complaints: initialComplaints }: { complaints: Complaint[] }) {
  const router = useRouter();
  const { lang } = useLanguage();
  const [complaints, setComplaints] = useState<Complaint[]>(initialComplaints);
  const [tab, setTab] = useState<TabKey>("all");
  const [query, setQuery] = useState("");
  const [refInput, setRefInput] = useState("");

  useEffect(() => {
    setComplaints(initialComplaints);
  }, [initialComplaints]);

  useEffect(() => {
    let active = true;
    fetch("/api/complaints", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { complaints?: Complaint[] } | null) => {
        if (active && Array.isArray(data?.complaints)) {
          setComplaints(data.complaints);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const empty = EMPTY_COPY[lang];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return complaints.filter((c) => {
      if (tab === "active" && !["pending", "assigned", "in_progress", "reopened"].includes(c.status)) {
        return false;
      }
      if (tab === "verify" && c.status !== "awaiting_verification") {
        return false;
      }
      if (
        tab === "escalated" &&
        c.status !== "disputed" &&
        c.status !== "under_review" &&
        (c.escalation_level ?? 0) === 0
      ) {
        return false;
      }
      if (tab === "resolved" && c.status !== "resolved") {
        return false;
      }
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        CATEGORY_LABELS[lang][c.category].toLowerCase().includes(q)
      );
    });
  }, [complaints, tab, query, lang]);

  function openByReference(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = refInput.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/dashboard/${encodeURIComponent(cleaned)}`);
  }

  if (complaints.length === 0) {
    return (
      <div className="mt-6 space-y-5">
        <div className="card flex flex-col items-center px-6 py-14 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-soft text-teal">
            <MicIcon className="h-8 w-8" />
          </span>
          <h2 className="mt-5 font-display text-2xl font-bold text-navy">{empty.title}</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-soft">{empty.subtitle}</p>
          <div className="mt-4">
            <ReadAloudButton text={empty.speech} lang={lang} label="Listen" />
          </div>
          <Link
            href="/report"
            className="btn-primary mt-6 min-h-[56px] px-8 py-4 text-base font-bold"
          >
            <MicIcon className="h-5 w-5" />
            <span>{empty.cta}</span>
            <ArrowRightIcon className="h-5 w-5" />
          </Link>
        </div>

        <form
          onSubmit={openByReference}
          className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <label htmlFor="ref-lookup" className="text-sm font-medium text-navy">
            Already have a complaint reference number?
          </label>
          <div className="flex gap-2">
            <input
              id="ref-lookup"
              type="text"
              value={refInput}
              onChange={(e) => setRefInput(e.target.value)}
              placeholder="e.g. NB-2026-XXXXXX"
              className="w-48 rounded-lg border border-hairline bg-cream/60 px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-teal focus:bg-paper focus:outline-none"
            />
            <button type="submit" className="btn-secondary px-4 py-2 text-sm">
              Open
            </button>
          </div>
        </form>
      </div>
    );
  }

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: "all", label: `All (${complaints.length})` },
    { key: "active", label: "Being worked on" },
    { key: "verify", label: "Please check" },
    { key: "escalated", label: "Sent to higher officer" },
    { key: "resolved", label: "Fixed" },
  ];

  return (
    <div id="status-list" className="mt-6 space-y-4">
      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === t.key
                  ? "bg-navy text-white"
                  : "bg-cream text-ink-soft hover:bg-cream-deep hover:text-navy"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by place or ID..."
            aria-label="Search my complaints"
            className="w-full rounded-lg border border-hairline bg-cream/60 py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-faint focus:border-teal focus:bg-paper focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card p-8 text-center text-sm text-ink-soft">
          No complaints match this filter.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((c) => {
            const simpleStatus = CITIZEN_STATUS_SIMPLE[lang]?.[c.status] || c.status;
            const responsibleTeam =
              c.assigned_team || c.department_name || c.assigned_org || null;
            const problemTitle = CATEGORY_LABELS[lang][c.category];
            const speechSummary = `${problemTitle} at ${c.location}. ${simpleStatus}.${
              responsibleTeam ? ` Handled by ${responsibleTeam}.` : " Not assigned to a team yet."
            }`;

            return (
              <div
                key={c.id}
                role="link"
                tabIndex={0}
                onClick={() => router.push(`/dashboard/${c.id}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push(`/dashboard/${c.id}`);
                  }
                }}
                className="card group flex cursor-pointer flex-col justify-between p-5 transition hover:border-teal focus-visible:ring-2 focus-visible:ring-teal"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-soft text-teal">
                        <CategoryIcon category={c.category} className="h-6 w-6" />
                      </span>
                      <div>
                        <h2 className="font-display text-lg font-bold text-navy group-hover:text-teal">
                          {problemTitle}
                        </h2>
                        <p className="font-mono text-xs text-ink-faint">{c.id}</p>
                      </div>
                    </div>
                    <StatusBadge status={c.status} />
                  </div>

                  <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-ink">
                    <PinIcon className="h-4 w-4 shrink-0 text-teal" />
                    <span>{c.location}</span>
                  </p>

                  <p className="mt-2 rounded-lg bg-cream px-3 py-2 text-sm font-medium text-navy">
                    {simpleStatus}
                  </p>

                  <div className="mt-3 space-y-1 text-xs text-ink-soft">
                    {responsibleTeam ? (
                      <p className="flex items-center gap-1.5 font-medium text-teal">
                        <BuildingIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>Team: {responsibleTeam}</span>
                      </p>
                    ) : (
                      <p className="flex items-center gap-1.5 text-ink-faint">
                        <BuildingIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>Team not assigned yet</span>
                      </p>
                    )}
                    <p className="flex items-center gap-1.5">
                      <ClockIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>Last update: {formatDate(c.updated_at)}</span>
                    </p>
                  </div>
                </div>

                <div
                  className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  <ReadAloudButton
                    text={speechSummary}
                    lang={c.language}
                    label="Listen to update"
                  />
                  <Link
                    href={`/dashboard/${c.id}`}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-teal-soft px-3.5 py-2 text-xs font-semibold text-teal transition hover:bg-teal hover:text-white"
                  >
                    <span>Open complaint</span>
                    <ArrowRightIcon className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
