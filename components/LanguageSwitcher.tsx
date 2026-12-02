"use client";

import { ChevronDownIcon, GlobeIcon } from "./Icons";
import { useLanguage } from "./LanguageProvider";
import { LANGUAGE_LABELS } from "@/lib/labels";
import type { Language } from "@/lib/types";
import { NAV_COPY } from "@/lib/i18n";

const ORDER: Language[] = ["mr", "hi", "hg", "en"];

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { lang, setLang } = useLanguage();

  return (
    <div className={`relative flex shrink-0 items-center ${className}`}>
      <GlobeIcon className="pointer-events-none absolute left-2.5 h-4 w-4 text-ink-faint" />
      <select
        value={lang}
        aria-label={`${NAV_COPY[lang].languageLabel} / Language`}
        onChange={(event) => setLang(event.target.value as Language)}
        className="pill h-9 cursor-pointer appearance-none border border-hairline bg-paper py-0 pl-8 pr-7 text-xs font-semibold text-ink transition hover:border-plum/40 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
      >
        {ORDER.map((language) => (
          <option key={language} value={language}>
            {LANGUAGE_LABELS[language]}
          </option>
        ))}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-ink-faint" />
    </div>
  );
}
