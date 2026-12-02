"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { readStoredLanguage, storeLanguage } from "@/lib/lang-preference";
import type { Language } from "@/lib/types";

type LanguageContextValue = {
  lang: Language;
  setLang: (language: Language) => void;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>("en");

  useEffect(() => {
    const stored = readStoredLanguage();
    if (stored) setLangState(stored);
  }, []);

  const setLang = useCallback((language: Language) => {
    setLangState(language);
    storeLanguage(language);
    document.documentElement.lang = language;
  }, []);

  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  return context ?? { lang: "en", setLang: () => {} };
}
