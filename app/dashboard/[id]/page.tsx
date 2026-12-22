import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  ArrowLeftIcon,
  BuildingIcon,
  CameraIcon,
  CategoryIcon,
  ClockIcon,
  PinIcon,
} from "@/components/Icons";
import { StatusBadge } from "@/components/StatusBadge";
import { CitizenEscalationPanel } from "@/components/CitizenEscalationPanel";
import { CitizenVerificationPanel } from "@/components/CitizenVerificationPanel";
import { ReadAloudButton } from "@/components/ReadAloudButton";
import { SocialSharePanel } from "@/components/SocialSharePanel";
import { isCitizen } from "@/lib/citizen";
import { getComplaint, listAssignments, listEscalationsFull, upsertSyncedComplaint } from "@/lib/db";
import { runEscalationCheck } from "@/lib/escalation";
import { CITIZEN_STATUS_SIMPLE } from "@/lib/i18n";
import { CATEGORY_LABELS, formatDateTime, LANGUAGE_LABELS } from "@/lib/labels";
import {
  CITIZEN_SYNC_COOKIE,
  resolveCitizenIdFromCookies,
  verifyCitizenSyncCookie,
} from "@/lib/security";

export const metadata: Metadata = {
  title: "Complaint detail · NagrikBol",
};

export const dynamic = "force-dynamic";

function getWhatHappensNext(status: string, isOverdue: boolean): string {
  switch (status) {
    case "awaiting_verification":
      return "The team says the work is finished. Please check the spot and tap 'Problem Solved' or 'The work is not done'.";
    case "resolved":
      return "You confirmed the problem is fixed. Nothing else is needed from you.";
    case "disputed":
    case "under_review":
      return "Your complaint has been sent to a higher officer to check both sides and take action.";
    case "in_progress":
      return isOverdue
        ? "Work is taking longer than expected. You can send this to a higher officer below."
        : "The team is working on your complaint. Wait for their update or completion photo.";
    case "assigned":
      return "A team has received your complaint and will start work soon.";
    default:
      return isOverdue
        ? "Nobody has started work within the expected time. You can send this to a higher officer below."
        : "Your complaint is waiting for a local officer to assign a team.";
  }
}

export default async function CitizenComplaintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  runEscalationCheck();
  const { id } = await params;
  const cookieStore = await cookies();
  const citizenId = resolveCitizenIdFromCookies(cookieStore);
  if (citizenId) {
    const synced = verifyCitizenSyncCookie(cookieStore.get(CITIZEN_SYNC_COOKIE)?.value);
    for (const item of synced) {
      upsertSyncedComplaint(item, citizenId);
    }
  }
  const complaint = getComplaint(id);

  if (!complaint || !citizenId || !isCitizen(complaint.citizen_id, citizenId)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="card p-8">
          <h1 className="font-display text-2xl font-bold text-navy">
            Complaint not found in your account
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            We could not find complaint <span className="font-mono font-semibold">{id}</span> for
            your current browser session. Make sure you are using the same browser or account where
            you reported it.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/dashboard" className="btn-secondary px-5 py-2.5 text-sm">
              <ArrowLeftIcon className="h-4 w-4" />
              <span>Back to My Complaints</span>
            </Link>
            <Link href="/report" className="btn-primary px-5 py-2.5 text-sm">
              <span>Report a problem</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const escalations = listEscalationsFull(id);
  const assignments = listAssignments(id);

  const problemName = CATEGORY_LABELS[complaint.language]?.[complaint.category] || CATEGORY_LABELS.en[complaint.category];
  const plainStatusMsg =
    CITIZEN_STATUS_SIMPLE[complaint.language]?.[complaint.status] ||
    CITIZEN_STATUS_SIMPLE.en[complaint.status];

  const isOverdue = Boolean(
    complaint.deadline_at &&
      Date.now() > new Date(complaint.deadline_at).getTime() &&
      complaint.status !== "resolved",
  );

  const responsibleTeam =
    [complaint.assigned_team, complaint.department_name, complaint.assigned_org]
      .filter(Boolean)
      .join(" · ") || null;

  const whoIsHandlingText = responsibleTeam
    ? `Handled by ${responsibleTeam}${
        complaint.assigned_officer_name ? ` (Officer: ${complaint.assigned_officer_name})` : ""
      }.`
    : "Not assigned to a team yet. A local officer will assign the right team.";

  const latestUpdateText =
    complaint.resolution_note ||
    complaint.progress_notes ||
    plainStatusMsg;

  const nextStepText = getWhatHappensNext(complaint.status, isOverdue);

  const timelineSteps = [
    {
      label: "Problem reported",
      done: true,
      sub: `Sent on ${formatDateTime(complaint.created_at)}`,
    },
    {
      label: "Officer checked it",
      done: Boolean(complaint.acknowledged_at) || complaint.status !== "pending",
      sub: complaint.acknowledged_at
        ? `Checked on ${formatDateTime(complaint.acknowledged_at)}`
        : "Waiting for an officer to check",
    },
    {
      label: "Team assigned",
      done:
        Boolean(responsibleTeam) ||
        ["assigned", "in_progress", "awaiting_verification", "resolved", "disputed", "under_review"].includes(
          complaint.status,
        ),
      sub: responsibleTeam || "Not assigned to a team yet",
    },
    {
      label: "Work started",
      done: ["in_progress", "awaiting_verification", "resolved", "disputed", "under_review"].includes(
        complaint.status,
      ),
      sub: complaint.progress_notes || "Waiting for field work to start",
    },
    {
      label: "Team says work is finished",
      done: ["awaiting_verification", "resolved", "disputed"].includes(complaint.status),
      sub:
        complaint.authority_photos.length > 0
          ? `${complaint.authority_photos.length} completion photo(s) added`
          : "Waiting for completion update",
    },
    {
      label: complaint.status === "disputed" ? "Sent to higher officer" : "You check the work",
      done: complaint.status === "resolved" || complaint.status === "disputed",
      sub:
        complaint.status === "resolved" && complaint.citizen_verified_at
          ? `You confirmed it was fixed on ${formatDateTime(complaint.citizen_verified_at)}`
          : complaint.status === "disputed"
            ? "You reported the work is not done · sent to a higher officer"
            : "Waiting for your confirmation after work finishes",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-20 pt-8 sm:px-6">
      <Link
        href="/dashboard"
        className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-teal hover:underline"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Back to my complaints
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold tracking-wide text-ink-faint">
              {complaint.id}
            </span>
            <StatusBadge status={complaint.status} />
            {(complaint.escalation_level ?? 0) > 0 && (
              <span className="pill bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                Sent to a higher officer
              </span>
            )}
          </div>
          <h1 className="mt-2 flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-soft text-teal">
              <CategoryIcon category={complaint.category} className="h-5 w-5" />
            </span>
            <span>{problemName}</span>
          </h1>
          <p className="mt-1 text-xs text-ink-faint">
            Reported {formatDateTime(complaint.created_at)} · {LANGUAGE_LABELS[complaint.language]}
          </p>
        </div>
      </div>

      {/* 5 Key Citizen Questions First */}
      <div className="mt-6 grid gap-4">
        {/* 1. What problem was reported & 2. Where */}
        <section className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
              1. What problem was reported &amp; where
            </h2>
            <ReadAloudButton
              text={`${problemName}. ${complaint.description}. Location: ${complaint.location}.`}
              lang={complaint.language}
              label="Listen to complaint"
            />
          </div>
          <p className="mt-3 text-base leading-relaxed text-navy">{complaint.description}</p>
          <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-teal">
            <PinIcon className="h-4 w-4 shrink-0" />
            <span>{complaint.location}</span>
          </p>
        </section>

        {/* 3. Who is handling it */}
        <section className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
              2. Who is handling it
            </h2>
            <ReadAloudButton
              text={whoIsHandlingText}
              lang={complaint.language}
              label="Listen to who is responsible"
            />
          </div>
          <p className="mt-2.5 flex items-center gap-2 text-sm font-semibold text-navy">
            <BuildingIcon className="h-4 w-4 shrink-0 text-teal" />
            <span>{whoIsHandlingText}</span>
          </p>
          {assignments.length > 0 && complaint.expected_completion_at && complaint.status !== "resolved" && (
            <p className="mt-1.5 flex items-center gap-2 text-xs text-ink-soft">
              <ClockIcon className="h-3.5 w-3.5 shrink-0" />
              <span>Expected by: {formatDateTime(complaint.expected_completion_at)}</span>
            </p>
          )}
        </section>

        {/* 4. What is happening now */}
        <section className="card border-teal/30 bg-teal-soft/40 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-teal">
              3. What is happening now
            </h2>
            <ReadAloudButton
              text={`${plainStatusMsg}. ${latestUpdateText}`}
              lang={complaint.language}
              label="Listen to latest update"
            />
          </div>
          <p className="mt-2.5 text-base font-bold text-navy">{plainStatusMsg}</p>
          {latestUpdateText !== plainStatusMsg && (
            <p className="mt-2 rounded-lg bg-paper px-3.5 py-2.5 text-sm text-ink">
              {latestUpdateText}
            </p>
          )}
        </section>

        {/* 5. What should you do next */}
        <section className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
              4. What should you do next
            </h2>
            <ReadAloudButton
              text={nextStepText}
              lang={complaint.language}
              label="Listen to what happens next"
            />
          </div>
          <p className="mt-2.5 text-sm font-medium leading-relaxed text-navy">{nextStepText}</p>
        </section>
      </div>

      {/* Action Panels (Verification / Escalation) */}
      <div className="mt-5 space-y-4">
        <CitizenVerificationPanel
          complaintId={complaint.id}
          status={complaint.status}
          verificationStatus={complaint.citizen_verification_status}
          authorityPhotos={complaint.authority_photos}
          resolutionNote={complaint.resolution_note}
        />

        <CitizenEscalationPanel
          complaintId={complaint.id}
          status={complaint.status}
          escalationLevel={complaint.escalation_level ?? 0}
          currentAuthority={complaint.current_authority_level ?? null}
          previousAuthority={complaint.previous_authority ?? null}
          escalationReason={complaint.escalation_reason ?? null}
          escalatedAt={complaint.escalated_at}
          deadlineAt={complaint.deadline_at}
          nextActionRequired={complaint.next_action_required ?? null}
          escalations={escalations}
        />
      </div>

      {/* Simple Timeline */}
      <section className="card mt-6 p-5 sm:p-6">
        <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
          Complaint History
        </h2>
        <ol className="mt-4 space-y-3.5">
          {timelineSteps.map((step, index) => (
            <li key={step.label} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[0.65rem] font-bold ${
                    step.done ? "bg-teal text-white" : "bg-cream-deep text-ink-faint"
                  }`}
                >
                  {index + 1}
                </span>
                {index < timelineSteps.length - 1 && (
                  <span
                    className={`mt-1 h-7 w-[2px] ${step.done ? "bg-teal/40" : "bg-hairline"}`}
                    aria-hidden="true"
                  />
                )}
              </div>
              <div>
                <p className={`text-sm font-semibold ${step.done ? "text-navy" : "text-ink-faint"}`}>
                  {step.label}
                </p>
                <p className="text-xs text-ink-soft">{step.sub}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Photos */}
      {complaint.photos.length > 0 && (
        <section className="card mt-5 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
            <CameraIcon className="h-4 w-4" /> Your Photographs
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {complaint.photos.map((photo, index) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={index}
                src={photo}
                alt={`Complaint photograph ${index + 1}`}
                className="aspect-square w-full rounded-xl border border-hairline object-cover"
              />
            ))}
          </div>
        </section>
      )}

      {/* Secondary share option */}
      <div className="mt-6">
        <SocialSharePanel
          complaintId={complaint.id}
          category={complaint.category}
          ward={complaint.ward}
          location={complaint.location}
          status={complaint.status}
          updatedAt={complaint.updated_at}
          description={complaint.description}
          isOverdue={isOverdue}
        />
      </div>
    </div>
  );
}
