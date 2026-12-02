"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldIcon, SparkIcon } from "@/components/Icons";

interface EvalSuite {
  suite: string;
  datasetSize: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  precision: number;
  recall: number;
  f1: number;
  fpr: number;
  fnr: number;
  processingMs: number;
}

function computeWer(reference: string, hypothesis: string): number {
  const ref = reference.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hyp = hypothesis.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (ref.length === 0) return hyp.length === 0 ? 0 : 1;
  const dp = Array.from({ length: ref.length + 1 }, () =>
    new Array<number>(hyp.length + 1).fill(0),
  );
  for (let i = 0; i <= ref.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= hyp.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= ref.length; i += 1) {
    for (let j = 1; j <= hyp.length; j += 1) {
      const cost = ref[i - 1] === hyp[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return Math.round((dp[ref.length][hyp.length] / ref.length) * 1000) / 1000;
}

export default function ResearchPage() {
  const [suites, setSuites] = useState<EvalSuite[]>([]);
  const [loading, setLoading] = useState(true);
  const [refText, setRefText] = useState("Paud road par bada khadda hai");
  const [hypText, setHypText] = useState("Paud road par bada gaddha hai");
  const wer = computeWer(refText, hypText);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/research/evaluate", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { suites: EvalSuite[] };
          setSuites(data.suites);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  function exportJson() {
    const blob = new Blob([JSON.stringify({ generatedAt: new Date().toISOString(), suites }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nagrikbol-research-evaluation.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-20 pt-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="pill inline-flex items-center gap-1.5 bg-plum-soft px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-plum">
            <SparkIcon className="h-3.5 w-3.5" />
            Research &amp; Validation Mode
          </span>
          <h1 className="mt-3 font-serif text-3xl tracking-tight text-ink sm:text-4xl">
            Reproducible Model &amp; System Evaluation
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-soft">
            Evaluates labelled synthetic test datasets separately from citizen production records.
            Never fabricates metrics.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={exportJson}
            className="pill border border-hairline bg-paper px-4 py-2.5 text-xs font-semibold text-ink transition hover:border-plum"
          >
            Export Anonymised JSON
          </button>
          <Link
            href="/public"
            className="pill bg-ink px-4 py-2.5 text-xs font-semibold text-cream"
          >
            Public Dashboard
          </Link>
        </div>
      </div>

      {loading ? (
        <p className="mt-8 text-sm text-ink-soft">Running evaluation suites…</p>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {suites.map((s) => (
            <section key={s.suite} className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-plum">
                {s.suite.replace(/_/g, " ")}
              </p>
              <p className="mt-1 text-xs text-ink-faint">
                Dataset size: n = {s.datasetSize} · Time: {s.processingMs} ms
              </p>
              <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-cream/60 p-2.5">
                  <dt className="text-ink-faint">Precision</dt>
                  <dd className="mt-0.5 text-base font-semibold text-ink">{s.precision}</dd>
                </div>
                <div className="rounded-xl bg-cream/60 p-2.5">
                  <dt className="text-ink-faint">Recall</dt>
                  <dd className="mt-0.5 text-base font-semibold text-ink">{s.recall}</dd>
                </div>
                <div className="rounded-xl bg-cream/60 p-2.5">
                  <dt className="text-ink-faint">F1 Score</dt>
                  <dd className="mt-0.5 text-base font-semibold text-emerald-700">{s.f1}</dd>
                </div>
                <div className="rounded-xl bg-cream/60 p-2.5">
                  <dt className="text-ink-faint">FPR / FNR</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-ink">
                    {s.fpr} / {s.fnr}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-[0.7rem] text-ink-faint">
                TP={s.tp} · FP={s.fp} · FN={s.fn} · TN={s.tn}
              </p>
            </section>
          ))}
        </div>
      )}

      {/* Manual ASR / WER Evaluation Bench */}
      <section className="card mt-6 p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <ShieldIcon className="h-4 w-4 text-plum" />
          <h2 className="text-sm font-semibold text-ink">
            Manual Speech Transcription Review &amp; Word Error Rate (WER) Calculator
          </h2>
        </div>
        <p className="mt-1 text-xs text-ink-soft">
          Because NagrikBol uses the browser&apos;s Web Speech API client-side, researchers can
          review transcripts against ground-truth utterances here.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="wer-ref" className="text-xs font-semibold text-ink">
              Ground-truth reference utterance
            </label>
            <textarea
              id="wer-ref"
              value={refText}
              onChange={(e) => setRefText(e.target.value)}
              rows={2}
              className="mt-1.5 w-full rounded-xl border border-hairline bg-cream/50 p-3 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="wer-hyp" className="text-xs font-semibold text-ink">
              Observed ASR transcript
            </label>
            <textarea
              id="wer-hyp"
              value={hypText}
              onChange={(e) => setHypText(e.target.value)}
              rows={2}
              className="mt-1.5 w-full rounded-xl border border-hairline bg-cream/50 p-3 text-sm text-ink"
            />
          </div>
        </div>
        <p className="mt-3 text-sm font-semibold text-ink">
          Computed Word Error Rate (WER):{" "}
          <span className="font-mono text-plum">{(wer * 100).toFixed(1)}%</span>
        </p>
      </section>
    </div>
  );
}
