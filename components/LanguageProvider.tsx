"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { readStoredLanguage, storeLanguage } from "@/lib/lang-preference";
import type { Language } from "@/lib/types";

type LanguageContextValue = {
  lang: Language;
  hasSelected: boolean;
  hydrated: boolean;
  setLang: (language: Language) => void;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>("en");
  const [hasSelected, setHasSelected] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const stored = readStoredLanguage();
    if (stored) {
      setLangState(stored);
      setHasSelected(true);
      document.documentElement.lang = stored;
    }
    setHydrated(true);
  }, []);

  const setLang = useCallback((language: Language) => {
    setLangState(language);
    setHasSelected(true);
    storeLanguage(language);
    document.documentElement.lang = language;
  }, []);

  const value = useMemo(
    () => ({ lang, hasSelected, hydrated, setLang }),
    [lang, hasSelected, hydrated, setLang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  return context ?? { lang: "en", hasSelected: true, hydrated: true, setLang: () => {} };
}
