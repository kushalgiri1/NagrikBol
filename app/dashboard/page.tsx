import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowRightIcon, MicIcon, ShieldIcon } from "@/components/Icons";
import { CitizenDashboardClient } from "@/components/CitizenDashboardClient";
import { NotificationBell } from "@/components/NotificationBell";
import { listComplaints, upsertSyncedComplaint } from "@/lib/db";
import { runEscalationCheck } from "@/lib/escalation";
import { CATEGORY_LABELS } from "@/lib/labels";
import {
  CITIZEN_SYNC_COOKIE,
  resolveCitizenIdFromCookies,
  verifyCitizenSyncCookie,
} from "@/lib/security";
import type { Complaint } from "@/lib/types";

export const metadata: Metadata = {
  title: "My complaints · NagrikBol",
};

export const dynamic = "force-dynamic";

export default async function CitizenDashboardPage() {
  let citizenId: string | null = null;
  let complaints: Complaint[] = [];
  try {
    runEscalationCheck();
    const cookieStore = await cookies();
    citizenId = resolveCitizenIdFromCookies(cookieStore);
    if (citizenId) {
      const synced = verifyCitizenSyncCookie(cookieStore.get(CITIZEN_SYNC_COOKIE)?.value);
      for (const item of synced) {
        upsertSyncedComplaint(item, citizenId);
      }
      complaints = listComplaints({ citizenId });
    }
  } catch {
    complaints = [];
  }

  const isDemoCitizen = citizenId === "demo-citizen";
  const awaitingVerification = complaints.filter(
    (c) => c.status === "awaiting_verification",
  );

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-navy">
            My complaints
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-ink-soft">
            See your reported problems, listen to updates, and check if work is finished.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {citizenId && <NotificationBell scope="citizen" baseHref="/dashboard" />}
          <Link href="/report" className="btn-primary min-h-[44px] px-5 py-2.5 text-sm">
            <MicIcon className="h-4 w-4" />
            <span>Report a problem</span>
          </Link>
        </div>
      </div>

      {isDemoCitizen && (
        <div
          role="status"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          <span className="flex items-center gap-2 font-medium">
            <ShieldIcon className="h-4 w-4 shrink-0 text-amber-800" />
            Demo Mode: Showing sample complaints for demonstration only.
          </span>
          <Link href="/demo" className="text-xs font-semibold text-amber-900 underline">
            Exit Demo Mode
          </Link>
        </div>
      )}

      {awaitingVerification.length > 0 && (
        <div
          role="status"
          className="mt-5 rounded-xl border border-[#F3CFA6] bg-[#FEF3E6] p-4 sm:p-5"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9C4E12]">
            Please check completed work
          </p>
          <p className="mt-1 text-sm text-navy">
            The team says the work is finished for {awaitingVerification.length} of your
            complaint(s). Please check and confirm:
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {awaitingVerification.map((item) => (
              <Link
                key={item.id}
                href={`/dashboard/${item.id}`}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#9C4E12] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#7D3D0D]"
              >
                Check {CATEGORY_LABELS.en[item.category]} ({item.id})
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
