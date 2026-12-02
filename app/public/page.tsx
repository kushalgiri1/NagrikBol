import type { Metadata } from "next";
import Link from "next/link";
import { ShieldIcon } from "@/components/Icons";
import { buildPublicStats } from "@/lib/cvrs";
import { listComplaints } from "@/lib/db";
import { CATEGORY_LABELS } from "@/lib/labels";

export const metadata: Metadata = {
  title: "Public Transparency Dashboard · NagrikBol",
};

export const dynamic = "force-dynamic";

export default function PublicDashboardPage() {
  const stats = buildPublicStats(listComplaints());
  const maxCategory = Math.max(1, ...stats.byCategory.map((c) => c.count));
  const maxWard = Math.max(1, ...stats.byWard.map((w) => w.count));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-20 pt-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="pill inline-flex items-center gap-1.5 bg-ink px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-cream">
            <ShieldIcon className="h-3.5 w-3.5" />
            Public Transparency · Privacy-Safe
          </span>
          <h1 className="mt-3 font-serif text-3xl tracking-tight text-ink sm:text-4xl">
            Civic Accountability &amp; CVRS Metrics
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
            {stats.disclaimer}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/research"
            className="pill border border-hairline bg-paper px-4 py-2.5 text-xs font-semibold text-ink transition hover:border-plum"
          >
            Research Evaluation
          </Link>
          <Link
            href="/report"
            className="pill bg-plum px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-plum-deep"
          >
            Report Issue
          </Link>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: "Total complaints", value: stats.total, tone: "text-ink" },
          { label: "Pending / Assigned", value: stats.pending, tone: "text-amber-700" },
          { label: "In progress", value: stats.inProgress, tone: "text-indigo-700" },
          {
            label: "Authority-marked resolved",
            value: stats.authorityMarkedResolved,
            tone: "text-orange-700",
          },
          { label: "Citizen-verified", value: stats.citizenVerified, tone: "text-emerald-700" },
          { label: "Awaiting response", value: stats.awaitingVerification, tone: "text-amber-800" },
          { label: "Disputed", value: stats.disputed, tone: "text-rose-700" },
          { label: "Reopened", value: stats.reopened, tone: "text-rose-800" },
          { label: "Overdue (past SLA)", value: stats.overdue, tone: "text-rose-900" },
          {
            label: "Avg resolution time",
            value: stats.avgResolutionHours !== null ? `${stats.avgResolutionHours}h` : "—",
            tone: "text-ink",
          },
        ].map((item) => (
          <div key={item.label} className="card p-4">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-ink-faint">
              {item.label}
            </p>
            <p className={`mt-2 text-2xl font-semibold tracking-tight ${item.tone}`}>
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* CVRS Score Card */}
      <section className="card mt-6 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-plum">
              Citizen-Verified Resolution Score (CVRS)
            </p>
            <h2 className="mt-1 text-xl font-semibold text-ink">
              {stats.cvrs.sufficientSample && stats.cvrs.score !== null
                ? `${stats.cvrs.score} / 100`
                : `Insufficient sample (n = ${stats.cvrs.sampleSize}, minimum n = 5)`}
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-soft">
              {stats.cvrs.formulaDescription}
            </p>
          </div>
          <span className="pill border border-hairline bg-cream px-3 py-1.5 text-xs font-semibold text-ink">
            Sample size: n = {stats.cvrs.sampleSize} responded · {stats.cvrs.awaitingResponseCount}{" "}
            awaiting response (excluded)
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: "Verified rate", val: `${stats.cvrs.verifiedRate}% (n=${stats.cvrs.sampleSize})` },
            { label: "Dispute rate", val: `${stats.cvrs.disputeRate}% (n=${stats.cvrs.sampleSize})` },
            { label: "Reopen rate", val: `${stats.cvrs.reopenRate}% (n=${stats.cvrs.sampleSize})` },
            {
              label: "Adequate evidence",
              val: `${stats.cvrs.evidenceAdequacyRate}% (n=${stats.cvrs.sampleSize})`,
            },
            {
              label: "Avg time to verify",
              val:
                stats.cvrs.avgVerificationHours !== null
                  ? `${stats.cvrs.avgVerificationHours}h`
                  : "—",
            },
          ].map((m) => (
            <div key={m.label} className="rounded-xl border border-hairline bg-cream/50 p-3">
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                {m.label}
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">{m.val}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Distributions */}
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="card p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-ink">
            Category Distribution (n = {stats.total})
          </h2>
          <div className="mt-4 space-y-3">
            {stats.byCategory.map((row) => (
              <div key={row.category}>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-ink">{CATEGORY_LABELS.en[row.category]}</span>
                  <span className="font-mono text-ink-soft">{row.count}</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-cream-deep">
                  <div
                    className="h-full rounded-full bg-plum"
                    style={{ width: `${Math.round((row.count / maxCategory) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-ink">
            Ward / Locality Distribution (Top {stats.byWard.length})
          </h2>
          <div className="mt-4 space-y-3">
            {stats.byWard.map((row) => (
              <div key={row.ward}>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-ink">{row.ward}</span>
                  <span className="font-mono text-ink-soft">{row.count}</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-cream-deep">
                  <div
                    className="h-full rounded-full bg-ink"
                    style={{ width: `${Math.round((row.count / maxWard) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
