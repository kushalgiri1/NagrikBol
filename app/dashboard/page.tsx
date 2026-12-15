import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowRightIcon, MicIcon } from "@/components/Icons";
import { CitizenDashboardClient } from "@/components/CitizenDashboardClient";
import { NotificationBell } from "@/components/NotificationBell";
import { resolveCitizenIdFromCookies } from "@/lib/security";
import { complaintStats, listComplaints } from "@/lib/db";
import { CATEGORY_LABELS } from "@/lib/labels";

export const metadata: Metadata = {
  title: "My complaints · NagrikBol",
};

export const dynamic = "force-dynamic";

export default async function CitizenDashboardPage() {
  const cookieStore = await cookies();
  const citizenId = resolveCitizenIdFromCookies(cookieStore);
  const complaints = citizenId ? listComplaints({ citizenId }) : [];
  const stats = complaintStats(complaints);
  const awaitingVerification = complaints.filter(
    (c) => c.status === "awaiting_verification",
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-20 pt-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal">
            Citizen Portal
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-navy">
            My complaints
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-ink-soft">
            Track status, verify completed work, or send unresolved complaints to a higher officer.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <NotificationBell scope="citizen" baseHref="/dashboard" />
          <Link href="/report" className="btn-primary px-5 py-2.5 text-sm">
            <MicIcon className="h-4 w-4" />
            <span>Report an issue</span>
          </Link>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total submitted", value: stats.total, tone: "text-navy" },
          { label: "Pending / Assigned", value: stats.pending, tone: "text-[#8A5A10]" },
          { label: "In progress", value: stats.in_progress, tone: "text-teal" },
          { label: "Verified fixed", value: stats.resolved, tone: "text-[#1F635F]" },
        ].map((stat) => (
          <div key={stat.label} className="card p-4">
            <p className="text-xs font-medium text-ink-soft">{stat.label}</p>
            <p className={`mt-1.5 font-display text-2xl font-bold tracking-tight ${stat.tone}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {awaitingVerification.length > 0 && (
        <div
          role="status"
          className="mt-5 rounded-xl border border-[#F3CFA6] bg-[#FEF3E6] p-4 sm:p-5"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9C4E12]">
            Action Required · Citizen Verification
          </p>
          <p className="mt-1 text-sm text-navy">
            Authority marked {awaitingVerification.length} of your complaint(s) as resolved. Please
            confirm whether the issue is actually fixed:
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {awaitingVerification.map((item) => (
              <Link
                key={item.id}
                href={`/dashboard/${item.id}`}
                className="inline-flex items-center gap-2 rounded-lg bg-[#9C4E12] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#7D3D0D]"
              >
                Verify {item.id} ({CATEGORY_LABELS.en[item.category]})
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            ))}
          </div>
        </div>
      )}

      <CitizenDashboardClient complaints={complaints} />
    </div>
  );
}
