"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowRightIcon,
  CategoryIcon,
  ClockIcon,
  MicIcon,
  PinIcon,
  SearchIcon,
} from "@/components/Icons";
import { useLanguage } from "@/components/LanguageProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { CITIZEN_STATUS_SIMPLE } from "@/lib/i18n";
import { CATEGORY_LABELS, PRIORITY_STYLES, formatDate } from "@/lib/labels";
import type { Complaint } from "@/lib/types";

type TabKey = "all" | "active" | "verify" | "escalated" | "resolved";

export function CitizenDashboardClient({ complaints }: { complaints: Complaint[] }) {
  const router = useRouter();
  const { lang } = useLanguage();
  const [tab, setTab] = useState<TabKey>("all");
  const [query, setQuery] = useState("");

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

  if (complaints.length === 0) {
    return (
      <div className="card mt-4 flex flex-col items-center px-6 py-14 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-teal-soft text-teal">
          <MicIcon className="h-6 w-6" />
        </span>
        <h3 className="mt-4 font-display text-lg font-bold text-navy">No complaints yet</h3>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
          Your first report takes about two minutes. Speak or type in Marathi, Hindi, Hinglish, or
          English.
        </p>
        <Link href="/report" className="btn-primary mt-6 px-5 py-3 text-sm">
          Start reporting
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: "all", label: `All (${complaints.length})` },
    { key: "active", label: "In Progress" },
    { key: "verify", label: "Needs Verification" },
    { key: "escalated", label: "Sent to Higher Officer" },
    { key: "resolved", label: "Fixed & Verified" },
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
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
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
            placeholder="Search ID or location..."
            aria-label="Search my complaints"
            className="w-full rounded-lg border border-hairline bg-cream/60 py-2 pl-9 pr-3 text-xs text-ink placeholder:text-ink-faint focus:border-teal focus:bg-paper focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card p-8 text-center text-sm text-ink-soft">
          No complaints match this filter.
        </div>
      ) : (
        <>
          {/* Desktop Table — Entire row is clickable */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline bg-cream-deep/60 text-xs font-semibold uppercase tracking-[0.08em] text-ink-soft">
                <tr>
                  <th className="px-4 py-3">Complaint</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Responsible Team</th>
                  <th className="px-4 py-3">What is happening</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right" aria-label="Open" />
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {filtered.map((c) => {
                  const simpleStatus = CITIZEN_STATUS_SIMPLE[lang]?.[c.status] || c.status;
                  return (
                    <tr
                      key={c.id}
                      tabIndex={0}
                      role="link"
                      onClick={() => router.push(`/dashboard/${c.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          router.push(`/dashboard/${c.id}`);
                        }
                      }}
                      className="cursor-pointer transition hover:bg-teal-soft/30 focus-visible:bg-teal-soft/40 focus-visible:outline-none"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-soft text-teal">
                            <CategoryIcon category={c.category} className="h-4.5 w-4.5" />
                          </span>
                          <div>
                            <p className="font-semibold text-navy">
                              {CATEGORY_LABELS[lang][c.category]}
                            </p>
                            <p className="font-mono text-[0.7rem] text-ink-soft">{c.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="max-w-[180px] truncate px-4 py-3.5 text-xs text-ink-soft">
                        {c.location}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink-soft">
                        {c.assigned_team || c.department_name || c.assigned_org || "Local office"}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col gap-1">
                          <StatusBadge status={c.status} />
                          <span className="text-[0.72rem] text-ink-soft">{simpleStatus}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink-soft">
                        {formatDate(c.updated_at)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <ArrowRightIcon className="inline h-4 w-4 text-teal" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards — Entire card is clickable */}
          <ul className="space-y-3 md:hidden">
            {filtered.map((complaint) => {
              const simpleStatus =
                CITIZEN_STATUS_SIMPLE[lang]?.[complaint.status] || complaint.status;
              return (
                <li key={complaint.id}>
                  <Link
                    href={`/dashboard/${complaint.id}`}
                    className="card block p-4 transition hover:border-teal active:scale-[0.99]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-soft text-teal">
                          <CategoryIcon category={complaint.category} className="h-5 w-5" />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-navy">
                            {CATEGORY_LABELS[lang][complaint.category]}
                          </p>
                          <p className="font-mono text-[0.7rem] text-ink-soft">{complaint.id}</p>
                        </div>
                      </div>
                      <ArrowRightIcon className="h-4 w-4 shrink-0 text-teal" />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <StatusBadge status={complaint.status} />
                      <span
                        className={`pill px-2 py-0.5 text-[0.68rem] font-semibold ring-1 ${
                          PRIORITY_STYLES[complaint.priority_level ?? "Normal"] ||
                          PRIORITY_STYLES.Normal
                        }`}
                      >
                        {complaint.priority_level ?? "Normal"}
                      </span>
                    </div>

                    <p className="mt-2 text-xs font-medium text-navy">{simpleStatus}</p>

                    <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-hairline pt-2.5 text-[0.72rem] text-ink-faint">
                      <span className="inline-flex items-center gap-1">
                        <PinIcon className="h-3.5 w-3.5" />
                        {complaint.location}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ClockIcon className="h-3.5 w-3.5" />
                        {formatDate(complaint.updated_at)}
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
