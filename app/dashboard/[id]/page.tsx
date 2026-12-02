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
import { CitizenVerificationPanel } from "@/components/CitizenVerificationPanel";
import { AccountabilityPanel } from "@/components/AccountabilityPanel";
import { SocialSharePanel } from "@/components/SocialSharePanel";
import { analyzeAccountability } from "@/lib/accountability";
import { isCitizen } from "@/lib/citizen";
import { CITIZEN_COOKIE, verifyCitizenToken } from "@/lib/security";
import { getComplaint } from "@/lib/db";
import {
  CATEGORY_LABELS,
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
  const citizenId = verifyCitizenToken(cookieStore.get(CITIZEN_COOKIE)?.value);
  const complaint = getComplaint(id);

  if (!complaint || !citizenId || !isCitizen(complaint.citizen_id, citizenId)) notFound();

  const currentIndex = TIMELINE.indexOf(complaint.status);
  const accountability = analyzeAccountability(complaint);
  const isOverdue = Boolean(
    complaint.deadline_at &&
      Date.now() > new Date(complaint.deadline_at).getTime() &&
      complaint.status !== "resolved",
  );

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

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <CitizenVerificationPanel
            complaintId={complaint.id}
            status={complaint.status}
            verificationStatus={complaint.citizen_verification_status}
            authorityPhotos={complaint.authority_photos}
            resolutionNote={complaint.resolution_note}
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
              Progress
            </h2>
            <ol className="mt-4 space-y-4">
              {TIMELINE.map((status, index) => {
                const reached = index <= currentIndex;
                return (
                  <li key={status} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-[0.6rem] font-bold ${
                          reached ? "bg-ink text-cream" : "bg-cream-deep text-ink-faint"
                        }`}
                      >
                        {index + 1}
                      </span>
                      {index < TIMELINE.length - 1 && (
                        <span
                          className={`mt-1 h-8 w-[2px] ${
                            index < currentIndex ? "bg-ink/50" : "bg-hairline"
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div>
                      <p className={`text-sm font-semibold ${reached ? "text-ink" : "text-ink-faint"}`}>
                        {STATUS_LABELS[status]}
                      </p>
                      <p className="text-[0.7rem] text-ink-faint">
                        {status === "pending"
                          ? "Recorded in the demo system"
                          : status === "assigned"
                            ? complaint.assigned_org || "Assigned to civic unit"
                            : status === "in_progress"
                              ? "Field work in progress"
                              : status === "awaiting_verification"
                                ? "Authority marked resolved · waiting for you"
                                : "Confirmed resolved by citizen"}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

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
