"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "./Logo";
import { BuildingIcon, ListIcon, MicIcon } from "./Icons";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useLanguage } from "./LanguageProvider";
import { useDemoRole } from "./RoleProvider";
import { NAV_COPY } from "@/lib/i18n";

export function SiteHeader() {
  const pathname = usePathname();
  const { lang } = useLanguage();
  const { profile, session } = useDemoRole();
  const [mobileOpen, setMobileOpen] = useState(false);
  const nav = NAV_COPY[lang];

  const isAuthorityArea = pathname?.startsWith("/authority");
  const isAuthorityUser = Boolean(session && session.role !== "citizen");

  if (isAuthorityArea) {
    const authorityLabel = isAuthorityUser ? profile.label : "Authority Console (Demo)";
    const authorityOrg = isAuthorityUser
      ? session!.organisation
      : "Municipal Works & Oversight";

    return (
      <header className="sticky top-0 z-40 border-b border-white/10 bg-navy text-white">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:h-16 sm:flex-nowrap sm:px-6 sm:py-0">
          <Link href="/authority/dashboard" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal text-white">
              <BuildingIcon className="h-4.5 w-4.5" />
            </span>
            <div>
              <span className="block font-display text-sm font-bold tracking-tight text-white">
                NagrikBol Authority Console
              </span>
              <span className="block text-[0.7rem] text-white/70">
                {authorityLabel} · {authorityOrg}
              </span>
            </div>
          </Link>

          <nav className="flex flex-wrap items-center gap-1.5" aria-label="Authority navigation">
            <Link
              href="/authority/dashboard"
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                pathname?.startsWith("/authority/dashboard") || pathname === "/authority"
                  ? "bg-white text-navy"
                  : "text-white/80 hover:bg-white/10 hover:text-white"
              }`}
            >
              Dashboard
            </Link>
            <Link
              href="/demo"
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              Switch Role
            </Link>
            <Link
              href="/public"
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              Public Metrics
            </Link>
            <Link
              href="/"
              className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              Citizen Portal
            </Link>
          </nav>
        </div>
      </header>
    );
  }

  const links = [
    { href: "/", label: nav.home, match: (p: string) => p === "/" },
    { href: "/report", label: nav.report, match: (p: string) => p.startsWith("/report") },
    { href: "/dashboard", label: nav.complaints, match: (p: string) => p.startsWith("/dashboard") },
    { href: "/#how-it-works", label: nav.howItWorks, match: () => false },
    { href: "/authority/dashboard", label: nav.authorityPortal, match: (p: string) => p.startsWith("/authority") },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="shrink-0">
          <Logo compact />
        </div>

        <nav
          className="hidden flex-nowrap items-center gap-1 lg:flex"
          aria-label="Primary navigation"
        >
          {links.map((link) => {
            const active = pathname ? link.match(pathname) : false;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[0.82rem] font-medium transition ${
                  active
                    ? "bg-teal-soft font-semibold text-teal"
                    : "text-ink-soft hover:bg-cream hover:text-navy"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <LanguageSwitcher />
          <Link
            href="/report"
            className="btn-primary shrink-0 whitespace-nowrap px-3.5 py-2 text-xs sm:text-[0.82rem] hidden sm:inline-flex"
          >
            <MicIcon className="h-4 w-4 shrink-0" />
            <span>{nav.start}</span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-hairline text-navy lg:hidden"
          >
            <ListIcon className="h-5 w-5" />
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          className="border-t border-hairline bg-paper px-4 py-3 lg:hidden"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-1">
            {links.map((link) => {
              const active = pathname ? link.match(pathname) : false;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium ${
                    active ? "bg-teal-soft font-semibold text-teal" : "text-ink"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <div className="mt-2 flex gap-2 border-t border-hairline pt-3">
              <Link
                href="/report"
                onClick={() => setMobileOpen(false)}
                className="btn-primary flex-1 py-2.5 text-sm"
              >
                <MicIcon className="h-4 w-4" />
                {nav.start}
              </Link>
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="btn-secondary px-4 py-2.5 text-sm"
              >
                {session ? "Account" : "Sign in"}
              </Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
