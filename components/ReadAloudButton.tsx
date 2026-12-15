"use client";

import { useEffect, useState } from "react";
import type { Language } from "@/lib/types";

const SPEECH_LANG_MAP: Record<Language, string> = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
  hg: "en-IN",
};

export function ReadAloudButton({
  text,
  lang = "en",
  label = "Listen",
  className = "",
}: {
  text: string;
  lang?: Language;
  label?: string;
  className?: string;
}) {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!supported) return null;

  function toggleSpeak() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = SPEECH_LANG_MAP[lang] || "en-IN";
    utterance.lang = targetLang;
    utterance.rate = 0.94;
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
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  return (
    <button
      type="button"
      onClick={toggleSpeak}
      aria-pressed={speaking}
      className={`pill inline-flex items-center gap-2 border border-ink/20 bg-paper px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-plum hover:text-plum ${className}`}
    >
      <span aria-hidden="true">{speaking ? "⏹" : "🔊"}</span>
      <span>{speaking ? "Stop" : label}</span>
    </button>
  );
}
