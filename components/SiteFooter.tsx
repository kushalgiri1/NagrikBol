"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark } from "./Logo";
import { ShieldIcon } from "./Icons";

export function SiteFooter() {
  const pathname = usePathname();
  const isAuthority = pathname?.startsWith("/authority");

  return (
    <footer className="mt-20 border-t border-hairline bg-cream-deep">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <LogoMark className="h-9 w-9 rounded-lg" />
            <div>
              <span className="block font-display text-lg font-bold tracking-tight text-navy">
                Nagrik<span className="text-teal">Bol</span>
              </span>
              <span className="block text-[0.68rem] font-medium text-ink-soft">
                Report. Track. Verify. Escalate.
              </span>
            </div>
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">
            A multilingual, voice-first civic complaint management and accountability platform in
            Marathi, Hindi, Hinglish, and English.
          </p>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
            Citizen Services
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            <li>
              <Link href="/report" className="hover:text-teal">
                Report an Issue
              </Link>
            </li>
            <li>
              <Link href="/dashboard" className="hover:text-teal">
                Track My Complaint
              </Link>
            </li>
            <li>
              <Link href="/help" className="hover:text-teal">
                Citizen Help Guide
              </Link>
            </li>
            <li>
              <Link href="/public" className="hover:text-teal">
                Public Summary
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
            {isAuthority ? "Authority Workspace" : "Platform"}
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            {isAuthority ? (
              <>
                <li>
                  <Link href="/authority/dashboard" className="hover:text-teal">
                    Authority Dashboard
                  </Link>
                </li>
                <li>
                  <Link href="/research" className="hover:text-teal">
                    Research Evaluation
                  </Link>
                </li>
              </>
            ) : (
              <>
                <li>
                  <Link href="/#how-it-works" className="hover:text-teal">
                    How It Works
                  </Link>
                </li>
                <li>
                  <Link href="/demo" className="hover:text-teal">
                    Demo Role Switcher
                  </Link>
                </li>
                <li>
                  <Link href="/authority/login" className="hover:text-teal">
                    Authority Sign In
                  </Link>
                </li>
              </>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-hairline">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-5 text-xs text-ink-soft sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="flex items-center gap-2">
            <ShieldIcon className="h-4 w-4 text-teal" />
            Civic technology prototype · Not connected to any official municipal corporation
          </p>
          <p>मराठी · हिन्दी · Hinglish · English</p>
        </div>
      </div>
    </footer>
  );
}
