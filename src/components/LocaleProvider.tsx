"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { MESSAGES, type Locale } from "@/lib/i18n";

interface LocaleContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (typeof MESSAGES)["hi"] | (typeof MESSAGES)["hg"] | (typeof MESSAGES)["en"];
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: "hi",
  setLocale: () => {},
  t: MESSAGES.hi,
});

const STORAGE_KEY = "ed_locale";

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  // Primary default language is Hindi ("hi"); order: Hindi -> Hinglish -> English
  const [locale, setLocaleState] = useState<Locale>("hi");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "hi" || saved === "hg" || saved === "en") setLocaleState(saved);
    } catch {
      // ignore storage restrictions
    }
  }, []);

  function setLocale(next: Locale) {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t: MESSAGES[locale] }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}
