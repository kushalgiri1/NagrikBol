"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CameraIcon, CheckIcon, CloseIcon, ShieldIcon } from "@/components/Icons";
import type { Status, VerificationStatus } from "@/lib/types";

function compressPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read photo"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const max = 1024;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function CitizenVerificationPanel({
  complaintId,
  status,
  verificationStatus,
  authorityPhotos,
  resolutionNote,
}: {
  complaintId: string;
  status: Status;
  verificationStatus: VerificationStatus;
  authorityPhotos: string[];
  resolutionNote: string | null;
}) {
  const router = useRouter();
  const [decisionMode, setDecisionMode] = useState<
    "disputed" | "partially_resolved" | "evidence_mismatch" | null
  >(null);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  if (status !== "awaiting_verification" && verificationStatus !== "pending") {
    return null;
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const compressed = await compressPhoto(file);
      setPhoto(compressed);
    } catch {
      setError("Could not read that image. Please try JPG or PNG.");
    }
  }

  async function submitDecision(
    decision: "verified" | "partially_resolved" | "evidence_mismatch" | "disputed",
  ) {
    if (decision !== "verified" && note.trim().length < 4) {
      setError("Please describe why the issue is unresolved, partial, or mismatched.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/complaints/${complaintId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          note: note.trim() || undefined,
          photo: photo || undefined,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not submit verification.");
      setDoneMsg(
        decision === "verified"
          ? "Thank you! Complaint closed as Citizen Verified."
          : "Dispute recorded. The complaint has been flagged for review.",
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit verification.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card border-2 border-orange-300 bg-orange-50/40 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="pill inline-flex items-center gap-1.5 bg-orange-600 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-white">
          <ShieldIcon className="h-3.5 w-3.5" />
          Citizen Verification Required
        </span>
        <span className="text-xs font-medium text-orange-900">
          Silence is never treated as approval
        </span>
      </div>

      <h2 className="mt-3 text-lg font-semibold text-ink">
        Is this issue actually fixed?
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-soft">
        The assigned authority marked this complaint as resolved
        {resolutionNote ? `: "${resolutionNote}"` : "."} Please confirm whether the problem is
        fixed at your location.
      </p>

      {authorityPhotos.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
            Authority completion photo(s)
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {authorityPhotos.map((src, idx) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={idx}
                src={src}
                alt={`Authority completion ${idx + 1}`}
                className="h-24 w-24 rounded-xl border border-hairline object-cover"
              />
            ))}
          </div>
        </div>
      )}

      <div className="mt-4">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-hairline bg-paper px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-plum">
          <CameraIcon className="h-4 w-4 text-plum" />
          {photo ? "Change verification photo" : "Upload verification photo (optional)"}
          <input type="file" accept="image/*" className="sr-only" onChange={handleFile} />
        </label>
        {photo && (
          <div className="relative mt-2 inline-block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo}
              alt="Citizen verification"
              className="h-20 w-20 rounded-xl border border-hairline object-cover"
            />
            <button
              type="button"
              onClick={() => setPhoto(null)}
              aria-label="Remove verification photo"
              className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white"
            >
              <CloseIcon className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {decisionMode && (
        <div className="mt-4">
          <label htmlFor="dispute-note" className="text-xs font-semibold text-ink">
            {decisionMode === "partially_resolved"
              ? "What part is still unfinished?"
              : decisionMode === "evidence_mismatch"
                ? "Why does the uploaded photo not match your issue?"
                : "What is still unresolved?"}
          </label>
          <textarea
            id="dispute-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder="Describe what you observed on the ground..."
            className="mt-1.5 w-full rounded-xl border border-rose-300 bg-paper p-3 text-sm text-ink focus:border-rose-500 focus:outline-none"
          />
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </p>
      )}
      {doneMsg && (
        <p role="status" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
          {doneMsg}
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-2.5">
        <button
          type="button"
          disabled={submitting}
          onClick={() => void submitDecision("verified")}
          className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
        >
          <CheckIcon className="h-4 w-4" />
          Yes, Resolved
        </button>

        {!decisionMode ? (
          <>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setDecisionMode("partially_resolved")}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-paper px-4 py-2.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-50 disabled:opacity-50"
            >
              Partially Resolved
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setDecisionMode("evidence_mismatch")}
              className="inline-flex items-center gap-1.5 rounded-full border border-orange-300 bg-paper px-4 py-2.5 text-xs font-semibold text-orange-800 transition hover:bg-orange-50 disabled:opacity-50"
            >
              Evidence Does Not Match
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setDecisionMode("disputed")}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-paper px-4 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
            >
              <CloseIcon className="h-3.5 w-3.5" />
              No, Still Exists
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitDecision(decisionMode)}
              className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
            >
              Submit Feedback &amp; Reopen
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setDecisionMode(null)}
              className="inline-flex items-center rounded-full border border-hairline bg-paper px-4 py-2.5 text-xs font-semibold text-ink-soft"
            >
              Cancel
            </button>
          </>
        )}
      </div>
    </section>
  );
}
