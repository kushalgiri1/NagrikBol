import Link from "next/link";

export function LogoMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-xl bg-navy text-white ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" fill="none" className="h-[62%] w-[62%]">
        <path
          d="M8 7.5h11a5 5 0 0 1 5 5v3.5a5 5 0 0 1-5 5h-5.5L9 24.5V21a5 5 0 0 1-1-9.8V7.5Z"
          fill="rgba(40, 124, 120, 0.35)"
          stroke="white"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <rect x="12.4" y="10.6" width="4.4" height="7" rx="2.2" fill="white" />
        <path
          d="M10.2 16a5.4 5.4 0 0 0 10.8 0M15.6 21.4v2.4"
          stroke="white"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-teal-muted ring-2 ring-cream" />
    </span>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-2.5" aria-label="NagrikBol home">
      <LogoMark className={compact ? "h-9 w-9 rounded-lg" : "h-10 w-10"} />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display font-bold tracking-tight text-navy ${compact ? "text-lg" : "text-xl"}`}
        >
          Nagrik<span className="text-teal">Bol</span>
        </span>
        {!compact && (
          <span className="mt-1 text-[0.65rem] font-medium tracking-[0.14em] text-ink-soft">
            Voice of the Citizen
          </span>
        )}
      </span>
    </Link>
  );
}
