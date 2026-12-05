"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Logo } from "./Logo";
import { BuildingIcon, ListIcon, MicIcon } from "./Icons";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useLanguage } from "./LanguageProvider";
import { useDemoRole } from "./RoleProvider";
import { NAV_COPY } from "@/lib/i18n";

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { lang } = useLanguage();
  const { profile, session } = useDemoRole();
  const nav = NAV_COPY[lang];

  const isAuthorityArea = pathname?.startsWith("/authority");
  const authorityLabel =
    session && session.role !== "citizen" ? profile.label : "Municipal Authority (Demo)";
  const authorityOrg =
    session && session.role !== "citizen"
      ? session.organisation
      : "Pune Municipal Works & Sanitation (Demo)";

  if (isAuthorityArea) {
    return (
      <header className="sticky top-0 z-40 border-b border-white/10 bg-ink text-cream">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:h-[72px] sm:flex-nowrap sm:px-6 sm:py-0">
          <div className="flex items-center gap-3">
            <Link href="/authority/dashboard" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-plum text-white">
                <BuildingIcon className="h-4.5 w-4.5" />
              </span>
              <div>
                <span className="block text-sm font-semibold tracking-tight text-cream">
                  NagrikBol Authority Console
                </span>
                <span className="block text-[0.68rem] text-cream/70">
                  {authorityLabel} · {authorityOrg}
                </span>
              </div>
            </Link>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2" aria-label="Authority navigation">
            <Link
              href="/authority/dashboard"
              className={`pill px-3.5 py-2 text-xs font-semibold transition ${
                pathname?.startsWith("/authority/dashboard") || pathname === "/authority"
                  ? "bg-white text-ink"
                  : "text-cream/80 hover:bg-white/10 hover:text-white"
              }`}
            >
              Dashboard
            </Link>
            <Link
              href="/demo"
              className="pill px-3.5 py-2 text-xs font-semibold text-cream/80 transition hover:bg-white/10 hover:text-white"
            >
              Demo Roles
            </Link>
            <Link
              href="/public"
              className="pill px-3.5 py-2 text-xs font-semibold text-cream/80 transition hover:bg-white/10 hover:text-white"
            >
              Public Metrics
            </Link>
            <Link
              href="/"
              className="pill border border-white/20 px-3.5 py-2 text-xs font-semibold text-cream transition hover:bg-white/10"
            >
              Citizen Home
            </Link>
          </nav>
        </div>
      </header>
    );
  }

  const citizenLinks = [
    { href: "/report", label: nav.report, icon: MicIcon, match: "/report" },
    { href: "/dashboard", label: nav.complaints, icon: ListIcon, match: "/dashboard" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-hairline/80 bg-cream/90 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5 sm:h-[72px] sm:flex-nowrap sm:px-6 sm:py-0">
        <Logo />

        <nav
          className="order-3 flex w-full flex-wrap items-center gap-1 sm:order-none sm:ml-auto sm:w-auto sm:gap-1.5"
          aria-label="Citizen navigation"
        >
          {citizenLinks.map((link) => {
            const active = pathname?.startsWith(link.match);
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`pill flex items-center gap-2 px-3 py-2 text-xs font-semibold transition sm:px-3.5 sm:text-sm ${
                  active
                    ? "bg-ink text-cream shadow-sm"
                    : "text-ink-soft hover:bg-cream-deep hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{link.label}</span>
              </Link>
            );
          })}
          <Link
            href="/authority/dashboard"
            className={`pill flex items-center gap-1.5 px-3 py-2 text-xs font-semibold transition sm:text-sm ${
              pathname?.startsWith("/authority")
                ? "bg-ink text-cream shadow-sm"
                : "text-ink-soft hover:bg-cream-deep hover:text-ink"
            }`}
          >
            <BuildingIcon className="h-3.5 w-3.5" />
            <span>Authority</span>
          </Link>
          <Link
            href="/demo"
            className={`pill px-3 py-2 text-xs font-semibold transition sm:text-sm ${
              pathname === "/demo"
                ? "bg-ink text-cream shadow-sm"
                : "text-ink-soft hover:bg-cream-deep hover:text-ink"
            }`}
          >
            Demo
          </Link>
          <Link
            href="/report"
            className="pill ml-1 hidden items-center gap-2 bg-plum px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-14px_rgba(107,70,255,0.9)] transition hover:bg-plum-deep sm:flex"
          >
            <MicIcon className="h-4 w-4" />
            {nav.start}
          </Link>
        </nav>

        <LanguageSwitcher className="order-2 sm:order-none" />
      </div>
    </header>
  );
}
