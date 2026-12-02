import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowRightIcon, CategoryIcon, ClockIcon, ListIcon, MicIcon, PinIcon } from "@/components/Icons";
import { StatusBadge } from "@/components/StatusBadge";
import { CITIZEN_COOKIE, verifyCitizenToken } from "@/lib/security";
import { complaintStats, listComplaints } from "@/lib/db";
import { CATEGORY_LABELS, formatDate, LANGUAGE_LABELS } from "@/lib/labels";
import { CATEGORY_SLA } from "@/lib/sla";

export const metadata: Metadata = {
  title: "My complaints · NagrikBol",
};

export const dynamic = "force-dynamic";

export default async function CitizenDashboardPage() {
  const cookieStore = await cookies();
  const citizenId = verifyCitizenToken(cookieStore.get(CITIZEN_COOKIE)?.value);
  const complaints = citizenId ? listComplaints({ citizenId }) : [];
  const stats = complaintStats(complaints);
  const awaitingVerification = complaints.filter(
    (c) => c.status === "awaiting_verification",
  );

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-20 pt-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-plum">
            Citizen dashboard
          </p>
          <h1 className="mt-2 font-serif text-3xl tracking-tight text-ink sm:text-4xl">
            My complaints
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
            Everything you have reported from this device, with the latest status from the
            simulated authority workflow.
          </p>
        </div>
        <Link
          href="/report"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-cream transition hover:bg-[#16264f]"
        >
          <MicIcon className="h-4 w-4" />
          Report an issue
        </Link>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total", value: stats.total, tone: "text-ink" },
          { label: "Pending", value: stats.pending, tone: "text-amber-700" },
          { label: "In progress", value: stats.in_progress, tone: "text-indigo-700" },
          { label: "Citizen verified", value: stats.resolved, tone: "text-emerald-700" },
        ].map((stat) => (
          <div key={stat.label} className="card p-4 sm:p-5">
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-ink-faint">
              {stat.label}
            </p>
            <p className={`mt-2 text-3xl font-semibold tracking-tight ${stat.tone}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {awaitingVerification.length > 0 && (
        <div
          role="status"
          className="mt-6 rounded-2xl border-2 border-orange-300 bg-orange-50 p-4 sm:p-5"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-orange-900">
            Action Required · Citizen Verification
          </p>
          <p className="mt-1 text-sm text-ink">
            Authority marked {awaitingVerification.length} of your complaint(s) as resolved. Please
            confirm whether the issue is actually fixed:
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {awaitingVerification.map((item) => (
              <Link
                key={item.id}
                href={`/dashboard/${item.id}`}
                className="pill inline-flex items-center gap-2 bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-orange-700"
              >
                Verify {item.id} ({CATEGORY_LABELS.en[item.category]})
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8">
        <div className="flex items-center gap-2">
          <ListIcon className="h-4 w-4 text-ink-faint" />
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-ink-faint">
            Submitted complaints
          </h2>
        </div>

        {complaints.length === 0 ? (
          <div className="card mt-3 flex flex-col items-center px-6 py-14 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-plum-soft text-plum">
              <MicIcon className="h-7 w-7" />
            </span>
            <h3 className="mt-5 text-lg font-semibold text-ink">No complaints yet</h3>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
              Your first report takes about two minutes. Speak in Marathi, Hindi or English —
              we will structure it for you.
            </p>
            <Link
              href="/report"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-plum px-5 py-3 text-sm font-semibold text-white transition hover:bg-plum-deep"
            >
              Start reporting
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <p className="mt-5 text-xs text-ink-faint">
              Curious how it looks? The{" "}
              <Link href="/authority" className="font-semibold text-plum hover:underline">
                authority console
              </Link>{" "}
              has sample complaints you can explore.
            </p>
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {complaints.map((complaint) => (
              <li key={complaint.id}>
                <Link
                  href={`/dashboard/${complaint.id}`}
                  className="card group block p-4 transition hover:-translate-y-0.5 hover:border-plum/30 sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-plum-soft text-plum">
                        <CategoryIcon category={complaint.category} className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[0.7rem] font-semibold tracking-wide text-ink-faint">
                            {complaint.id}
                          </span>
                          <StatusBadge status={complaint.status} />
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-sm font-semibold leading-snug text-ink">
                          {CATEGORY_LABELS.en[complaint.category]}
                        </p>
                        <p className="mt-1 line-clamp-2 text-[0.82rem] leading-relaxed text-ink-soft">
                          {complaint.description}
                        </p>
                      </div>
                    </div>
                    <ArrowRightIcon className="h-4 w-4 shrink-0 text-ink-faint transition group-hover:translate-x-0.5 group-hover:text-plum" />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-hairline pt-3 text-[0.72rem] text-ink-faint">
                    <span className="inline-flex items-center gap-1.5">
                      <PinIcon className="h-3.5 w-3.5" />
                      {complaint.location}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ClockIcon className="h-3.5 w-3.5" />
                      {formatDate(complaint.created_at)}
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">
                      SLA: {CATEGORY_SLA[complaint.category].daysLabel[complaint.language]}
                    </span>
                    <span className="ml-auto rounded-full bg-cream px-2 py-0.5 font-medium">
                      {LANGUAGE_LABELS[complaint.language]}
                    </span>
                  </div>

                  {complaint.status === "resolved" && complaint.resolution_note && (
                    <p className="mt-2.5 rounded-xl bg-emerald-50 px-3 py-2 text-[0.75rem] leading-relaxed text-emerald-900">
                      <span className="font-semibold">Resolution: </span>
                      {complaint.resolution_note}
                    </p>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
