import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { AuthorityActionPanel } from "@/components/AuthorityActionPanel";
import { AccountabilityPanel } from "@/components/AccountabilityPanel";
import { analyzeAccountability } from "@/lib/accountability";
import {
  canAccessComplaint,
  CITIZEN_SYNC_COOKIE,
  resolveAuthoritySessionFromCookies,
  verifyCitizenSyncCookie,
} from "@/lib/security";
import {
  ArrowLeftIcon,
  BuildingIcon,
  CameraIcon,
  CategoryIcon,
  ClockIcon,
  PinIcon,
  ShieldIcon,
} from "@/components/Icons";
import { StatusBadge, UrgencyBadge } from "@/components/StatusBadge";
import {
  getComplaint,
  isSessionActive,
  listAssignments,
  listDepartments,
  listEscalationsFull,
  listOrganisations,
  upsertSyncedComplaint,
} from "@/lib/db";
import {
  CATEGORY_LABELS,
  PRIORITY_STYLES,
  formatDateTime,
  LANGUAGE_NAMES,
  STATUS_LABELS,
} from "@/lib/labels";

export const metadata: Metadata = {
  title: "Complaint review · NagrikBol Authority",
};

export const dynamic = "force-dynamic";

export default async function AuthorityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const store = await cookies();
  const session = resolveAuthoritySessionFromCookies(store, isSessionActive);
  if (!session) {
    redirect("/demo");
  }

  const synced = verifyCitizenSyncCookie(store.get(CITIZEN_SYNC_COOKIE)?.value);
  for (const item of synced) {
    upsertSyncedComplaint(item, null);
  }

  const { id } = await params;
  const complaint = getComplaint(id);
  if (!complaint) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="card p-8">
          <h1 className="font-display text-2xl font-bold text-navy">Complaint not found</h1>
          <p className="mt-2 text-sm text-ink-soft">
            Complaint <span className="font-mono font-semibold">{id}</span> does not exist in this
            database.
          </p>
          <Link href="/authority/dashboard" className="btn-primary mt-6 px-5 py-2.5 text-sm">
            Back to Authority Dashboard
          </Link>
        </div>
      </div>
    );
  }
  if (!canAccessComplaint(session, complaint)) {
    redirect("/authority/dashboard");
  }
  const accountability = analyzeAccountability(complaint);
  const departments = listDepartments();
  const organisations = listOrganisations();
  const assignments = listAssignments(id);
  const escalations = listEscalationsFull(id);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      <Link
        href="/authority/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft transition hover:text-ink"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Back to complaint queue
      </Link>

      <div className="mt-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="pill inline-flex items-center gap-1.5 bg-ink px-2 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-cream">
              <BuildingIcon className="h-3 w-3" /> Authority view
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
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-2xl tracking-tight text-ink sm:text-3xl">
              {CATEGORY_LABELS.en[complaint.category]}
            </h1>
            <span className="font-mono text-xs font-semibold tracking-wide text-ink-faint">
              {complaint.id}
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-faint">
            Submitted {formatDateTime(complaint.created_at)} · Updated{" "}
            {formatDateTime(complaint.updated_at)} · Citizen language:{" "}
            {LANGUAGE_NAMES[complaint.language]}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-4">
          <AuthorityActionPanel
            complaintId={complaint.id}
            userRole={session.role}
            currentPriority={complaint.priority_level ?? "Normal"}
            currentDepartmentId={complaint.department_id ?? null}
            currentOrgId={complaint.assigned_org_id}
            currentTeam={complaint.assigned_team ?? null}
            departments={departments}
            organisations={organisations}
            assignments={assignments}
            escalations={escalations}
          />
          <section className="card p-5 sm:p-6">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Citizen&apos;s complaint
            </h2>
            <p className="mt-3 text-[0.98rem] leading-relaxed text-ink">{complaint.description}</p>

            <dl className="mt-5 grid gap-4 border-t border-hairline pt-4 sm:grid-cols-2">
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
                  Current status
                </dt>
                <dd className="mt-1 text-sm font-medium text-ink">
                  {STATUS_LABELS[complaint.status]}
                </dd>
              </div>
            </dl>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
              <CameraIcon className="h-4 w-4" /> Evidence Photographs
            </h2>
            <div className="mt-3 space-y-4">
              <div>
                <p className="text-xs font-semibold text-ink">
                  Citizen-submitted photos ({complaint.photos.length})
                </p>
                {complaint.photos.length === 0 ? (
                  <p className="mt-1.5 rounded-xl border border-dashed border-hairline bg-cream/50 px-4 py-4 text-xs text-ink-faint">
                    No initial citizen photographs attached.
                  </p>
                ) : (
                  <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {complaint.photos.map((photo, index) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={index}
                        src={photo}
                        alt={`Citizen photograph ${index + 1}`}
                        className="aspect-square w-full rounded-xl border border-hairline object-cover"
                      />
                    ))}
                  </div>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold text-ink">
                  Authority completion photos ({complaint.authority_photos.length})
                </p>
                {complaint.authority_photos.length === 0 ? (
                  <p className="mt-1.5 rounded-xl border border-dashed border-hairline bg-cream/50 px-4 py-4 text-xs text-ink-faint">
                    No completion photographs uploaded yet.
                  </p>
                ) : (
                  <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {complaint.authority_photos.map((photo, index) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={index}
                        src={photo}
                        alt={`Authority completion ${index + 1}`}
                        className="aspect-square w-full rounded-xl border border-hairline object-cover"
                      />
                    ))}
                  </div>
                )}
              </div>

              {complaint.citizen_verification_photo && (
                <div>
                  <p className="text-xs font-semibold text-rose-800">
                    Citizen verification photo
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={complaint.citizen_verification_photo}
                      alt="Citizen verification"
                      className="aspect-square w-full rounded-xl border border-rose-200 object-cover"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>

          <AccountabilityPanel
            complaintId={complaint.id}
            report={accountability}
            actorName={complaint.assigned_org || "Authority Reviewer"}
            allowPublish
          />

          <section className="card p-5 sm:p-6">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Complaint History ({complaint.history.length})
            </h2>
            {complaint.history.length === 0 ? (
              <p className="mt-2 text-xs text-ink-faint">No history entries recorded yet.</p>
            ) : (
              <ol className="mt-3 space-y-2.5">
                {complaint.history.map((entry, idx) => (
                  <li
                    key={`${entry.timestamp}-${idx}`}
                    className="rounded-xl border border-hairline bg-cream/40 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-ink">{entry.action}</span>
                      <span className="text-[0.65rem] text-ink-faint">
                        {formatDateTime(entry.timestamp)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[0.7rem] text-ink-faint">
                      By {entry.actor} ({entry.role})
                    </p>
                    {entry.note && (
                      <p className="mt-1 text-ink-soft">{entry.note}</p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-amber-900">
              <ShieldIcon className="h-4 w-4" />
              Simulated authority workflow
            </p>
            <p className="mt-1.5 text-[0.72rem] leading-relaxed text-amber-900/80">
              This screen stands in for a municipal officer&apos;s queue. In a real deployment it
              would require department login, role-based access and an audit trail. No official
              grievance is created here.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <section className="card p-5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Citizen sees
            </h2>
            <div className="mt-3 rounded-xl border border-hairline bg-cream/50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge status={complaint.status} />
                <span className="font-mono text-[0.65rem] text-ink-faint">{complaint.id}</span>
              </div>
              <p className="mt-2.5 text-[0.78rem] leading-relaxed text-ink-soft">
                {complaint.resolution_note
                  ? complaint.resolution_note
                  : "No resolution note has been shared yet."}
              </p>
            </div>
            <p className="mt-2.5 text-[0.68rem] leading-relaxed text-ink-faint">
              This is the same data shown on the citizen dashboard after your update.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
