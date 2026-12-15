import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  ArrowLeftIcon,
  CameraIcon,
  CategoryIcon,
  ClockIcon,
  PinIcon,
  ShieldIcon,
  SparkIcon,
} from "@/components/Icons";
import { StatusBadge, UrgencyBadge } from "@/components/StatusBadge";
import { CitizenEscalationPanel } from "@/components/CitizenEscalationPanel";
import { CitizenVerificationPanel } from "@/components/CitizenVerificationPanel";
import { AccountabilityPanel } from "@/components/AccountabilityPanel";
import { ReadAloudButton } from "@/components/ReadAloudButton";
import { SocialSharePanel } from "@/components/SocialSharePanel";
import { analyzeAccountability } from "@/lib/accountability";
import { isCitizen } from "@/lib/citizen";
import { resolveCitizenIdFromCookies } from "@/lib/security";
import { getComplaint, listAssignments, listEscalationsFull } from "@/lib/db";
import {
  CATEGORY_LABELS,
  PLAIN_STATUS_HELP,
  PRIORITY_STYLES,
  formatDateTime,
  LANGUAGE_LABELS,
  STATUS_LABELS,
} from "@/lib/labels";
import { CATEGORY_SLA } from "@/lib/sla";
import type { Status } from "@/lib/types";

export const metadata: Metadata = {
  title: "Complaint detail · NagrikBol",
};

export const dynamic = "force-dynamic";

const TIMELINE: Status[] = [
  "pending",
  "assigned",
  "in_progress",
  "awaiting_verification",
  "resolved",
];

export default async function CitizenComplaintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cookieStore = await cookies();
  const citizenId = resolveCitizenIdFromCookies(cookieStore);
  const complaint = getComplaint(id);

  if (!complaint || !citizenId || !isCitizen(complaint.citizen_id, citizenId)) notFound();

  const escalations = listEscalationsFull(id);
  const assignments = listAssignments(id);
  const plainStatusMsg =
    PLAIN_STATUS_HELP[complaint.language]?.[complaint.status] ||
    PLAIN_STATUS_HELP.en[complaint.status];
  const currentIndex = TIMELINE.indexOf(complaint.status);
  const accountability = analyzeAccountability(complaint);
  const isOverdue = Boolean(
    complaint.deadline_at &&
      Date.now() > new Date(complaint.deadline_at).getTime() &&
      complaint.status !== "resolved",
  );

  const sevenSteps = [
    {
      label: "Submitted",
      done: true,
      sub: `Received ${formatDateTime(complaint.created_at)}`,
    },
    {
      label: "Reviewed",
      done: Boolean(complaint.acknowledged_at) || complaint.status !== "pending",
      sub: complaint.acknowledged_at
        ? `Reviewed ${formatDateTime(complaint.acknowledged_at)}`
        : "Waiting for officer review",
    },
    {
      label: "Assigned",
      done:
        Boolean(complaint.assigned_org) ||
        complaint.status === "assigned" ||
        complaint.status === "in_progress" ||
        complaint.status === "awaiting_verification" ||
        complaint.status === "resolved",
      sub:
        complaint.assigned_team ||
        complaint.department_name ||
        complaint.assigned_org ||
        "Pending team assignment",
    },
    {
      label: "In Progress",
      done:
        complaint.status === "in_progress" ||
        complaint.status === "awaiting_verification" ||
        complaint.status === "resolved",
      sub: complaint.progress_notes || "Field work underway",
    },
    {
      label: "Evidence Submitted",
      done:
        complaint.authority_photos.length > 0 ||
        complaint.status === "awaiting_verification" ||
        complaint.status === "resolved",
      sub:
        complaint.authority_photos.length > 0
          ? `${complaint.authority_photos.length} completion photo(s) uploaded`
          : "Awaiting completion photos",
    },
    {
      label: "Awaiting Citizen Verification",
      done:
        complaint.status === "awaiting_verification" ||
        complaint.status === "resolved" ||
        complaint.status === "disputed",
      sub: "Citizen checks whether work is complete",
    },
    {
      label: complaint.status === "disputed" ? "Disputed" : "Verified / Disputed",
      done: complaint.status === "resolved" || complaint.status === "disputed",
      sub:
        complaint.status === "resolved"
          ? "Confirmed solved by citizen"
          : complaint.status === "disputed"
            ? "Marked not solved · sent for review"
            : "Pending your final confirmation",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-20 pt-8 sm:px-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft transition hover:text-ink"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Back to my complaints
      </Link>

      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold tracking-wide text-ink-faint">
              {complaint.id}
            </span>
            <StatusBadge status={complaint.status} />
            <UrgencyBadge urgency={complaint.urgency} />
            <span
              className={`pill inline-flex items-center px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                PRIORITY_STYLES[complaint.priority_level ?? "Normal"] || PRIORITY_STYLES.Normal
              }`}
            >
              {complaint.priority_level ?? "Normal"} Priority
            </span>
            {(complaint.unique_citizen_count ?? 1) > 1 && (
              <span className="pill bg-plum-soft px-2.5 py-0.5 text-xs font-semibold text-plum">
                {complaint.unique_citizen_count} unique citizens
              </span>
            )}
            {isOverdue && (
              <span className="pill bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                Overdue
              </span>
            )}
            {(complaint.escalation_level ?? 0) > 0 && (
              <span className="pill bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                Escalated L{complaint.escalation_level}
              </span>
            )}
          </div>
          <h1 className="mt-2 font-serif text-3xl tracking-tight text-ink">
            {CATEGORY_LABELS.en[complaint.category]}
          </h1>
          <p className="mt-1 text-xs text-ink-faint">
            Submitted {formatDateTime(complaint.created_at)} · {LANGUAGE_LABELS[complaint.language]} ·{" "}
            Last updated {formatDateTime(complaint.updated_at)}
          </p>
        </div>
        <Link
          href="/report"
          className="rounded-full border border-hairline bg-paper px-4 py-2.5 text-xs font-semibold text-ink transition hover:border-ink/25"
        >
          Report another issue
        </Link>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-plum/25 bg-plum-soft/40 px-4 py-3">
        <p className="text-sm font-medium text-ink">{plainStatusMsg}</p>
        <ReadAloudButton text={plainStatusMsg} lang={complaint.language} label="Listen to status" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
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

          {(complaint.status === "disputed" || complaint.status === "under_review") && (
            <AccountabilityPanel
              complaintId={complaint.id}
              report={accountability}
              actorName="Citizen"
              allowPublish={false}
            />
          )}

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

          <section className="card p-5 sm:p-6">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Your complaint
            </h2>
            <p className="mt-3 text-[0.98rem] leading-relaxed text-ink">{complaint.description}</p>

            <dl className="mt-5 grid gap-3 border-t border-hairline pt-4 sm:grid-cols-2">
              <div>
                <dt className="flex items-center gap-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                  <PinIcon className="h-3.5 w-3.5" /> Location
                </dt>
                <dd className="mt-1 text-sm font-medium text-ink">{complaint.location}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                  <ClockIcon className="h-3.5 w-3.5" /> Ongoing for
                </dt>
                <dd className="mt-1 text-sm font-medium text-ink">{complaint.duration}</dd>
              </div>
              <div>
                <dt className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                  Category
                </dt>
                <dd className="mt-1 flex items-center gap-1.5 text-sm font-medium text-ink">
                  <CategoryIcon category={complaint.category} className="h-4 w-4 text-plum" />
                  {CATEGORY_LABELS.en[complaint.category]}
                </dd>
              </div>
              <div>
                <dt className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                  Status
                </dt>
                <dd className="mt-1 text-sm font-medium text-ink">
                  {STATUS_LABELS[complaint.status]}
                </dd>
              </div>
            </dl>

            <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-emerald-900">
                  Target SLA · {CATEGORY_SLA[complaint.category].department[complaint.language]}
                </p>
                <span className="pill bg-emerald-600 px-2.5 py-0.5 text-[0.7rem] font-bold text-white">
                  {CATEGORY_SLA[complaint.category].daysLabel[complaint.language]}
                </span>
              </div>
              <ol className="mt-2.5 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-emerald-950">
                {CATEGORY_SLA[complaint.category].howItIsFixed[complaint.language].map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
              <CameraIcon className="h-4 w-4" /> Photographs
            </h2>
            {complaint.photos.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-hairline bg-cream/50 px-4 py-8 text-center text-xs text-ink-faint">
                No photographs were attached to this complaint.
              </p>
            ) : (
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
            )}
          </section>
        </div>

        <div className="space-y-4">
          <section className="card p-5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Complaint Progress Timeline
            </h2>
            <ol className="mt-4 space-y-3.5">
              {sevenSteps.map((step, index) => (
                <li key={step.label} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-[0.62rem] font-bold ${
                        step.done ? "bg-ink text-cream" : "bg-cream-deep text-ink-faint"
                      }`}
                    >
                      {index + 1}
                    </span>
                    {index < sevenSteps.length - 1 && (
                      <span
                        className={`mt-1 h-7 w-[2px] ${
                          step.done ? "bg-ink/50" : "bg-hairline"
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div>
                    <p className={`text-sm font-semibold ${step.done ? "text-ink" : "text-ink-faint"}`}>
                      {step.label}
                    </p>
                    <p className="text-[0.72rem] text-ink-faint">{step.sub}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {assignments.length > 0 && (
            <section className="card p-5">
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
                Assigned Team &amp; Department
              </h2>
              <p className="mt-2 text-sm font-semibold text-ink">
                {complaint.department_name || complaint.assigned_org || "Municipal Department"}
              </p>
              {complaint.assigned_team && (
                <p className="mt-0.5 text-xs text-ink-soft">
                  Team / Officer: {complaint.assigned_team}
                </p>
              )}
              {complaint.expected_completion_at && (
                <p className="mt-0.5 text-xs text-ink-soft">
                  Expected completion: {formatDateTime(complaint.expected_completion_at)}
                </p>
              )}
            </section>
          )}

          <section className="card p-5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Resolution note
            </h2>
            {complaint.resolution_note ? (
              <p className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-3 text-sm leading-relaxed text-emerald-900">
                {complaint.resolution_note}
              </p>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                No note yet. Demo authority staff can add one when the status changes.
              </p>
            )}
          </section>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-amber-900">
              <ShieldIcon className="h-4 w-4" />
              Simulated workflow
            </p>
            <p className="mt-1.5 text-[0.72rem] leading-relaxed text-amber-900/80">
              Status updates come from the demo authority console. This prototype is not connected
              to any municipal corporation and does not file an official grievance.
            </p>
          </div>

          <p className="flex items-center gap-1.5 px-1 text-[0.68rem] text-ink-faint">
            <SparkIcon className="h-3.5 w-3.5" />
            Trusted reference: {complaint.id}
          </p>
        </div>
      </div>
    </div>
  );
}
