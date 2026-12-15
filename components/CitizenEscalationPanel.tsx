"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MicIcon, ShieldIcon, VolumeIcon } from "@/components/Icons";
import { useLanguage } from "@/components/LanguageProvider";
import { formatDateTime } from "@/lib/labels";
import type { EscalationRecord, Language, Status } from "@/lib/types";

const LOCALES: Record<Language, string> = {
  mr: "mr-IN",
  hi: "hi-IN",
  hg: "en-IN",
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

export function CitizenEscalationPanel({
  complaintId,
  status,
  escalationLevel,
  currentAuthority,
  previousAuthority,
  escalationReason,
  escalatedAt,
  deadlineAt,
  nextActionRequired,
  escalations,
}: {
  complaintId: string;
  status: Status;
  escalationLevel: number;
  currentAuthority: string | null;
  previousAuthority: string | null;
  escalationReason: string | null;
  escalatedAt: string | null;
  deadlineAt: string | null;
  nextActionRequired: string | null;
  escalations: EscalationRecord[];
}) {
  const router = useRouter();
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [listening, setListening] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const recRef = useRef<SpeechRec | null>(null);

  const canEscalate = status !== "resolved" && escalationLevel < 2;

  function speakPhrase(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const targetLang = LOCALES[lang];
    u.lang = targetLang;
    u.rate = 0.95;
    u.pitch = 1.05;
    const voices = window.speechSynthesis.getVoices();
    const femaleHint = /female|woman|heera|lekha|kalpana|swara|neerja|aditi|raveena|priya|google हिन्दी|natural/i;
    const femaleVoice =
      voices.find((v) => v.lang === targetLang && femaleHint.test(v.name)) ||
      voices.find((v) => v.lang.startsWith(targetLang.split("-")[0]) && femaleHint.test(v.name));
    if (femaleVoice) u.voice = femaleVoice;
    window.speechSynthesis.speak(u);
  }

  function toggleVoiceReason() {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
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
      let transcript = reason.trim() ? `${reason.trim()} ` : "";
      rec.onresult = (e) => {
        let fin = "";
        let interim = "";
        for (let i = 0; i < e.results.length; i += 1) {
          const r = e.results[i];
          if (r.isFinal) fin += `${r[0].transcript} `;
          else interim += r[0].transcript;
        }
        transcript = `${fin}${interim}`.replace(/\s+/g, " ").trim();
        setReason(transcript);
      };
      rec.onerror = () => {
        setListening(false);
        setError("Could not hear clearly. Please speak again or type below.");
      };
      rec.onend = () => {
        setListening(false);
        if (transcript.trim().length >= 5) {
          speakPhrase(`${transcript}. Tap Confirm and Send to Higher Officer if this is right.`);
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (reason.trim().length < 5) {
      setError("Please speak or write a short reason (at least 5 characters).");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/complaints/${complaintId}/escalate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not send to higher officer.");
        return;
      }
      setSuccess("Your complaint has been sent to a higher officer for action.");
      setOpen(false);
      setReason("");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
            <ShieldIcon className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-navy">
              Authority Accountability &amp; Escalation
            </h2>
            <p className="mt-0.5 text-xs text-ink-soft">
              Current officer:{" "}
              <span className="font-semibold text-navy">
                {currentAuthority || "Level 2 · Ward Officer"}
              </span>
            </p>
          </div>
        </div>

        {canEscalate && !open && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-lg bg-[#B7791F] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#966216]"
          >
            Send to Higher Officer
          </button>
        )}
      </div>

      {success && (
        <div className="mt-3 rounded-xl border border-teal/30 bg-teal-soft px-3.5 py-2.5 text-xs font-medium text-navy">
          {success}
        </div>
      )}

      {(escalationLevel > 0 || escalations.length > 0) && (
        <div className="mt-4 space-y-2 rounded-xl border border-[#E8D5A7] bg-[#FDF6E7] p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-navy">
              Sent to Higher Officer (Level {escalationLevel})
            </span>
            {escalatedAt && (
              <span className="text-ink-soft">{formatDateTime(escalatedAt)}</span>
            )}
          </div>
          {previousAuthority && (
            <p className="text-ink-soft">
              Previous officer: <span className="font-medium text-navy">{previousAuthority}</span>
            </p>
          )}
          {escalationReason && (
            <p className="text-ink-soft">
              Reason: <span className="font-medium text-navy">{escalationReason}</span>
            </p>
          )}
          {nextActionRequired && (
            <p className="text-ink-soft">
              Next step: <span className="font-medium text-navy">{nextActionRequired}</span>
            </p>
          )}
          {deadlineAt && (
            <p className="text-ink-soft">
              Current deadline: <span className="font-medium text-navy">{formatDateTime(deadlineAt)}</span>
            </p>
          )}
        </div>
      )}

      {open && (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-t border-hairline pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-navy">
              Speak or write why you are sending this to a higher officer
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleVoiceReason}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white ${
                  listening ? "bg-[#B83A3A]" : "bg-teal hover:bg-teal-deep"
                }`}
              >
                <MicIcon className="h-4 w-4" />
                <span>{listening ? "Stop speaking" : "Speak reason"}</span>
              </button>
              {reason.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => speakPhrase(reason)}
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
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Speak or type: Nobody came to check the site, or the work is still incomplete."
            className="w-full rounded-xl border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-teal focus:outline-none"
          />

          {error && <p className="text-xs font-medium text-[#B83A3A]">{error}</p>}

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary px-4 py-2 text-xs disabled:opacity-60"
            >
              {submitting ? "Sending..." : "Confirm & Send to Higher Officer"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
              className="btn-secondary px-4 py-2 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
