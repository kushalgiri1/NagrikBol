"use client";

import { usePathname } from "next/navigation";
import { useLanguage } from "./LanguageProvider";
import { ReadAloudButton } from "./ReadAloudButton";
import type { Language } from "@/lib/types";

const CHOICES: Array<{
  code: Language;
  native: string;
  subtitle: string;
  sample: string;
}> = [
  {
    code: "mr",
    native: "मराठी",
    subtitle: "Marathi",
    sample: "खड्डा, कचरा, पाणी गळती बद्दल बोला",
  },
  {
    code: "hi",
    native: "हिन्दी",
    subtitle: "Hindi",
    sample: "गड्ढा, कूड़ा, पानी लीक के बारे में बोलें",
  },
  {
    code: "hg",
    native: "Hinglish",
    subtitle: "Hindi + English mixed",
    sample: "Hindi aur English mix karke bolein",
  },
  {
    code: "en",
    native: "English",
    subtitle: "English",
    sample: "Speak or type your civic issue in English",
  },
];

export function FirstLaunchLanguageGate() {
  const pathname = usePathname();
  const { hasSelected, hydrated, setLang } = useLanguage();

  // Only show to first-time citizen visitors (not authority/login pages, and never after selection)
  if (!hydrated || hasSelected || pathname?.startsWith("/authority")) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="first-launch-lang-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy/70 p-4 backdrop-blur-sm"
    >
      <div className="card w-full max-w-2xl bg-paper p-6 shadow-2xl sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal">
            NagrikBol · Voice of the Citizen
          </p>
          <ReadAloudButton
            text="आपली भाषा निवडा. अपनी भाषा चुनें. Choose your language. मराठी, हिन्दी, Hinglish, or English."
            lang="hi"
            label="Listen / ऐका / सुनें"
          />
        </div>

        <h2
          id="first-launch-lang-title"
          className="mt-3 font-display text-2xl font-bold tracking-tight text-navy sm:text-3xl"
        >
          आपली भाषा निवडा · अपनी भाषा चुनें · Choose your language
        </h2>
        <p className="mt-2 text-sm text-ink-soft">
          Select the language you want to speak, read, and listen in. You can change it anytime.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {CHOICES.map((c) => (
            <button
              key={c.code}
              type="button"
              onClick={() => setLang(c.code)}
              className="flex flex-col items-start rounded-xl border-2 border-hairline bg-cream/50 p-5 text-left transition hover:border-teal hover:bg-teal-soft/40 focus-visible:border-teal"
            >
              <span className="font-display text-2xl font-bold text-navy">{c.native}</span>
              <span className="mt-1 text-xs font-semibold text-teal">{c.subtitle}</span>
              <span className="mt-2 text-xs text-ink-soft">{c.sample}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
