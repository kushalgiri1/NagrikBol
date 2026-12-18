"use client";

import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <h1 className="font-display text-2xl font-bold text-navy">
        Something went wrong loading this page
      </h1>
      <p className="mt-2 text-sm text-ink-soft">
        Please try again. If the problem continues, return to the home page.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={() => reset()} className="btn-primary px-5 py-2.5 text-sm">
          Try again
        </button>
        <Link href="/" className="btn-secondary px-5 py-2.5 text-sm">
          Go Home
        </Link>
      </div>
    </div>
  );
}
