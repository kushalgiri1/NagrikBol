import Link from "next/link";

export function LogoMark({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-2xl bg-gradient-to-br from-[#7a55ff] via-[#6b46ff] to-[#4a28d6] text-white shadow-[0_10px_24px_-12px_rgba(107,70,255,0.9)] ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" fill="none" className="h-[62%] w-[62%]">
        <path
          d="M8 7.5h11a5 5 0 0 1 5 5v3.5a5 5 0 0 1-5 5h-5.5L9 24.5V21a5 5 0 0 1-1-9.8V7.5Z"
          fill="rgba(255,255,255,0.16)"
          stroke="white"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <rect x="12.4" y="10.6" width="4.4" height="7" rx="2.2" fill="white" />
        <path d="M10.2 16a5.4 5.4 0 0 0 10.8 0M15.6 21.4v2.4" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-[#f7f5ef]" />
    </span>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-3" aria-label="NagrikBol home">
      <LogoMark className={compact ? "h-9 w-9 rounded-xl" : "h-11 w-11"} />
      <span className="flex flex-col leading-none">
        <span
          className={`font-semibold tracking-tight text-ink ${compact ? "text-lg" : "text-[1.35rem]"}`}
        >
          Nagrik<span className="text-plum">Bol</span>
        </span>
        {!compact && (
          <span className="mt-1 text-[0.62rem] font-medium uppercase tracking-[0.22em] text-ink-faint">
            Voice of the citizen
          </span>
        )}
      </span>
    </Link>
  );
}
