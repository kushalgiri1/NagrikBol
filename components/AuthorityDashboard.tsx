"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRightIcon,
  BuildingIcon,
  CategoryIcon,
  CheckIcon,
  ClockIcon,
  FilterIcon,
  PinIcon,
  RefreshIcon,
  SearchIcon,
} from "@/components/Icons";
import { StatusBadge } from "@/components/StatusBadge";
import { useDemoRole } from "@/components/RoleProvider";
import { CATEGORY_LABELS, STATUS_LABELS, formatDate } from "@/lib/labels";
import { STATUSES, type Category, type Complaint, type Status } from "@/lib/types";

type Stats = {
  total: number;
  pending: number;
  in_progress: number;
  marked_resolved: number;
  disputed: number;
  awaiting_verification: number;
  resolved: number;
};

type FilterStatus = "all" | Status;
type FilterCategory = "all" | Category;

const statusChips: Array<{ value: FilterStatus; label: string }> = [
  { value: "all", label: "All" },
  { value: "pending", label: "Submitted" },
  { value: "assigned", label: "Assigned" },
  { value: "in_progress", label: "In progress" },
  { value: "awaiting_verification", label: "Awaiting verification" },
  { value: "disputed", label: "Disputed" },
  { value: "under_review", label: "Under review" },
  { value: "resolved", label: "Citizen verified" },
];

export function AuthorityDashboard() {
  const { role } = useDemoRole();
  const [status, setStatus] = useState<FilterStatus>("all");
  const [category, setCategory] = useState<FilterCategory>("all");
  const [query, setQuery] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: "initial" | "refresh" | "quiet" = "quiet") => {
      if (mode === "initial") setLoading(true);
      if (mode === "refresh") setRefreshing(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (status !== "all") params.set("status", status);
        if (category !== "all") params.set("category", category);
        if (query.trim()) params.set("q", query.trim());
        const response = await fetch(`/api/authority/complaints?${params.toString()}`, {
          cache: "no-store",
        });
        if (response.status === 401 || response.status === 403) {
          setComplaints([]);
          setStats(null);
          setError(
            "Authority access required: select Municipal Authority, NGO, Officer, Supervisor, or Admin in the Role Switcher above.",
          );
          return;
        }
        if (!response.ok) throw new Error("Could not load complaints");
        const data = (await response.json()) as { complaints: Complaint[]; stats: Stats };
        setComplaints(data.complaints);
        setStats(data.stats);
      } catch {
        setError("Could not load complaints. Please try again.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [status, category, query, role],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void load("quiet");
    }, query ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, query]);

  const statCards: Array<{
    key: FilterStatus;
    label: string;
    value: number;
    accent: string;
    ring: string;
  }> = [
    {
      key: "all",
      label: "Total complaints",
      value: stats?.total ?? 0,
      accent: "text-ink",
      ring: "hover:border-ink/30",
    },
    {
      key: "pending",
      label: "Pending",
      value: stats?.pending ?? 0,
      accent: "text-amber-700",
      ring: "hover:border-amber-300",
    },
    {
      key: "in_progress",
      label: "In progress",
      value: stats?.in_progress ?? 0,
      accent: "text-indigo-700",
      ring: "hover:border-indigo-300",
    },
    {
      key: "awaiting_verification",
      label: "Marked resolved",
      value: stats?.marked_resolved ?? 0,
      accent: "text-emerald-700",
      ring: "hover:border-emerald-300",
    },
    {
      key: "disputed",
      label: "Citizen-disputed",
      value: stats?.disputed ?? 0,
      accent: "text-rose-700",
      ring: "hover:border-rose-300",
    },
  ];

  return (
    <div>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {statCards.map((card) => {
          const active = status === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setStatus(card.key)}
              aria-pressed={active}
              className={`card p-4 text-left transition sm:p-5 ${card.ring} ${
                active ? "border-ink/40 ring-2 ring-ink/10" : ""
              }`}
            >
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                {card.label}
              </p>
              <p className={`mt-2 text-3xl font-semibold tracking-tight ${card.accent}`}>
                {card.value}
              </p>
            </button>
          );
        })}
      </div>

      <div className="card mt-5 p-4 sm:p-5">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-sm">
              <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by ID, location or description"
                aria-label="Search complaints"
                className="w-full rounded-full border border-hairline bg-cream/60 py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-ink-faint/80 focus:border-plum/50 focus:bg-paper focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-xs font-medium text-ink-soft">
                <FilterIcon className="h-4 w-4 text-ink-faint" />
                <span className="sr-only">Filter by category</span>
                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value as FilterCategory)}
                  className="rounded-full border border-hairline bg-paper px-3 py-2 text-xs font-semibold text-ink-soft focus:border-plum focus:outline-none"
                >
                  <option value="all">All categories</option>
                  {(Object.keys(CATEGORY_LABELS.en) as Category[]).map((key) => (
                    <option key={key} value={key}>
                      {CATEGORY_LABELS.en[key]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-ink-soft">
                <span className="sr-only">Filter by status</span>
                <select
                  value={status}
                  onChange={(event) => setStatus(event.target.value as FilterStatus)}
                  className="rounded-full border border-hairline bg-paper px-3 py-2 text-xs font-semibold text-ink-soft focus:border-plum focus:outline-none"
                >
                  <option value="all">All statuses</option>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={() => void load("refresh")}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-paper px-3 py-2 text-xs font-semibold text-ink-soft transition hover:text-ink disabled:opacity-50"
              >
                <RefreshIcon className={`h-3.5 w-3.5 ${refreshing ? "spin" : ""}`} />
                Refresh
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {statusChips.map((chip) => (
              <button
                key={chip.value}
                type="button"
                onClick={() => setStatus(chip.value)}
                className={`pill px-3 py-1.5 text-xs font-semibold transition ${
                  status === chip.value
                    ? "bg-ink text-cream"
                    : "bg-cream text-ink-soft hover:bg-cream-deep"
                }`}
              >
                {chip.label}
              </button>
            ))}
            {(status !== "all" || category !== "all" || query) && (
              <button
                type="button"
                onClick={() => {
                  setStatus("all");
                  setCategory("all");
                  setQuery("");
                }}
                className="pill px-3 py-1.5 text-xs font-semibold text-plum hover:bg-plum-soft"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}

      <div className="mt-5 overflow-hidden rounded-2xl border border-hairline bg-paper">
        <div className="hidden grid-cols-[1.4fr_0.9fr_0.7fr_0.65fr_0.95fr_0.75fr_auto] gap-3 border-b border-hairline bg-cream/60 px-5 py-3 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-ink-faint md:grid">
          <span>Complaint</span>
          <span>Location</span>
          <span>Category</span>
          <span>Date</span>
          <span>Assigned Org</span>
          <span>Status</span>
          <span className="w-4" />
        </div>

        {loading ? (
          <div className="divide-y divide-hairline">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex items-center gap-4 px-5 py-4">
                <div className="h-10 w-10 animate-pulse rounded-xl bg-cream-deep" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-2/5 animate-pulse rounded bg-cream-deep" />
                  <div className="h-2.5 w-3/5 animate-pulse rounded bg-cream-deep/70" />
                </div>
              </div>
            ))}
          </div>
        ) : complaints.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cream text-ink-faint">
              <SearchIcon className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-sm font-semibold text-ink">No complaints match these filters</h3>
            <p className="mt-1 text-xs text-ink-faint">
              Try a different status, category or search term.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-hairline">
            {complaints.map((complaint) => (
              <li key={complaint.id}>
                <Link
                  href={`/authority/${complaint.id}`}
                  className="group block px-4 py-4 transition hover:bg-cream/50 sm:px-5 md:grid md:grid-cols-[1.4fr_0.9fr_0.7fr_0.65fr_0.95fr_0.75fr_auto] md:items-center md:gap-3"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-plum-soft text-plum">
                      <CategoryIcon category={complaint.category} className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[0.68rem] font-semibold tracking-wide text-ink-faint">
                          {complaint.id}
                        </span>
                        <span className="md:hidden">
                          <StatusBadge status={complaint.status} />
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-sm font-medium text-ink">
                        {complaint.description}
                      </p>
                      <p className="mt-0.5 text-[0.68rem] text-ink-faint md:hidden">
                        {CATEGORY_LABELS.en[complaint.category]} · {formatDate(complaint.created_at)}
                      </p>
                    </div>
                  </div>

                  <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-soft md:mt-0">
                    <PinIcon className="h-3.5 w-3.5 shrink-0 text-ink-faint" />
                    <span className="line-clamp-1">{complaint.location}</span>
                  </p>

                  <p className="hidden text-xs text-ink-soft md:block">
                    {CATEGORY_LABELS.en[complaint.category]}
                  </p>

                  <p className="hidden items-center gap-1.5 text-xs text-ink-soft md:flex">
                    <ClockIcon className="h-3.5 w-3.5 text-ink-faint" />
                    {formatDate(complaint.created_at)}
                  </p>

                  <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-soft md:mt-0">
                    <BuildingIcon className="h-3.5 w-3.5 shrink-0 text-ink-faint" />
                    <span className="line-clamp-1">
                      {complaint.assigned_org || "Unassigned"}
                    </span>
                  </p>

                  <span className="hidden md:block">
                    <StatusBadge status={complaint.status} />
                  </span>

                  <ArrowRightIcon className="hidden h-4 w-4 text-ink-faint transition group-hover:translate-x-0.5 group-hover:text-plum md:block" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[0.7rem] text-ink-faint">
        <span className="inline-flex items-center gap-1.5">
          <CheckIcon className="h-3.5 w-3.5 text-emerald-600" />
          Showing {complaints.length} of {stats?.total ?? 0} complaints · updates trigger citizen
          verification immediately
        </span>
        <span>Demo database · local prototype</span>
      </p>
    </div>
  );
}
