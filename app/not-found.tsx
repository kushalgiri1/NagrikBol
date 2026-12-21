import Link from "next/link";
import { ArrowLeftIcon, MicIcon } from "@/components/Icons";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-teal">
        404 · Not Found
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold text-navy">
        We could not find this page
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        The link may be incorrect, or if you are viewing a complaint on a serverless deployment
        without a persistent database, the record may not be available across requests.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/dashboard" className="btn-secondary px-5 py-2.5 text-sm">
          <ArrowLeftIcon className="h-4 w-4" />
          <span>My Complaints</span>
        </Link>
        <Link href="/report" className="btn-primary px-5 py-2.5 text-sm">
          <MicIcon className="h-4 w-4" />
          <span>Report a problem</span>
        </Link>
      </div>
    </div>
  );
}
