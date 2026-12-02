"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckIcon, ShieldIcon, SparkIcon } from "@/components/Icons";
import type { AccountabilityReport } from "@/lib/accountability";

export function AccountabilityPanel({
  complaintId,
  report,
  actorName,
  allowPublish = true,
}: {
  complaintId: string;
  report: AccountabilityReport;
  actorName: string;
  allowPublish?: boolean;
}) {
  const router = useRouter();
  const [postDraft, setPostDraft] = useState(report.xPostDraft);
  const [approved, setApproved] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishedMsg, setPublishedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handlePublish() {
    if (!approved || postDraft.trim().length < 10) return;
    setPublishing(true);
    setError(null);
    setPublishedMsg(null);
    try {
      const response = await fetch("/api/accountability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          complaintId,
          approved: true,
          postText: postDraft.trim(),
          actor: actorName,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not approve post.");
      setPublishedMsg("Simulated X post approved and logged to complaint history.");
      setApproved(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not approve post.");
    } finally {
      setPublishing(false);
    }
  }

  const badgeStyle =
    report.recommendation === "Needs Review"
      ? "border-rose-200 bg-rose-50 text-rose-900"
      : report.recommendation === "Awaiting Evidence"
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : "border-emerald-200 bg-emerald-50 text-emerald-900";

  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-plum-soft text-plum">
            <SparkIcon className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-ink">AI Accountability Assistant</h2>
            <p className="text-[0.68rem] text-ink-faint">
              Evidence &amp; timestamp review · Deterministic fallback (no paid AI key required)
            </p>
          </div>
        </div>
        <span className={`pill border px-3 py-1 text-xs font-semibold ${badgeStyle}`}>
          Recommendation: {report.recommendation}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-hairline bg-cream/50 p-3.5 text-xs">
          <p className="font-semibold uppercase tracking-[0.12em] text-ink-faint">Photo comparison</p>
          <p className="mt-1.5 leading-relaxed text-ink-soft">{report.photoComparison}</p>
        </div>
        <div className="rounded-xl border border-hairline bg-cream/50 p-3.5 text-xs">
          <p className="font-semibold uppercase tracking-[0.12em] text-ink-faint">Timestamp audit</p>
          <p className="mt-1.5 leading-relaxed text-ink-soft">{report.timestampAudit}</p>
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-hairline bg-paper p-3.5 text-xs">
        <p className="font-semibold text-ink">Neutral summary</p>
        <p className="mt-1 leading-relaxed text-ink-soft">{report.disagreementSummary}</p>
      </div>

      {report.inconsistencyFlags.length > 0 && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950">
          <p className="flex items-center gap-1.5 font-semibold">
            <ShieldIcon className="h-4 w-4 text-amber-700" />
            Flagged evidence checks (requires human review — not a finding of fault)
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            {report.inconsistencyFlags.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
        </div>
      )}

      {allowPublish && (
        <div className="mt-4 border-t border-hairline pt-4">
          <div className="flex items-center justify-between">
            <label htmlFor="x-post-draft" className="text-xs font-semibold text-ink">
              Neutral Public Accountability Post Draft (X)
            </label>
            <span className="text-[0.65rem] text-ink-faint">{postDraft.length}/280</span>
          </div>
          <textarea
            id="x-post-draft"
            value={postDraft}
            onChange={(e) => setPostDraft(e.target.value)}
            rows={3}
            maxLength={280}
            className="mt-2 w-full resize-y rounded-xl border border-hairline bg-cream/50 p-3 text-xs leading-relaxed text-ink focus:border-plum focus:bg-paper focus:outline-none"
          />

          <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-xl border border-hairline bg-cream/40 p-3 text-xs">
            <input
              type="checkbox"
              checked={approved}
              onChange={(e) => setApproved(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#ea580c]"
            />
            <span className="text-ink-soft">
              <strong className="text-ink">Explicit human approval required:</strong> I confirm this
              draft uses only verified facts and contains no automated accusations.
            </span>
          </label>

          {error && (
            <p role="alert" className="mt-2 text-xs text-rose-700">
              {error}
            </p>
          )}
          {publishedMsg && (
            <p role="status" className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-800">
              <CheckIcon className="h-3.5 w-3.5" />
              {publishedMsg}
            </p>
          )}

          <button
            type="button"
            onClick={handlePublish}
            disabled={!approved || publishing || postDraft.trim().length < 10}
            className="mt-3 inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-xs font-semibold text-cream transition hover:bg-[#16264f] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {publishing ? "Logging post…" : "Approve & Publish Post to X (Simulated)"}
          </button>
        </div>
      )}
    </section>
  );
}
