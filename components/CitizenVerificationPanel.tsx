"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CameraIcon, CheckIcon, CloseIcon, MicIcon, ShieldIcon, VolumeIcon } from "@/components/Icons";
import { useLanguage } from "@/components/LanguageProvider";
import { ReadAloudButton } from "@/components/ReadAloudButton";
import type { Language, Status, VerificationStatus } from "@/lib/types";

const LOCALES: Record<Language, string> = {
  mr: "mr-IN",
  hi: "hi-IN",
  hg: "hi-IN",
  en: "en-IN",
};

type SpeechRec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: { length: number; [i: number]: { isFinal: boolean; 0: { transcript: string } } } }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRec;
  webkitSpeechRecognition?: new () => SpeechRec;
};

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
  const { lang } = useLanguage();
  const [notFixedOpen, setNotFixedOpen] = useState(false);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const recRef = useRef<SpeechRec | null>(null);

  if (status !== "awaiting_verification" && verificationStatus !== "pending") {
    return null;
  }

  function speakPhrase(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LOCALES[lang];
    u.rate = 0.94;
    window.speechSynthesis.speak(u);
  }

  function toggleVoiceDispute() {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    setError(null);
    const sw = window as SpeechWindow;
    const Ctor = sw.SpeechRecognition || sw.webkitSpeechRecognition;
    if (!Ctor) {
      setError("Voice input is not supported in this browser. Please type your reason below.");
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = LOCALES[lang];
      rec.continuous = true;
      rec.interimResults = true;
      let transcript = note.trim() ? `${note.trim()} ` : "";
      rec.onresult = (e) => {
        let fin = "";
        let interim = "";
        for (let i = 0; i < e.results.length; i += 1) {
          const r = e.results[i];
          if (r.isFinal) fin += `${r[0].transcript} `;
          else interim += r[0].transcript;
        }
        transcript = `${fin}${interim}`.replace(/\s+/g, " ").trim();
        setNote(transcript);
      };
      rec.onerror = () => {
        setListening(false);
        setError("Could not hear clearly. Please speak again or type below.");
      };
      rec.onend = () => {
        setListening(false);
        if (transcript.trim().length >= 4) {
          speakPhrase(`${transcript}. If this is correct, tap Send to Higher Officer.`);
        }
      };
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setError("Could not start microphone.");
    }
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

  async function submitDecision(decision: "verified" | "disputed") {
    if (decision === "disputed" && note.trim().length < 4) {
      setError("Please speak or write what is still not fixed.");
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
          ? "Thank you! You confirmed the problem is fixed."
          : "Your report has been sent to a higher officer for action.",
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit verification.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card border-2 border-[#F3CFA6] bg-[#FEF3E6]/60 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-[#9C4E12] px-3 py-1 text-xs font-semibold text-white">
          <ShieldIcon className="h-3.5 w-3.5" />
          Please check if it is fixed
        </span>
        <ReadAloudButton
          text={`The team says the work is finished${resolutionNote ? `: ${resolutionNote}` : ""}. Please check if the problem is fixed. Tap Yes it is fixed, or No it is still not fixed.`}
          lang={lang}
          label="Listen"
        />
      </div>

      <h2 className="mt-3 font-display text-lg font-bold text-navy">
        The team says the work is finished. Is it actually fixed?
      </h2>
      {resolutionNote && (
        <p className="mt-1 text-sm text-ink-soft">
          Team note: &ldquo;{resolutionNote}&rdquo;
        </p>
      )}

      {authorityPhotos.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
            Completion photo(s) from team
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {authorityPhotos.map((src, idx) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={idx}
                src={src}
                alt={`Team completion ${idx + 1}`}
                className="h-24 w-24 rounded-lg border border-hairline object-cover"
              />
            ))}
          </div>
        </div>
      )}

      {doneMsg ? (
        <div className="mt-4 rounded-xl border border-teal/30 bg-teal-soft p-4 text-sm font-semibold text-navy">
          {doneMsg}
        </div>
      ) : !notFixedOpen ? (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-hairline bg-paper px-3.5 py-2 text-xs font-semibold text-navy hover:border-teal">
              <CameraIcon className="h-4 w-4 text-teal" />
              <span>{photo ? "Change verification photo" : "Add verification photo (optional)"}</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleFile} />
            </label>
            {photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt="Verification proof" className="h-12 w-12 rounded-lg border border-hairline object-cover" />
            )}
          </div>
          {error && <p className="text-xs font-medium text-[#B83A3A]">{error}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitDecision("verified")}
              className="btn-primary py-3.5 text-sm"
            >
              <CheckIcon className="h-5 w-5" />
              <span>Yes, it is fixed</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setNotFixedOpen(true)}
              className="flex items-center justify-center gap-2 rounded-lg border-2 border-[#B83A3A] bg-paper py-3.5 text-sm font-semibold text-[#B83A3A] transition hover:bg-[#FBEAEA]"
            >
              <CloseIcon className="h-5 w-5" />
              <span>No, it is still not fixed</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-4 rounded-xl border border-hairline bg-paper p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-navy">
              Tell us what is still wrong (by voice or text)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleVoiceDispute}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white ${
                  listening ? "bg-[#B83A3A]" : "bg-teal hover:bg-teal-deep"
                }`}
              >
                <MicIcon className="h-4 w-4" />
                <span>{listening ? "Stop speaking" : "Speak reason"}</span>
              </button>
              {note.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => speakPhrase(note)}
                  className="inline-flex items-center gap-1 rounded-lg border border-hairline px-3 py-2 text-xs font-semibold text-navy"
                >
                  <VolumeIcon className="h-3.5 w-3.5 text-teal" />
                  <span>Listen</span>
                </button>
              )}
            </div>
          </div>

          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Speak or write why the problem is still not fixed..."
            className="w-full rounded-lg border border-hairline bg-cream/50 p-3 text-sm text-ink focus:border-teal focus:bg-paper focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-hairline bg-cream px-3.5 py-2 text-xs font-semibold text-navy hover:border-teal">
              <CameraIcon className="h-4 w-4 text-teal" />
              <span>{photo ? "Change photo" : "Add photo proof (optional)"}</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleFile} />
            </label>
            {photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt="Dispute proof" className="h-12 w-12 rounded-lg object-cover" />
            )}
          </div>

          {error && <p className="text-xs font-medium text-[#B83A3A]">{error}</p>}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitDecision("disputed")}
              className="rounded-lg bg-[#B83A3A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#9A2C2C] disabled:opacity-50"
            >
              {submitting ? "Sending..." : "Send Dispute to Higher Officer"}
            </button>
            <button
              type="button"
              onClick={() => {
                setNotFixedOpen(false);
                setError(null);
              }}
              className="btn-secondary px-4 py-2.5 text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
