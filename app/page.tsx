import Link from "next/link";
import { cookies } from "next/headers";
import {
  ArrowRightIcon,
  CameraIcon,
  CategoryIcon,
  CheckIcon,
  ClockIcon,
  ListIcon,
  MicIcon,
  PinIcon,
  ShieldIcon,
} from "@/components/Icons";
import { LanguageSection } from "@/components/LanguageSection";
import { StatusBadge } from "@/components/StatusBadge";
import { listComplaints } from "@/lib/db";
import { CATEGORY_LABELS, formatDate } from "@/lib/labels";
import { CITIZEN_COOKIE, verifyCitizenToken } from "@/lib/security";

export const dynamic = "force-dynamic";

const actions = [
  {
    title: "1. Report an Issue",
    body: "Speak or write about a pothole, garbage, water leak, drain, or streetlight.",
    href: "/report",
    icon: MicIcon,
  },
  {
    title: "2. Track My Complaint",
    body: "Check whether your report is pending, in progress, or marked fixed.",
    href: "/dashboard",
    icon: ListIcon,
  },
  {
    title: "3. Verify Work Is Completed",
    body: "Confirm if the problem is truly fixed on the ground before it closes.",
    href: "/dashboard",
    icon: CheckIcon,
  },
  {
    title: "4. Share an Unresolved Issue",
    body: "Download a fact card or share on X or Instagram if an issue stays unresolved.",
    href: "/dashboard",
    icon: ShieldIcon,
  },
];

export default async function HomePage() {
  const cookieStore = await cookies();
  const citizenId = verifyCitizenToken(cookieStore.get(CITIZEN_COOKIE)?.value);
  const recentComplaints = citizenId ? listComplaints({ citizenId }).slice(0, 3) : [];

  return (
    <div>
      {/* Simple Citizen Hero */}
      <section className="hero-glow relative overflow-hidden border-b border-hairline/80">
        <div className="grain absolute inset-0 opacity-50" aria-hidden="true" />
        <div className="relative mx-auto max-w-5xl px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-16">
          <div className="max-w-2xl rise">
            <span className="pill inline-flex items-center gap-2 border border-hairline bg-paper/90 px-3.5 py-1.5 text-xs font-semibold text-ink-soft">
              <span className="h-2 w-2 rounded-full bg-plum" />
              Marathi · Hindi · Hinglish · English
            </span>

            <h1 className="mt-5 font-serif text-4xl leading-[1.08] tracking-tight text-ink sm:text-6xl">
              Report a problem in your area.
            </h1>

            <p className="mt-5 text-base leading-relaxed text-ink-soft sm:text-lg">
              Speak or type what is wrong in your street. We help you send a clear report, track
              updates, confirm if the work is actually done, and share unresolved issues.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/report"
                className="group inline-flex items-center justify-center gap-3 rounded-full bg-plum px-7 py-4 text-base font-semibold text-white shadow-[0_18px_36px_-18px_rgba(107,70,255,0.95)] transition hover:bg-plum-deep"
              >
                <MicIcon className="h-5 w-5" />
                Report an Issue
                <ArrowRightIcon className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </Link>

              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center gap-2.5 rounded-full border border-ink/20 bg-paper px-6 py-4 text-base font-semibold text-ink transition hover:border-ink/40"
              >
                <ListIcon className="h-5 w-5 text-plum" />
                Track My Complaint
              </Link>
            </div>
          </div>

          {/* 4 Simple Actions */}
          <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {actions.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  href={item.href}
                  className="card group flex flex-col gap-3 p-5 transition hover:-translate-y-0.5 hover:border-plum/40"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-plum-soft text-plum transition group-hover:bg-plum group-hover:text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold text-ink">{item.title}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">{item.body}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent Complaints from this device */}
      <section className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl tracking-tight text-ink sm:text-3xl">
              Your recent complaints
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              Complaints you reported from this device appear here automatically.
            </p>
          </div>
          {recentComplaints.length > 0 && (
            <Link
              href="/dashboard"
              className="text-sm font-semibold text-plum hover:underline"
            >
              View all
            </Link>
          )}
        </div>

        {recentComplaints.length === 0 ? (
          <div className="card mt-5 flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-ink">No complaints reported yet</p>
              <p className="mt-1 text-xs text-ink-soft">
                Tap &ldquo;Report an Issue&rdquo; to speak or write your first complaint in under 2
                minutes.
              </p>
            </div>
            <Link
              href="/report"
              className="pill shrink-0 bg-ink px-5 py-2.5 text-xs font-semibold text-cream transition hover:bg-[#16264f]"
            >
              Report an Issue
            </Link>
          </div>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {recentComplaints.map((c) => (
              <Link
                key={c.id}
                href={`/dashboard/${c.id}`}
                className="card group flex flex-col justify-between p-4 transition hover:-translate-y-0.5 hover:border-plum/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[0.7rem] font-semibold text-ink-faint">
                      {c.id}
                    </span>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="mt-2.5 flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <CategoryIcon category={c.category} className="h-4 w-4 text-plum" />
                    {CATEGORY_LABELS.en[c.category]}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-soft">
                    {c.description}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-hairline pt-2.5 text-[0.7rem] text-ink-faint">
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

      {/* Simple How It Works */}
      <section id="how-it-works" className="border-y border-hairline bg-paper/70">
        <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
          <h2 className="font-serif text-2xl tracking-tight text-ink sm:text-3xl">
            How NagrikBol works
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              {
                step: "Step 1",
                title: "Tell us what is wrong",
                body: "Speak in Marathi, Hindi, Hinglish, or English — or type it simply.",
                icon: MicIcon,
              },
              {
                step: "Step 2",
                title: "Check location & photo",
                body: "Add the area name and an optional photo, then confirm your details.",
                icon: CameraIcon,
              },
              {
                step: "Step 3",
                title: "Track & verify the fix",
                body: "Get a complaint ID, confirm when work is done, or share if unresolved.",
                icon: CheckIcon,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="card p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink text-cream">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-plum">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-ink">{item.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">{item.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <LanguageSection />
    </div>
  );
}
