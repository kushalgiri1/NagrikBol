"use client";

import Link from "next/link";
import { ArrowRightIcon, CheckIcon } from "./Icons";
import { useLanguage } from "./LanguageProvider";
import { LANGUAGE_SECTION_COPY } from "@/lib/i18n";
import { LANGUAGE_LABELS, LANGUAGE_NAMES } from "@/lib/labels";
import type { Language } from "@/lib/types";

const SAMPLES: Array<{ language: Language; code: string; phrase: string; meaning: string }> = [
  {
    language: "mr",
    code: "mr-IN",
    phrase: "आमच्या रस्त्यावर मोठा खड्डा आहे, दुचाकी घसरते.",
    meaning: "There is a large pothole on our road, two-wheelers skid.",
  },
  {
    language: "hi",
    code: "hi-IN",
    phrase: "गली में पिछले हफ्ते से कचरा पड़ा है, बदबू आ रही है।",
    meaning: "Garbage has been lying in the lane for a week.",
  },
  {
    language: "hg",
    code: "en-IN",
    phrase: "Hamari gali mein 4 din se kachra pada hai, bahut badbu aa rahi hai.",
    meaning: "Natural Hinglish (Hindi + English) spoken or typed.",
  },
  {
    language: "en",
    code: "en-IN",
    phrase: "The streetlight near the bus stop has been off for three days.",
    meaning: "Reported in Indian English, understood just the same.",
  },
];

export function LanguageSection() {
  const { lang, setLang } = useLanguage();
  const copy = LANGUAGE_SECTION_COPY[lang];

  return (
    <section
      id="languages"
      className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 py-14 sm:px-6 lg:py-20"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-plum">
            {copy.eyebrow}
          </p>
          <h2 className="mt-2 max-w-xl font-serif text-3xl tracking-tight text-ink sm:text-4xl">
            {copy.title}
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink-soft">{copy.body}</p>
        </div>
        <span className="pill inline-flex w-fit items-center gap-2 border border-hairline bg-paper px-3.5 py-2 text-xs font-semibold text-ink-soft">
          {LANGUAGE_LABELS[lang]}
          <span className="text-ink-faint">·</span>
          {LANGUAGE_NAMES[lang]}
        </span>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="group" aria-label={copy.title}>
        {SAMPLES.map((sample) => {
          const selected = sample.language === lang;
          return (
            <button
              key={sample.language}
              type="button"
              aria-pressed={selected}
              onClick={() => setLang(sample.language)}
              className={`card flex flex-col items-start p-5 text-left transition ${
                selected
                  ? "border-plum/50 ring-2 ring-plum/25"
                  : "hover:-translate-y-0.5 hover:border-plum/30 hover:shadow-[0_24px_44px_-32px_rgba(107,70,255,0.55)]"
              }`}
            >
              <div className="flex w-full items-start justify-between gap-2">
                <div>
                  <p className="text-xl font-semibold tracking-tight text-ink">
                    {LANGUAGE_LABELS[sample.language]}
                  </p>
                  <p className="mt-0.5 text-[0.65rem] font-medium uppercase tracking-[0.14em] text-ink-faint">
                    {LANGUAGE_NAMES[sample.language]} · {sample.code}
                  </p>
                </div>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                    selected ? "bg-plum text-white" : "bg-cream text-ink-faint"
                  }`}
                >
                  {selected ? <CheckIcon className="h-3.5 w-3.5" /> : null}
                </span>
              </div>

              <p className="mt-3 font-serif text-[0.98rem] leading-relaxed text-ink">
                “{sample.phrase}”
              </p>
              <p className="mt-2 text-xs leading-relaxed text-ink-faint">{sample.meaning}</p>
              <span
                className={`mt-4 text-[0.68rem] font-semibold uppercase tracking-[0.12em] ${
                  selected ? "text-plum" : "text-ink-faint"
                }`}
              >
                {selected ? copy.selected : copy.select}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-hairline bg-paper p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <p className="max-w-xl text-xs leading-relaxed text-ink-soft">{copy.note}</p>
        <Link
          href={`/report?lang=${lang}`}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-cream transition hover:bg-[#16264f]"
        >
          {copy.cta}
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}
