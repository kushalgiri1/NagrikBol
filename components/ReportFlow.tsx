"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CameraIcon,
  CategoryIcon,
  CheckIcon,
  ClockIcon,
  CloseIcon,
  CopyIcon,
  MailIcon,
  MicIcon,
  PinIcon,
  ShieldIcon,
  SparkIcon,
  TypeIcon,
  VolumeIcon,
} from "@/components/Icons";
import { useLanguage } from "@/components/LanguageProvider";
import { missingFields } from "@/lib/extract";
import { CATEGORY_OPTIONS, REPORT_COPY, URGENCY_OPTIONS, VOICE_ASSISTANT_COPY } from "@/lib/i18n";
import { readStoredLanguage, storeLanguage } from "@/lib/lang-preference";
import { CATEGORY_LABELS, LANGUAGE_LABELS, URGENCY_LABELS } from "@/lib/labels";
import { CATEGORY_SLA } from "@/lib/sla";
import {
  clearLocalDraft,
  enqueuePendingComplaint,
  listPendingComplaints,
  removePendingComplaint,
} from "@/lib/offline-queue";
import type { Category, Extracted, FieldKey, Language, Urgency } from "@/lib/types";

type Stage = "language" | "speak" | "review" | "summary" | "success";
type Mode = "voice" | "text";

const LOCALES: Record<Language, string> = {
  mr: "mr-IN",
  hi: "hi-IN",
  hg: "en-IN",
  en: "en-IN",
};

const LANGUAGE_SAMPLES: Record<Language, { native: string; english: string; sample: string }> = {
  mr: {
    native: "मराठी",
    english: "Marathi",
    sample: "खड्डा, कचरा, पाणी गळती…",
  },
  hi: {
    native: "हिन्दी",
    english: "Hindi",
    sample: "गड्ढा, कूड़ा, पानी लीक…",
  },
  hg: {
    native: "Hinglish",
    english: "Hindi + English",
    sample: "Khadda, kachra, paani leak…",
  },
  en: {
    native: "English",
    english: "Indian English",
    sample: "Pothole, garbage, water leak…",
  },
};

type RecognitionAlternative = { transcript: string; confidence?: number };
type RecognitionResult = { isFinal: boolean; [index: number]: RecognitionAlternative; length: number };
type RecognitionEvent = {
  resultIndex: number;
  results: { length: number; [index: number]: RecognitionResult };
};
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

type Photo = { id: string; dataUrl: string };

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the file"));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Could not open the image"));
      image.onload = () => {
        const max = 1280;
        const scale = Math.min(1, max / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ReportFlow({
  initialMode = "voice",
  initialLanguage,
}: {
  initialMode?: Mode;
  initialLanguage?: Language;
}) {
  const { lang: globalLang, hasSelected, setLang: setGlobalLang } = useLanguage();
  const [lang, setLang] = useState<Language>(initialLanguage ?? globalLang ?? "mr");
  const [stage, setStage] = useState<Stage>(
    initialLanguage || hasSelected ? "speak" : "language",
  );

  useEffect(() => {
    if (hasSelected && stage === "language" && !initialLanguage) {
      setLang(globalLang);
      setStage("speak");
    }
  }, [hasSelected, globalLang, initialLanguage, stage]);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [awaitingReadBack, setAwaitingReadBack] = useState(false);
  const [listeningCmd, setListeningCmd] = useState(false);
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [srSupported, setSrSupported] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [extracted, setExtracted] = useState<Extracted | null>(null);
  const [editing, setEditing] = useState<FieldKey | null>(null);
  const [draft, setDraft] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [email, setEmail] = useState("");
  const [emailStatus, setEmailStatus] = useState<{
    status: "queued" | "sent" | "failed";
    error: string | null;
  } | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [ttsSupported, setTtsSupported] = useState(false);
  const [offlineState, setOfflineState] = useState<
    "idle" | "saved_locally" | "waiting_for_network" | "submitted" | "failed"
  >("idle");

  const t = REPORT_COPY[lang];
  const v = VOICE_ASSISTANT_COPY[lang];
  const recognitionRef = useRef<Recognition | null>(null);
  const cmdRecognitionRef = useRef<Recognition | null>(null);
  const baseTextRef = useRef("");
  const idempKeyRef = useRef<string>(
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  );

  function speakText(phrase: string, language: Language = lang) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(phrase);
      const targetLang = LOCALES[language];
      utterance.lang = targetLang;
      utterance.rate = 0.95;
      utterance.pitch = 1.05;
      const voices = window.speechSynthesis.getVoices();
      const femaleHint = /female|woman|heera|lekha|kalpana|swara|neerja|aditi|raveena|priya|google हिन्दी|natural/i;
      const langPrefix = targetLang.split("-")[0];
      const femaleVoice =
        voices.find((v) => v.lang === targetLang && femaleHint.test(v.name)) ||
        voices.find((v) => v.lang.startsWith(langPrefix) && femaleHint.test(v.name)) ||
        voices.find((v) => v.lang === targetLang) ||
        voices.find((v) => v.lang.startsWith(langPrefix));
      if (femaleVoice) utterance.voice = femaleVoice;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore TTS errors on unsupported devices
    }
  }

  useEffect(() => {
    if (initialLanguage) {
      storeLanguage(initialLanguage);
      return;
    }
    const stored = readStoredLanguage();
    if (stored && stored !== "mr") setLang(stored);
  }, [initialLanguage]);

  useEffect(() => {
    const speechWindow = window as SpeechWindow;
    const supported = Boolean(
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition,
    );
    setSrSupported(supported);
    if (!supported) setMode("text");
    setTtsSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => {
      recognitionRef.current?.abort();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    const syncQueue = async () => {
      const pending = listPendingComplaints();
      for (const item of pending) {
        try {
          const res = await fetch("/api/complaints", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              language: item.language,
              category: item.category,
              description: item.description,
              location: item.location,
              duration: item.duration,
              urgency: item.urgency,
              photos: item.photos,
            }),
          });
          if (res.ok) removePendingComplaint(item.localId);
        } catch {
          // Keep in queue until online
        }
      }
    };
    window.addEventListener("online", syncQueue);
    return () => window.removeEventListener("online", syncQueue);
  }, []);

  useEffect(() => {
    setError(null);
  }, [lang]);

  useEffect(() => {
    if (stage !== "review" && stage !== "summary") {
      recognitionRef.current?.abort();
      setListening(false);
    }
  }, [stage]);

  function stopListening() {
    recognitionRef.current?.stop();
    setListening(false);
  }

  function startVoiceCommandListener() {
    const speechWindow = window as SpeechWindow;
    const RecognitionCtor =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!RecognitionCtor) return;
    try {
      cmdRecognitionRef.current?.abort();
      const cmdRec = new RecognitionCtor();
      cmdRec.lang = LOCALES[lang];
      cmdRec.continuous = false;
      cmdRec.interimResults = false;
      cmdRec.maxAlternatives = 1;
      cmdRec.onresult = (event) => {
        const spoken = (event.results[0]?.[0]?.transcript || "").toLowerCase().trim();
        setListeningCmd(false);
        if (!spoken) {
          setError(v.unclearSpeech);
          return;
        }
        if (/\b(yes|yeah|ok|okay|correct|submit|haan|ha|ho|sahi|barobar)\b|हाँ|हो|बरोबर|सही/i.test(spoken)) {
          setAwaitingReadBack(false);
          void readComplaint();
        } else if (/\b(no|change|again|retry|nahi|nako)\b|नहीं|नाही|पुन्हा|दोबारा/i.test(spoken)) {
          setAwaitingReadBack(false);
          setText("");
          startListening();
        } else if (/\b(repeat|listen|sunao)\b|पुन्हा सांगा|दोहराएं/i.test(spoken)) {
          speakText(`${text}. ${v.readBackQuestion}`, lang);
        } else {
          setError(v.unclearSpeech);
          if (autoSpeak) speakText(v.unclearSpeech, lang);
        }
      };
      cmdRec.onerror = () => setListeningCmd(false);
      cmdRec.onend = () => setListeningCmd(false);
      cmdRecognitionRef.current = cmdRec;
      setListeningCmd(true);
      cmdRec.start();
    } catch {
      setListeningCmd(false);
    }
  }

  function startListening() {
    if (listening) {
      stopListening();
      return;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    cmdRecognitionRef.current?.abort();
    setListeningCmd(false);
    setError(null);
    setAwaitingReadBack(false);
    const speechWindow = window as SpeechWindow;
    const RecognitionCtor =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setSrSupported(false);
      setMode("text");
      setError(t.unsupportedBody);
      return;
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = LOCALES[lang];
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;
      baseTextRef.current = text.trim() ? `${text.trim()} ` : "";
      let latestTranscript = text.trim();

      const civicBoostRe =
        /\b(hole|pothole|road|garbage|trash|water|leak|drain|gutter|streetlight|light|broken|wire)\b|गड्ढा|खड्डा|कचरा|पानी|नाली|स्ट्रीट|होल/i;

      const pickBestTranscript = (res: RecognitionResult): string => {
        let best = res[0]?.transcript ?? "";
        if (civicBoostRe.test(best)) return best;
        for (let a = 1; a < Math.min(res.length, 3); a += 1) {
          const alt = res[a]?.transcript ?? "";
          if (alt && civicBoostRe.test(alt)) return alt;
        }
        return best;
      };

      recognition.onresult = (event) => {
        let finalText = "";
        let interim = "";
        for (let index = 0; index < event.results.length; index += 1) {
          const result = event.results[index];
          if (!result) continue;
          const chosen = pickBestTranscript(result);
          if (result.isFinal) finalText += `${chosen} `;
          else interim += chosen;
        }
        latestTranscript = `${baseTextRef.current}${finalText}${interim}`.replace(/\s+/g, " ").trim();
        setText(latestTranscript);
      };

      recognition.onerror = (event) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setError(t.micDenied);
        } else if (event.error === "no-speech") {
          setError(t.noSpeech);
        } else if (event.error !== "aborted") {
          setError(t.listenError);
        }
        setListening(false);
      };

      recognition.onend = () => {
        setListening(false);
        if (latestTranscript.trim().length >= 3) {
          setAwaitingReadBack(true);
          if (autoSpeak) {
            speakText(`${latestTranscript}. ${v.readBackQuestion}`, lang);
          }
        } else if (mode === "voice") {
          setError(v.unclearSpeech);
        }
      };
      recognitionRef.current = recognition;
      recognition.start();
      setMode("voice");
      setListening(true);
    } catch {
      setError(t.listenError);
      setListening(false);
    }
  }

  async function readComplaint() {
    if (text.trim().length < 3) return;
    stopListening();
    setAwaitingReadBack(false);
    setReading(true);
    setError(null);
    try {
      const response = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim(), language: lang }),
      });
      if (!response.ok) throw new Error("extract failed");
      const readingResult = (await response.json()) as Extracted;
      if (selectedCategory && !readingResult.category) {
        readingResult.category = selectedCategory;
      }
      if (!readingResult.urgency) {
        readingResult.urgency = "medium";
      }
      readingResult.missing = missingFields(readingResult);
      setExtracted(readingResult);
      setStage("review");
      if (autoSpeak && readingResult.missing.length > 0) {
        const firstMissing = readingResult.missing[0];
        const question =
          firstMissing === "category"
            ? t.needCategory
            : firstMissing === "location"
              ? t.needLocation
              : firstMissing === "duration"
                ? t.needDuration
                : firstMissing === "urgency"
                  ? t.needUrgency
                  : t.needDescription;
        speakText(question, lang);
      }
    } catch {
      setError(t.extractError);
    } finally {
      setReading(false);
    }
  }

  function patchExtraction(patch: Partial<Extracted>) {
    setExtracted((previous) => {
      if (!previous) return previous;
      const next = { ...previous, ...patch };
      return { ...next, missing: missingFields(next) };
    });
  }

  function beginEdit(field: FieldKey) {
    if (!extracted) return;
    setEditing(field);
    const value = extracted[field];
    setDraft(value ? String(value) : "");
  }

  function commitEdit() {
    if (!editing || !extracted) return;
    const value = draft.trim();
    if (editing === "category") {
      patchExtraction({ category: (value || null) as Category | null });
    } else if (editing === "urgency") {
      patchExtraction({ urgency: (value || null) as Urgency | null });
    } else if (editing === "description") {
      patchExtraction({ description: value || null });
    } else if (editing === "location") {
      patchExtraction({ location: value || null });
    } else {
      patchExtraction({ duration: value || null });
    }
    setEditing(null);
  }

  async function handlePhotos(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    setPhotoError(null);
    if (photos.length + files.length > 3) {
      setPhotoError(t.photoLimit);
      return;
    }
    try {
      const encoded = await Promise.all(files.slice(0, 3 - photos.length).map(compressImage));
      setPhotos((previous) => [
        ...previous,
        ...encoded.map((dataUrl) => ({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          dataUrl,
        })),
      ]);
    } catch {
      setPhotoError(t.photoFailed);
    }
  }

  async function submitComplaint() {
    if (!extracted || !extracted.category || !extracted.urgency) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: lang,
          category: extracted.category,
          description: extracted.description,
          location: extracted.location,
          duration: extracted.duration,
          urgency: extracted.urgency,
          photos: photos.map((photo) => photo.dataUrl),
          email: email.trim() || undefined,
          idempotency_key: idempKeyRef.current,
        }),
      });
      const raw = await response.text();
      let data: {
        complaint?: { id: string };
        emailDelivery?: { status: "queued" | "sent" | "failed"; error: string | null } | null;
        error?: string;
      } = {};
      if (raw) {
        try {
          data = JSON.parse(raw) as typeof data;
        } catch {
          data = {};
        }
      }
      if (!response.ok || !data.complaint) {
        throw new Error(data.error || `Submission failed (HTTP ${response.status})`);
      }
      setReference(data.complaint.id);
      setEmailStatus(data.emailDelivery ?? null);
      setConfirmed(false);
      setOfflineState("submitted");
      clearLocalDraft();
      setStage("success");
    } catch (submitError) {
      const isOffline = typeof navigator !== "undefined" && !navigator.onLine;
      if (isOffline) {
        enqueuePendingComplaint({
          localId: `LOCAL-${Date.now()}`,
          language: lang,
          category: extracted.category,
          description: extracted.description ?? "",
          location: extracted.location ?? "",
          duration: extracted.duration ?? "",
          urgency: extracted.urgency,
          photos: photos.map((p) => p.dataUrl),
          state: "waiting_for_network",
          updatedAt: new Date().toISOString(),
        });
        setOfflineState("waiting_for_network");
        setError("You appear to be offline. Saved locally — waiting for network to submit.");
      } else {
        setOfflineState("failed");
        setError(submitError instanceof Error ? submitError.message : "Submission failed");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function copyReference() {
    if (!reference) return;
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  function resetFlow() {
    setStage("speak");
    setText("");
    setExtracted(null);
    setPhotos([]);
    setConfirmed(false);
    setReference(null);
    setError(null);
    setEditing(null);
    setMode(srSupported ? "voice" : "text");
    setCopied(false);
    idempKeyRef.current =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  const stepIndex = stage === "speak" ? 0 : stage === "review" ? 1 : stage === "summary" ? 2 : 2;
  const steps = [t.stepSpeak, t.stepReview, t.stepConfirm];
  const missing = extracted?.missing ?? [];
  const showSteps = stage !== "language" && stage !== "success";

  const fieldMeta: Array<{ key: FieldKey; label: string; icon: React.ReactNode }> = [
    { key: "category", label: t.categoryLabel, icon: <CategoryIcon category={extracted?.category ?? "other"} className="h-4 w-4" /> },
    { key: "description", label: t.descriptionLabel, icon: <SparkIcon className="h-4 w-4" /> },
    { key: "location", label: t.locationLabel, icon: <PinIcon className="h-4 w-4" /> },
    { key: "duration", label: t.durationLabel, icon: <ClockIcon className="h-4 w-4" /> },
    { key: "urgency", label: t.urgencyLabel, icon: <ShieldIcon className="h-4 w-4" /> },
  ];

  function fieldValue(field: FieldKey): string | null {
    if (!extracted) return null;
    if (field === "category") {
      return extracted.category ? CATEGORY_LABELS[lang][extracted.category] : null;
    }
    if (field === "urgency") {
      return extracted.urgency ? URGENCY_LABELS[lang][extracted.urgency] : null;
    }
    return extracted[field];
  }

  function patchMissing(field: FieldKey, value: string) {
    if (!value) return;
    if (field === "category") patchExtraction({ category: value as Category });
    else if (field === "urgency") patchExtraction({ urgency: value as Urgency });
    else if (field === "location") patchExtraction({ location: value });
    else if (field === "duration") patchExtraction({ duration: value });
    else if (field === "description") patchExtraction({ description: value });
    setEditing(null);
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-24 pt-6 sm:px-6 sm:pt-10">
      <div className="flex items-center justify-between gap-3">
        <Link
          href={stage === "language" ? "/" : "/dashboard"}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft transition hover:text-ink"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          {stage === "language" ? "Home" : t.goDashboard}
        </Link>
        {stage !== "language" && stage !== "success" && (
          <div className="flex items-center gap-2">
            {ttsSupported && (
              <button
                type="button"
                onClick={() => {
                  const next = !autoSpeak;
                  setAutoSpeak(next);
                  if (!next && "speechSynthesis" in window) {
                    window.speechSynthesis.cancel();
                  }
                }}
                aria-pressed={autoSpeak}
                className={`pill inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold transition ${
                  autoSpeak
                    ? "border-plum/40 bg-plum-soft text-plum"
                    : "border-hairline bg-paper text-ink-faint hover:text-ink"
                }`}
              >
                <VolumeIcon className="h-3.5 w-3.5" />
                {autoSpeak ? "Voice guide: ON" : "Voice guide: OFF"}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                stopListening();
                setStage("language");
              }}
              className="pill border border-hairline bg-paper px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:text-ink"
            >
              {LANGUAGE_LABELS[lang]} · {t.back}
            </button>
          </div>
        )}
      </div>

      {showSteps && (
        <ol className="mt-6 flex items-center gap-2" aria-label="Reporting progress">
          {steps.map((label, index) => {
            const active = index === stepIndex;
            const done = index < stepIndex;
            return (
              <li key={label} className="flex flex-1 items-center gap-2">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[0.68rem] font-bold ${
                    done
                      ? "bg-emerald-600 text-white"
                      : active
                        ? "bg-plum text-white"
                        : "bg-cream-deep text-ink-faint"
                  }`}
                  aria-current={active ? "step" : undefined}
                >
                  {done ? <CheckIcon className="h-3.5 w-3.5" /> : index + 1}
                </span>
                <span
                  className={`hidden text-xs font-semibold sm:inline ${
                    active ? "text-ink" : "text-ink-faint"
                  }`}
                >
                  {label}
                </span>
                {index < steps.length - 1 && (
                  <span
                    className={`h-[2px] flex-1 rounded-full ${
                      done ? "bg-emerald-500/70" : "bg-hairline"
                    }`}
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })}
        </ol>
      )}

      <div className={stage === "success" ? "mt-6" : "mt-5"}>
        {/* LANGUAGE ------------------------------------------------------- */}
        {stage === "language" && (
          <section className="card overflow-hidden">
            <div className="border-b border-hairline bg-gradient-to-br from-plum-soft/70 via-paper to-paper p-6 sm:p-8">
              <span className="pill inline-flex items-center gap-1.5 bg-white/70 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-plum">
                <MicIcon className="h-3.5 w-3.5" /> Step 1
              </span>
              <h1 className="mt-3 font-serif text-3xl tracking-tight text-ink sm:text-4xl">
                {t.languageTitle}
              </h1>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
                {t.languageSubtitle}
              </p>
            </div>

            <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6">
              {(["mr", "hi", "hg", "en"] as Language[]).map((language) => (
                <button
                  key={language}
                  type="button"
                  onClick={() => {
                    setLang(language);
                    storeLanguage(language);
                    setStage("speak");
                  }}
                  className="group flex flex-col items-start gap-1 rounded-2xl border border-hairline bg-paper p-5 text-left transition hover:-translate-y-0.5 hover:border-plum/40 hover:shadow-[0_18px_34px_-28px_rgba(107,70,255,0.7)]"
                >
                  <span className="text-2xl font-semibold tracking-tight text-ink">
                    {LANGUAGE_SAMPLES[language].native}
                  </span>
                  <span className="text-xs font-medium uppercase tracking-[0.12em] text-ink-faint">
                    {LANGUAGE_SAMPLES[language].english}
                  </span>
                  <span className="mt-3 text-xs leading-relaxed text-ink-soft">
                    {LANGUAGE_SAMPLES[language].sample}
                  </span>
                  <span className="mt-4 flex h-8 w-8 items-center justify-center rounded-full bg-cream text-plum transition group-hover:bg-plum group-hover:text-white">
                    <ArrowRightIcon className="h-4 w-4" />
                  </span>
                </button>
              ))}
            </div>

            <div className="border-t border-hairline px-5 py-4 sm:px-6">
              <p className="flex items-center gap-2 text-xs text-ink-faint">
                <SparkIcon className="h-4 w-4 text-plum" />
                {t.languageNote}
              </p>
            </div>
          </section>
        )}

        {/* SPEAK ---------------------------------------------------------- */}
        {stage === "speak" && (
          <section className="card p-5 sm:p-8">
            <div className="text-center">
              <h1 className="font-serif text-3xl tracking-tight text-ink sm:text-4xl">
                {mode === "text" ? t.typeTitle : t.speakTitle}
              </h1>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
                {mode === "text" ? t.typeSubtitle : t.speakSubtitle}
              </p>
            </div>

            {srSupported === false && (
              <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
                <p className="font-semibold">{t.unsupportedTitle}</p>
                <p className="mt-1 text-[0.82rem] leading-relaxed">{t.unsupportedBody}</p>
              </div>
            )}

            <div className="mx-auto mt-6 flex w-fit rounded-full border border-hairline bg-cream p-1">
              <button
                type="button"
                onClick={() => setMode("voice")}
                disabled={srSupported === false}
                aria-pressed={mode === "voice"}
                title={srSupported === false ? t.unsupportedTitle : undefined}
                className={`pill flex items-center gap-2 px-4 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  mode === "voice" ? "bg-paper text-ink shadow-sm" : "text-ink-faint"
                }`}
              >
                <MicIcon className="h-3.5 w-3.5" /> {t.modeSpeak}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopListening();
                  setMode("text");
                }}
                aria-pressed={mode === "text"}
                className={`pill flex items-center gap-2 px-4 py-2 text-xs font-semibold transition ${
                  mode === "text" ? "bg-paper text-ink shadow-sm" : "text-ink-faint"
                }`}
              >
                <TypeIcon className="h-3.5 w-3.5" /> {t.modeText}
              </button>
            </div>

            {mode === "voice" ? (
              <div className="mt-6 flex flex-col items-center">
                {/* Visual Category Picker without requiring reading */}
                <div className="mb-6 w-full rounded-xl border border-hairline bg-cream/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-navy">{v.categoryIntro}</p>
                    {ttsSupported && (
                      <button
                        type="button"
                        onClick={() => speakText(v.categoryIntro, lang)}
                        className="inline-flex items-center gap-1 rounded-md border border-hairline bg-paper px-2.5 py-1 text-xs font-semibold text-teal hover:border-teal"
                      >
                        <VolumeIcon className="h-3.5 w-3.5" />
                        Listen
                      </button>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {CATEGORY_OPTIONS[lang].map((opt) => {
                      const active = selectedCategory === opt.value;
                      return (
                        <div
                          key={opt.value}
                          className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 transition ${
                            active
                              ? "border-teal bg-teal-soft text-navy"
                              : "border-hairline bg-paper text-ink hover:border-teal/50"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory(opt.value);
                              if (autoSpeak) speakText(v.categoryExplanations[opt.value], lang);
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-soft text-teal">
                              <CategoryIcon category={opt.value} className="h-5 w-5" />
                            </span>
                            <span className="truncate text-xs font-semibold">{opt.label}</span>
                          </button>
                          {ttsSupported && (
                            <button
                              type="button"
                              aria-label={`Listen to ${opt.label}`}
                              onClick={() => speakText(v.categoryExplanations[opt.value], lang)}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-cream/60 text-teal hover:bg-teal-soft"
                            >
                              <VolumeIcon className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="relative flex h-40 w-40 items-center justify-center">
                  {listening && (
                    <>
                      <span className="listening-ring absolute inset-0 rounded-full border border-teal/40" />
                      <span className="listening-ring absolute inset-0 rounded-full border border-teal/25" />
                    </>
                  )}
                  <button
                    type="button"
                    onClick={startListening}
                    aria-pressed={listening}
                    aria-label={listening ? t.micStop : v.speakPrompt}
                    className={`relative flex h-32 w-32 flex-col items-center justify-center gap-1 rounded-full text-white shadow-lg transition active:scale-95 ${
                      listening
                        ? "bg-[#B83A3A] hover:bg-[#9A2C2C]"
                        : "bg-teal hover:bg-teal-deep"
                    }`}
                  >
                    {listening ? <StopGlyph /> : <MicIcon className="h-10 w-10" />}
                    <span className="text-[0.7rem] font-semibold">
                      {listening ? "Stop" : v.speakPrompt}
                    </span>
                  </button>
                </div>

                <div className="mt-4 text-center" aria-live="polite">
                  <p className="text-base font-semibold text-navy">
                    {listening ? v.listeningNow : v.speakPrompt}
                  </p>
                  <p className="mt-1 text-xs text-ink-soft">
                    {listening ? t.micStop : t.micHint}
                  </p>
                </div>

                {listening && (
                  <div className="mt-4 flex h-8 items-center justify-center gap-1" aria-hidden="true">
                    {[0.4, 0.75, 1, 0.55, 0.9, 0.45, 0.8, 0.6, 0.35].map((height, index) => (
                      <span
                        key={index}
                        className="wave-bar w-1.5 rounded-full bg-teal/75"
                        style={{ height: `${height * 100}%`, animationDelay: `${index * 0.09}s` }}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-6">
                <label htmlFor="complaint-text" className="text-sm font-semibold text-ink">
                  {t.typeLabel}
                </label>
                <textarea
                  id="complaint-text"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  rows={6}
                  maxLength={2000}
                  placeholder={t.typePlaceholder}
                  className="mt-2 w-full resize-y rounded-2xl border border-hairline bg-cream/50 p-4 text-[0.95rem] leading-relaxed text-ink placeholder:text-ink-faint/70 focus:border-plum/50 focus:bg-paper focus:outline-none"
                />
                <div className="mt-1.5 flex items-center justify-between text-xs text-ink-faint">
                  <span>{t.languageNote}</span>
                  <span>{text.length}/2000</span>
                </div>

                <div className="mt-4">
                  <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                    {t.exampleHeading}
                  </p>
                  <div className="mt-2 space-y-2">
                    {t.examples.map((example) => (
                      <button
                        key={example}
                        type="button"
                        onClick={() => setText(example)}
                        className="flex w-full items-start gap-2 rounded-xl border border-hairline bg-paper px-3.5 py-2.5 text-left text-xs leading-relaxed text-ink-soft transition hover:border-plum/40 hover:bg-plum-soft/30 hover:text-ink"
                      >
                        <SparkIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-plum" />
                        <span>{example}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {mode === "voice" && srSupported !== false && text.trim().length > 0 && (
              <div className="mt-6 rounded-xl border-2 border-teal/40 bg-teal-soft/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-teal">
                    {v.readBackQuestion}
                  </p>
                  <div className="flex items-center gap-2">
                    {ttsSupported && (
                      <button
                        type="button"
                        onClick={() => speakText(`${text}. ${v.readBackQuestion}`, lang)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-paper px-3 py-1.5 text-xs font-semibold text-navy hover:border-teal"
                      >
                        <VolumeIcon className="h-3.5 w-3.5 text-teal" />
                        {v.replayBtn}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setMode("text")}
                      className="text-xs font-semibold text-teal hover:underline"
                    >
                      {t.edit}
                    </button>
                  </div>
                </div>
                <p
                  className="mt-2.5 rounded-lg border border-hairline bg-paper p-3.5 text-sm leading-relaxed text-navy"
                  aria-live="polite"
                >
                  {text}
                </p>

                {awaitingReadBack && (
                  <div className="mt-3 space-y-2.5">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => void readComplaint()}
                        className="btn-primary py-3 text-sm"
                      >
                        <CheckIcon className="h-4 w-4" />
                        {v.yesSubmit}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAwaitingReadBack(false);
                          setText("");
                          startListening();
                        }}
                        className="btn-secondary py-3 text-sm"
                      >
                        <MicIcon className="h-4 w-4 text-[#B83A3A]" />
                        {v.noSpeakAgain}
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[0.72rem] text-ink-soft">{v.voiceCommandHint}</span>
                      <button
                        type="button"
                        onClick={startVoiceCommandListener}
                        disabled={listeningCmd}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-teal/40 bg-paper px-3 py-1.5 text-xs font-semibold text-teal"
                      >
                        <MicIcon className="h-3.5 w-3.5" />
                        {listeningCmd ? v.listeningNow : "Answer by Voice"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {mode === "voice" && srSupported !== false && text.trim().length === 0 && (
              <div className="mt-6 text-center">
                <button
                  type="button"
                  onClick={() => setMode("text")}
                  className="text-sm font-semibold text-plum hover:underline"
                >
                  {t.typeInstead}
                </button>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                {error}
              </p>
            )}

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => {
                  stopListening();
                  setText("");
                }}
                disabled={!text}
                className="text-sm font-semibold text-ink-faint transition hover:text-ink disabled:opacity-40"
              >
                {t.clear}
              </button>
              <button
                type="button"
                onClick={readComplaint}
                disabled={text.trim().length < 3 || reading}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-cream transition hover:bg-[#16264f] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {reading ? (
                  <>
                    <span className="spin h-4 w-4 rounded-full border-2 border-cream/40 border-t-cream" />
                    {t.reading}
                  </>
                ) : (
                  <>
                    {t.continue}
                    <ArrowRightIcon className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </section>
        )}

        {/* REVIEW --------------------------------------------------------- */}
        {stage === "review" && extracted && (
          <section className="card p-5 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="font-serif text-2xl tracking-tight text-ink sm:text-3xl">
                  {t.reviewTitle}
                </h1>
                <p className="mt-1.5 text-sm text-ink-soft">{t.reviewSubtitle}</p>
              </div>
              <span
                className={`pill inline-flex items-center gap-1.5 px-2.5 py-1 text-[0.65rem] font-semibold ${
                  extracted.source === "ai"
                    ? "bg-plum-soft text-plum"
                    : "border border-amber-200 bg-amber-50 text-amber-900"
                }`}
                title={
                  extracted.source === "ai"
                    ? "Structured by configured AI model and verified locally"
                    : "OPENAI_API_KEY not configured — using built-in deterministic multilingual extractor"
                }
              >
                <SparkIcon className="h-3.5 w-3.5" />
                {extracted.source === "ai"
                  ? "AI-assisted"
                  : "Local fallback (AI key not configured)"}
              </span>
            </div>

            <div className="mt-5 space-y-2.5">
              {fieldMeta.map((field) => {
                const value = fieldValue(field.key);
                const needsInput = !value;
                const isEditing = editing === field.key;
                const isChoice = field.key === "category" || field.key === "urgency";

                return (
                  <div
                    key={field.key}
                    className={`rounded-2xl border p-4 transition ${
                      needsInput
                        ? "border-amber-300/80 bg-amber-50/40"
                        : "border-hairline bg-cream/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                        {field.icon}
                        {field.label}
                      </div>
                      {value && !isEditing && (
                        <button
                          type="button"
                          onClick={() => beginEdit(field.key)}
                          className="text-[0.7rem] font-semibold text-plum hover:underline"
                        >
                          {t.edit}
                        </button>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="mt-2">
                        {isChoice ? (
                          <select
                            value={draft}
                            onChange={(event) => setDraft(event.target.value)}
                            className="w-full rounded-xl border border-hairline bg-paper px-3 py-2.5 text-sm text-ink focus:border-plum focus:outline-none"
                          >
                            <option value="">—</option>
                            {(field.key === "category" ? CATEGORY_OPTIONS[lang] : URGENCY_OPTIONS[lang]).map(
                              (option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ),
                            )}
                          </select>
                        ) : field.key === "description" ? (
                          <textarea
                            value={draft}
                            onChange={(event) => setDraft(event.target.value)}
                            rows={3}
                            className="w-full resize-y rounded-xl border border-hairline bg-paper px-3 py-2.5 text-sm leading-relaxed text-ink focus:border-plum focus:outline-none"
                          />
                        ) : (
                          <input
                            value={draft}
                            onChange={(event) => setDraft(event.target.value)}
                            className="w-full rounded-xl border border-hairline bg-paper px-3 py-2.5 text-sm text-ink focus:border-plum focus:outline-none"
                          />
                        )}
                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            onClick={commitEdit}
                            className="pill bg-ink px-3.5 py-1.5 text-xs font-semibold text-cream"
                          >
                            {t.save}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditing(null)}
                            className="pill border border-hairline bg-paper px-3.5 py-1.5 text-xs font-semibold text-ink-soft"
                          >
                            {t.cancel}
                          </button>
                        </div>
                      </div>
                    ) : value ? (
                      <p
                        className={`mt-1.5 text-[0.95rem] leading-relaxed text-ink ${
                          field.key === "urgency" || field.key === "category" ? "font-semibold" : ""
                        }`}
                      >
                        {value}
                      </p>
                    ) : (
                      <div className="mt-2">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium text-amber-900">
                            {field.key === "category"
                              ? t.needCategory
                              : field.key === "location"
                                ? t.needLocation
                                : field.key === "duration"
                                  ? t.needDuration
                                  : field.key === "urgency"
                                    ? t.needUrgency
                                    : t.needDescription}
                          </p>
                          {ttsSupported && (
                            <button
                              type="button"
                              onClick={() => {
                                const question =
                                  field.key === "category"
                                    ? t.needCategory
                                    : field.key === "location"
                                      ? t.needLocation
                                      : field.key === "duration"
                                        ? t.needDuration
                                        : field.key === "urgency"
                                          ? t.needUrgency
                                          : t.needDescription;
                                speakText(question, lang);
                              }}
                              aria-label="Read question aloud"
                              className="pill inline-flex shrink-0 items-center gap-1 border border-amber-300 bg-paper px-2.5 py-1 text-[0.68rem] font-semibold text-amber-900 transition hover:border-plum hover:text-plum"
                            >
                              <VolumeIcon className="h-3.5 w-3.5" />
                              Listen
                            </button>
                          )}
                        </div>

                        {field.key === "category" || field.key === "urgency" ? (
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            {(field.key === "category" ? CATEGORY_OPTIONS[lang] : URGENCY_OPTIONS[lang]).map(
                              (option) => (
                                <button
                                  key={option.value}
                                  type="button"
                                  onClick={() => patchMissing(field.key, option.value)}
                                  className="pill border border-amber-300 bg-paper px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-plum hover:bg-plum-soft"
                                >
                                  {option.label}
                                </button>
                              ),
                            )}
                          </div>
                        ) : field.key === "duration" ? (
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            {t.durationOptions.map((option) => (
                              <button
                                key={option}
                                type="button"
                                onClick={() => patchMissing("duration", option)}
                                className="pill border border-amber-300 bg-paper px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-plum hover:bg-plum-soft"
                              >
                                {option}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <InlineAnswer
                            lang={lang}
                            srSupported={srSupported}
                            placeholder={
                              field.key === "location"
                                ? t.locationPlaceholder
                                : field.key === "description"
                                  ? t.typePlaceholder
                                  : t.durationPlaceholder
                            }
                            submitLabel={t.add}
                            onSubmit={(answer) => patchMissing(field.key, answer)}
                          />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <p className="mt-4 flex items-center gap-2 text-xs text-ink-faint">
              <SparkIcon className="h-4 w-4 text-plum" />
              {t.reviewNote}
            </p>

            {/* Photos */}
            <div className="mt-7 border-t border-hairline pt-6">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-semibold text-ink">{t.addPhoto}</h2>
                <span className="text-xs text-ink-faint">{t.photoHint}</span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="group relative aspect-square overflow-hidden rounded-2xl border border-hairline bg-cream"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.dataUrl}
                      alt="Complaint photograph"
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotos((previous) => previous.filter((item) => item.id !== photo.id))}
                      aria-label={t.removePhoto}
                      className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-ink/80 text-white backdrop-blur transition hover:bg-ink"
                    >
                      <CloseIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                {photos.length < 3 && (
                  <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-hairline bg-cream/50 text-ink-faint transition hover:border-plum/40 hover:bg-plum-soft/30 hover:text-plum">
                    <CameraIcon className="h-6 w-6" />
                    <span className="text-[0.7rem] font-semibold">{t.addPhoto}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      onChange={handlePhotos}
                    />
                  </label>
                )}
              </div>
              {photoError && <p className="mt-2 text-xs text-rose-700">{photoError}</p>}
            </div>

            {error && (
              <p role="alert" className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                {error}
              </p>
            )}

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setStage("speak")}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
              >
                <ArrowLeftIcon className="h-4 w-4" /> {t.back}
              </button>
              <div className="flex flex-col items-stretch gap-2 sm:items-end">
                {missing.length > 0 && (
                  <p className="text-xs text-amber-800">{t.reviewHint}</p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (missing.length === 0) {
                      setConfirmed(false);
                      setStage("summary");
                    }
                  }}
                  disabled={missing.length > 0}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-cream transition hover:bg-[#16264f] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {t.continueToSummary}
                  <ArrowRightIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* SUMMARY -------------------------------------------------------- */}
        {stage === "summary" && extracted && extracted.category && extracted.urgency && (
          <section className="card p-5 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-navy sm:text-3xl">
                  {t.summaryTitle}
                </h1>
                <p className="mt-1.5 text-sm text-ink-soft">{t.summarySubtitle}</p>
              </div>
              {ttsSupported && (
                <button
                  type="button"
                  onClick={() => {
                    const summarySpeech = `${CATEGORY_LABELS[lang][extracted.category!]} — ${extracted.location ?? ""}. ${extracted.description ?? ""}. ${v.readBackQuestion}`;
                    speakText(summarySpeech, lang);
                  }}
                  className="btn-secondary px-4 py-2.5 text-xs"
                >
                  <VolumeIcon className="h-4 w-4 text-teal" />
                  <span>{v.reviewListen}</span>
                </button>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setStage("speak")}
                className="rounded-lg border border-hairline bg-cream px-3 py-1.5 text-xs font-semibold text-navy hover:border-teal"
              >
                {v.retryBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStage("review");
                  setEditing("location");
                }}
                className="rounded-lg border border-hairline bg-cream px-3 py-1.5 text-xs font-semibold text-navy hover:border-teal"
              >
                {v.changeLocation}
              </button>
              <button
                type="button"
                onClick={() => setStage("review")}
                className="rounded-lg border border-hairline bg-cream px-3 py-1.5 text-xs font-semibold text-navy hover:border-teal"
              >
                {v.changePhoto}
              </button>
            </div>

            <div className="mt-6 overflow-hidden rounded-2xl border border-hairline">
              <div className="flex items-center gap-3 border-b border-hairline bg-plum-soft/40 px-4 py-3.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-plum text-white">
                  <CategoryIcon category={extracted.category} className="h-4.5 w-4.5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {CATEGORY_LABELS[lang][extracted.category]}
                  </p>
                  <p className="text-[0.7rem] uppercase tracking-[0.12em] text-ink-faint">
                    {LANGUAGE_LABELS[lang]} · {URGENCY_LABELS[lang][extracted.urgency]}
                  </p>
                </div>
              </div>

              <dl className="divide-y divide-hairline bg-paper">
                <SummaryRow label={t.descriptionLabel} value={extracted.description ?? "—"} />
                <SummaryRow label={t.locationLabel} value={extracted.location ?? "—"} icon={<PinIcon className="h-4 w-4" />} />
                <SummaryRow label={t.durationLabel} value={extracted.duration ?? "—"} icon={<ClockIcon className="h-4 w-4" />} />
                <SummaryRow label={t.urgencyLabel} value={URGENCY_LABELS[lang][extracted.urgency]} icon={<ShieldIcon className="h-4 w-4" />} />
              </dl>
            </div>

            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
                {t.addPhoto}
              </p>
              {photos.length === 0 ? (
                <p className="mt-2 text-sm text-ink-faint">{t.noPhotos}</p>
              ) : (
                <div className="mt-2 flex gap-2">
                  {photos.map((photo) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={photo.id}
                      src={photo.dataUrl}
                      alt="Complaint photograph"
                      className="h-20 w-20 rounded-xl border border-hairline object-cover"
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-900">
                  <ClockIcon className="h-4 w-4 text-emerald-700" />
                  Expected resolution time (SLA)
                </div>
                <span className="pill bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
                  {CATEGORY_SLA[extracted.category].daysLabel[lang]}
                </span>
              </div>
              <p className="mt-2 text-xs font-semibold text-emerald-950">
                {CATEGORY_SLA[extracted.category].department[lang]}
              </p>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-emerald-900">
                {CATEGORY_SLA[extracted.category].howItIsFixed[lang].map((step, i) => (
                  <li key={step} className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-200/80 text-[0.65rem] font-bold text-emerald-900">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5">
              <label htmlFor="citizen-email" className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
                <MailIcon className="h-4 w-4" />
                Email for status & fix updates (optional)
              </label>
              <input
                id="citizen-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="mt-2 w-full rounded-xl border border-hairline bg-cream/50 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint/70 focus:border-plum focus:bg-paper focus:outline-none"
              />
            </div>

            <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border border-hairline bg-cream/50 p-4">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#6b46ff]"
              />
              <span>
                <span className="block text-sm font-semibold text-ink">{t.summaryCheck}</span>
                <span className="mt-0.5 block text-xs text-ink-faint">{t.summaryHint}</span>
              </span>
            </label>

            {error && (
              <p role="alert" className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                {error}
              </p>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setStage("review")}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
              >
                <ArrowLeftIcon className="h-4 w-4" /> {t.back}
              </button>
              <button
                type="button"
                onClick={submitComplaint}
                disabled={!confirmed || submitting}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-plum px-6 py-3.5 text-sm font-semibold text-white shadow-[0_18px_36px_-22px_rgba(107,70,255,0.9)] transition hover:bg-plum-deep disabled:cursor-not-allowed disabled:opacity-45"
              >
                {submitting ? (
                  <>
                    <span className="spin h-4 w-4 rounded-full border-2 border-white/40 border-t-white" />
                    {t.submitting}
                  </>
                ) : (
                  <>
                    {t.submit}
                    <CheckIcon className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>

            <p className="mt-5 border-t border-hairline pt-4 text-[0.7rem] leading-relaxed text-ink-faint">
              {t.disclaimer}
            </p>
          </section>
        )}

        {/* SUCCESS -------------------------------------------------------- */}
        {stage === "success" && (
          <section className="card rise overflow-hidden text-center">
            <div className="bg-gradient-to-b from-emerald-50 to-paper px-5 pb-7 pt-10 sm:px-8">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white shadow-[0_18px_36px_-18px_rgba(5,150,105,0.8)]">
                <CheckIcon className="h-8 w-8" />
              </span>
              <h1 className="mt-5 font-serif text-3xl tracking-tight text-ink sm:text-4xl">
                {t.successTitle}
              </h1>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
                {t.successBody}
              </p>

              <div className="mx-auto mt-6 max-w-sm rounded-2xl border border-hairline bg-paper p-4">
                <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-ink-faint">
                  {t.reference}
                </p>
                <div className="mt-1.5 flex items-center justify-center gap-3">
                  <p className="font-mono text-xl font-bold tracking-wider text-ink">{reference}</p>
                  <button
                    type="button"
                    onClick={copyReference}
                    className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-cream px-2.5 py-1.5 text-[0.68rem] font-semibold text-ink-soft transition hover:text-ink"
                  >
                    <CopyIcon className="h-3.5 w-3.5" />
                    {copied ? t.copied : t.copy}
                  </button>
                </div>
              </div>

              {ttsSupported && extracted && (
                <button
                  type="button"
                  onClick={() =>
                    speakText(
                      `${t.successTitle}. ${t.reference} ${reference}. ${
                        extracted.category
                          ? `Expected fix time: ${CATEGORY_SLA[extracted.category].daysLabel[lang]}.`
                          : ""
                      }`,
                      lang,
                    )
                  }
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-hairline bg-paper px-3.5 py-1.5 text-xs font-semibold text-ink-soft transition hover:border-plum hover:text-plum"
                >
                  <VolumeIcon className="h-3.5 w-3.5" />
                  Listen to confirmation
                </button>
              )}
            </div>

            {extracted?.category && (
              <div className="mx-5 mt-2 rounded-2xl border border-hairline bg-cream/60 p-4 text-left sm:mx-8 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                    <MailIcon className="h-4 w-4 text-plum" />
                    Email Confirmation Preview
                  </div>
                  <span
                    className={`pill border px-2.5 py-0.5 text-[0.65rem] font-semibold ${
                      emailStatus?.status === "sent"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-amber-200 bg-amber-50 text-amber-900"
                    }`}
                  >
                    {emailStatus?.status === "sent"
                      ? "Email Sent"
                      : email.trim()
                        ? `Delivery Failed: ${emailStatus?.error || "Provider not configured"}`
                        : "Local Preview (No email entered)"}
                  </span>
                </div>
                <div className="mt-3 space-y-1.5 text-xs text-ink-soft">
                  <p>
                    <span className="font-semibold text-ink">To:</span>{" "}
                    {email.trim() || "citizen-demo@nagrikbol.in"}
                  </p>
                  <p>
                    <span className="font-semibold text-ink">Subject:</span> [NagrikBol] Complaint{" "}
                    <span className="font-mono font-semibold">{reference}</span> Registered · Target:{" "}
                    {CATEGORY_SLA[extracted.category].daysLabel[lang]}
                  </p>
                </div>
                <div className="mt-3 rounded-xl border border-hairline bg-paper p-3.5 text-xs leading-relaxed text-ink-soft">
                  <p className="font-semibold text-ink">
                    What happened ({CATEGORY_LABELS[lang][extracted.category]}):
                  </p>
                  <p className="mt-1">{extracted.description}</p>
                  <p className="mt-2">
                    <span className="font-semibold text-ink">Location:</span> {extracted.location} ·{" "}
                    <span className="font-semibold text-ink">Target Day Limit:</span>{" "}
                    <span className="font-semibold text-emerald-700">
                      {CATEGORY_SLA[extracted.category].daysLabel[lang]}
                    </span>
                  </p>
                  <p className="mt-2.5 font-semibold text-ink">
                    How it is being fixed ({CATEGORY_SLA[extracted.category].department[lang]}):
                  </p>
                  <ol className="mt-1 list-decimal space-y-1 pl-4">
                    {CATEGORY_SLA[extracted.category].howItIsFixed[lang].map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
              </div>
            )}

            <div className="px-5 pb-8 sm:px-8">
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3.5 text-sm font-semibold text-cream transition hover:bg-[#16264f]"
                >
                  {t.goDashboard}
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={resetFlow}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-hairline bg-paper px-5 py-3.5 text-sm font-semibold text-ink transition hover:border-ink/25"
                >
                  <MicIcon className="h-4 w-4" />
                  {t.reportAnother}
                </button>
              </div>
              <p className="mx-auto mt-6 max-w-md text-[0.7rem] leading-relaxed text-ink-faint">
                {t.successNote}
              </p>
            </div>
          </section>
        )}
      </div>

      {(stage === "review" || stage === "summary") && (
        <p className="mt-4 flex items-center justify-center gap-2 text-center text-[0.68rem] text-ink-faint">
          <ShieldIcon className="h-3.5 w-3.5" />
          {t.disclaimer}
        </p>
      )}
    </div>
  );
}

function SummaryRow({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="px-4 py-3.5">
      <dt className="flex items-center gap-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-ink-faint">
        {icon}
        {label}
      </dt>
      <dd className="mt-1 text-[0.92rem] leading-relaxed text-ink">{value}</dd>
    </div>
  );
}

function InlineAnswer({
  lang,
  srSupported,
  placeholder,
  submitLabel,
  onSubmit,
}: {
  lang: Language;
  srSupported: boolean | null;
  placeholder: string;
  submitLabel: string;
  onSubmit: (value: string) => void;
}) {
  const [value, setValue] = useState("");
  const [micActive, setMicActive] = useState(false);
  const inlineRecRef = useRef<Recognition | null>(null);

  function toggleVoiceAnswer() {
    if (micActive) {
      inlineRecRef.current?.stop();
      setMicActive(false);
      return;
    }
    const speechWindow = window as SpeechWindow;
    const RecognitionCtor =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!RecognitionCtor) return;
    try {
      const rec = new RecognitionCtor();
      rec.lang = LOCALES[lang];
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i += 1) {
          if (event.results[i]?.[0]) transcript += `${event.results[i][0].transcript} `;
        }
        setValue(transcript.replace(/\s+/g, " ").trim());
      };
      rec.onerror = () => setMicActive(false);
      rec.onend = () => setMicActive(false);
      inlineRecRef.current = rec;
      rec.start();
      setMicActive(true);
    } catch {
      setMicActive(false);
    }
  }

  return (
    <form
      className="mt-2.5 flex flex-col gap-2 sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault();
        if (value.trim().length > 1) {
          inlineRecRef.current?.stop();
          setMicActive(false);
          onSubmit(value.trim());
          setValue("");
        }
      }}
    >
      <div className="flex flex-1 gap-2">
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-amber-300 bg-paper px-3 py-2.5 text-sm text-ink placeholder:text-ink-faint/70 focus:border-plum focus:outline-none"
        />
        {srSupported !== false && (
          <button
            type="button"
            onClick={toggleVoiceAnswer}
            aria-pressed={micActive}
            aria-label={micActive ? "Stop speaking answer" : "Speak answer"}
            title={micActive ? "Listening… tap to stop" : "Tap mic to speak answer"}
            className={`flex shrink-0 items-center justify-center rounded-xl border px-3 py-2.5 transition ${
              micActive
                ? "border-plum bg-plum text-white"
                : "border-amber-300 bg-paper text-plum hover:bg-plum-soft"
            }`}
          >
            <MicIcon className="h-4 w-4" />
          </button>
        )}
      </div>
      <button
        type="submit"
        disabled={value.trim().length < 2}
        className="pill shrink-0 bg-ink px-4 py-2.5 text-xs font-semibold text-cream disabled:opacity-40"
      >
        {submitLabel}
      </button>
    </form>
  );
}

function StopGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-10 w-10" fill="none" aria-hidden="true">
      <rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor" />
    </svg>
  );
}
