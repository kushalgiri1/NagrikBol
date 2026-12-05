"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark } from "./Logo";
import { ShieldIcon } from "./Icons";

export function SiteFooter() {
  const pathname = usePathname();
  const isAuthority = pathname?.startsWith("/authority");

  return (
    <footer className="mt-20 border-t border-hairline bg-cream-deep/40">
      <div className="mx-auto grid w-full max-w-5xl gap-10 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <LogoMark className="h-9 w-9 rounded-xl" />
            <span className="text-lg font-semibold tracking-tight">
              Nagrik<span className="text-plum">Bol</span>
            </span>
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">
            Speak or write about civic problems in your area in Marathi, Hindi, Hinglish, or
            English.
          </p>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-faint">
            Citizens
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            <li>
              <Link href="/report" className="hover:text-plum">
                Report an issue
              </Link>
            </li>
            <li>
              <Link href="/dashboard" className="hover:text-plum">
                Track my complaint
              </Link>
            </li>
            <li>
              <Link href="/public" className="hover:text-plum">
                Public summary
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-faint">
            {isAuthority ? "Workspace" : "Info"}
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            {isAuthority ? (
              <>
                <li>
                  <Link href="/authority" className="hover:text-plum">
                    Authority Queue
                  </Link>
                </li>
                <li>
                  <Link href="/research" className="hover:text-plum">
                    Research Evaluation
                  </Link>
                </li>
              </>
            ) : (
              <>
                <li>
                  <Link href="/#how-it-works" className="hover:text-plum">
                    How it works
                  </Link>
                </li>
                <li>
                  <Link href="/demo" className="hover:text-plum">
                    Demo roles
                  </Link>
                </li>
                <li>
                  <Link href="/authority/dashboard" className="text-xs text-ink-faint hover:text-plum">
                    Authority Console (Demo)
                  </Link>
                </li>
              </>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-hairline">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-5 text-xs text-ink-faint sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="flex items-center gap-2">
            <ShieldIcon className="h-4 w-4 text-ink-faint" />
            Civic prototype · Not connected to any municipal corporation
          </p>
          <p>मराठी · हिन्दी · Hinglish · English</p>
        </div>
      </div>
    </footer>
  );
}
