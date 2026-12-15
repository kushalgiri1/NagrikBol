import Link from "next/link";
import { cookies } from "next/headers";
import {
  ArrowRightIcon,
  CategoryIcon,
  ClockIcon,
  ListIcon,
  MicIcon,
  PinIcon,
  ShieldIcon,
} from "@/components/Icons";
import { CivicLifecycleVisual } from "@/components/CivicLifecycleVisual";
import { LanguageSection } from "@/components/LanguageSection";
import { ReadAloudButton } from "@/components/ReadAloudButton";
import { StatusBadge } from "@/components/StatusBadge";
import { listComplaints } from "@/lib/db";
import { CATEGORY_LABELS, formatDate } from "@/lib/labels";
import { resolveCitizenIdFromCookies } from "@/lib/security";
import type { Category } from "@/lib/types";

export const dynamic = "force-dynamic";

const LIFECYCLE_STEPS = [
  { num: "1", title: "Report an issue", desc: "Speak or type with location and optional photo." },
  { num: "2", title: "Complaint reviewed", desc: "Local officer checks details and urgency." },
  { num: "3", title: "Team assigned", desc: "Routed to the right department or field crew." },
  { num: "4", title: "Work progresses", desc: "Live status updates and expected deadline." },
  { num: "5", title: "Evidence submitted", desc: "Team uploads completion photographs." },
  { num: "6", title: "Citizen verifies", desc: "You confirm solved—or dispute if incomplete." },
  { num: "7", title: "Escalation", desc: "Sent to a higher officer if no action is taken." },
];

const REPORT_CATEGORIES: Array<{ key: Category; hint: string }> = [
  { key: "pothole", hint: "Damaged roads, potholes, broken footpaths" },
  { key: "garbage", hint: "Uncollected waste, overflowing bins, dumping" },
  { key: "water", hint: "Burst pipes, leaking mains, no water supply" },
  { key: "drainage", hint: "Blocked drains, sewage overflow, waterlogging" },
  { key: "streetlight", hint: "Dark streets, broken poles, faulty lights" },
  { key: "other", hint: "Any other local civic or safety hazard" },
];

export default async function HomePage() {
  const cookieStore = await cookies();
  const citizenId = resolveCitizenIdFromCookies(cookieStore);
  const recentComplaints = citizenId ? listComplaints({ citizenId }).slice(0, 3) : [];

  return (
    <div>
      {/* Editorial Civic Hero */}
      <section className="border-b border-hairline bg-paper">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:py-16">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-md border border-hairline bg-cream px-3 py-1 text-xs font-semibold text-navy">
                <span className="h-2 w-2 rounded-full bg-teal" />
                Report. Track. Verify. Escalate.
              </span>
              <ReadAloudButton
                text="Welcome to NagrikBol, Voice of the Citizen. Your neighbourhood, your voice, your right to action. Report civic problems by voice or text, track which department is responsible, confirm when work is done, or escalate to a higher officer."
                label="Listen"
              />
            </div>

            <h1 className="mt-5 font-serif text-4xl leading-[1.1] tracking-tight text-navy sm:text-5xl">
              Your neighbourhood.
              <br />
              Your voice.
              <br />
              Your right to action.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">
              Report civic problems, follow the progress and hold the right department accountable.
              Speak or type in Marathi, Hindi, Hinglish, or English.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link href="/report" className="btn-primary px-6 py-3.5 text-base">
                <MicIcon className="h-5 w-5" />
                <span>Report an Issue</span>
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
              <Link href="/dashboard" className="btn-secondary px-6 py-3.5 text-base">
                <ListIcon className="h-5 w-5 text-teal" />
                <span>Track a Complaint</span>
              </Link>
            </div>
          </div>

          <CivicLifecycleVisual />
        </div>
      </section>

      {/* Common Report Categories — Direct Entry */}
      <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-navy">
              Start a report by category
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              Choose what you see on your street, or use voice reporting in your own language.
            </p>
          </div>
          <Link href="/help" className="text-sm font-semibold text-teal hover:underline">
            Need help reporting?
          </Link>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {REPORT_CATEGORIES.map((item) => (
            <Link
              key={item.key}
              href={`/report?category=${item.key}`}
              className="card group flex items-start gap-3.5 p-4 transition hover:border-teal/50"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-teal-soft text-teal transition group-hover:bg-teal group-hover:text-white">
                <CategoryIcon category={item.key} className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-navy">{CATEGORY_LABELS.en[item.key]}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{item.hint}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 7-Step Complaint Lifecycle */}
      <section id="how-it-works" className="border-y border-hairline bg-paper">
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-navy">
              From report to verified resolution
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              A complaint does not disappear when an officer changes its status. Every step is
              recorded until you confirm the fix—or escalate it.
            </p>
          </div>

          <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
            {LIFECYCLE_STEPS.map((step) => (
              <li
                key={step.num}
                className="flex gap-3 rounded-xl border border-hairline bg-cream/60 p-3.5 lg:flex-col"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-navy text-xs font-bold text-white">
                  {step.num}
                </span>
                <div>
                  <p className="text-sm font-semibold text-navy">{step.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-soft">{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-hairline bg-teal-soft/60 px-5 py-4">
            <div className="flex items-start gap-3">
              <ShieldIcon className="mt-0.5 h-5 w-5 shrink-0 text-teal" />
              <p className="text-sm text-navy">
                <strong>Escalation &amp; accountability:</strong> If a local officer misses a
                deadline or marks an incomplete fix, you can send the complaint to a Department
                Supervisor or Municipal Administrator with its complete history.
              </p>
            </div>
            <Link href="/dashboard" className="btn-secondary shrink-0 px-4 py-2 text-xs">
              Check My Complaints
            </Link>
          </div>
        </div>
      </section>

      {/* Recent Complaints from this device */}
      <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-navy">
              Your recent complaints
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              Reports submitted from this device appear here for quick tracking.
            </p>
          </div>
          {recentComplaints.length > 0 && (
            <Link href="/dashboard" className="text-sm font-semibold text-teal hover:underline">
              View all
            </Link>
          )}
        </div>

        {recentComplaints.length === 0 ? (
          <div className="card mt-5 flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-navy">No complaints reported yet</p>
              <p className="mt-1 text-xs text-ink-soft">
                Tap &ldquo;Report an Issue&rdquo; to speak or write your first complaint in under 2
                minutes.
              </p>
            </div>
            <Link href="/report" className="btn-primary shrink-0 px-5 py-2.5 text-xs">
              Report an Issue
            </Link>
          </div>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {recentComplaints.map((c) => (
              <Link
                key={c.id}
                href={`/dashboard/${c.id}`}
                className="card group flex flex-col justify-between p-4 transition hover:border-teal/50"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[0.72rem] font-semibold text-ink-soft">
                      {c.id}
                    </span>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="mt-2.5 flex items-center gap-1.5 text-sm font-semibold text-navy">
                    <CategoryIcon category={c.category} className="h-4 w-4 text-teal" />
                    {CATEGORY_LABELS.en[c.category]}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-soft">
                    {c.description}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-hairline pt-2.5 text-[0.72rem] text-ink-faint">
                  <span className="inline-flex items-center gap-1">
                    <PinIcon className="h-3 w-3" />
                    {c.location}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ClockIcon className="h-3 w-3" />
                    {formatDate(c.created_at)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <LanguageSection />
    </div>
  );
}
