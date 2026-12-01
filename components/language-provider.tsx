"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {useRouter} from "next/navigation";
import { requiredMessages, t, type Locale, type TranslationKey } from "@/lib/i18n";
import { safeTranslation } from "@/lib/i18n-safe-overrides";
import { existingLocale, type RegionalRecommendation } from "@/lib/global-languages.mjs";

type LanguageContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  tr: (key: TranslationKey) => string;
  requiredMessage: string;
  apiLocale: "en" | "hi" | "hinglish";
  recommendation?: RegionalRecommendation;
  hasManualPreference: boolean;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children, initialLocale = "en", routeLocale, documentLanguage = "en", recommendation }: { children: React.ReactNode; initialLocale?: Locale; routeLocale?: Locale; documentLanguage?: string; recommendation?: RegionalRecommendation }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const localeRef = useRef<Locale>(initialLocale);
  const [hasManualPreference, setHasManualPreference] = useState(Boolean(recommendation?.hasPreference));
  const router = useRouter();

  useEffect(() => {
    const cookieLocale = existingLocale(document.cookie.match(/(?:^|;\s*)naksharix-language=([^;]+)/)?.[1]);
    let savedLocale: Locale | undefined;
    try { savedLocale = existingLocale(window.localStorage.getItem("naksharix-language")); } catch { /* storage unavailable */ }
    const manualLocale = cookieLocale ?? savedLocale;
    const dedicatedPage = documentLanguage !== "en";
    const nextLocale = routeLocale ?? (dedicatedPage ? initialLocale : manualLocale ?? initialLocale);
    setHasManualPreference(Boolean(manualLocale));
    // Automatic detection is not a permanent manual choice.
    updateLocale(nextLocale, false);

    const listener = (event: StorageEvent) => {
      if (dedicatedPage || event.key !== "naksharix-language") return;
      const next = existingLocale(event.newValue);
      setHasManualPreference(Boolean(next));
      updateLocale(next ?? initialLocale, false);
    };
    window.addEventListener("storage", listener);
    return () => window.removeEventListener("storage", listener);
    // Initial browser state is reconciled once, without overwriting a dedicated route.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateLocale = useCallback((nextLocale: Locale, persist = true) => {
    localeRef.current = nextLocale;
    setLocaleState(nextLocale);
    // Keep the language of a dedicated native-language page stable, while
    // retaining the user's original Hindi/Hinglish UI switch on English pages.
    document.documentElement.lang = documentLanguage === "en"
      ? (nextLocale === "hi" ? "hi" : nextLocale === "hinglish" ? "hi-Latn" : "en")
      : documentLanguage;
    if (persist) {
      setHasManualPreference(true);
      try { window.localStorage.setItem("naksharix-language", nextLocale); } catch { /* storage unavailable */ }
      document.cookie = `naksharix-language=${nextLocale}; path=/; max-age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
      window.dispatchEvent(new CustomEvent("naksharix-language-change", { detail: nextLocale }));
    }
  }, [documentLanguage]);

  const value = useMemo<LanguageContextValue>(() => ({
    locale,
    setLocale: (nextLocale) => {
      const changed = nextLocale !== localeRef.current;
      updateLocale(nextLocale);
      // Server-rendered account and purchase status uses the saved language.
      // Hydration and cross-tab synchronization do not invoke this action.
      if (changed) router.refresh();
    },
    tr: (key) => safeTranslation(locale, key, t(locale, key)),
    requiredMessage: requiredMessages[locale],
    apiLocale: locale,
    recommendation,
    hasManualPreference
  }), [locale,router,updateLocale,recommendation,hasManualPreference]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside LanguageProvider");
  return value;
}
