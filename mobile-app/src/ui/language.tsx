import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { mobileWords } from "./mobile-copy";

export type AppLocale = "en" | "hi" | "hinglish";
export const appLanguages = { en: "English", hi: "हिन्दी", hinglish: "Hinglish" } as const;
const storageKey = "naksharix-mobile-ui-language";
const strings = new Map<string, readonly [string,string,string]>(Object.values(mobileWords).map(row => [row[0], row]));

function savedLocale(value: unknown): AppLocale | undefined {
  return value === "en" || value === "hi" || value === "hinglish" ? value : undefined;
}

function deviceLocale(): AppLocale {
  try {
    const tag = Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().replace(/_/g, "-");
    if (/^hi-latn(?:-|$)/.test(tag)) return "hinglish";
    return /^hi(?:-|$)/.test(tag) ? "hi" : "en";
  } catch { return "en"; }
}

const Context = createContext({ locale: "en" as AppLocale, setLocale: (_locale: AppLocale) => {}, text: (english: string) => english });

export function AppLanguageProvider({ children }: {children: ReactNode}) {
  const [locale, setCurrent] = useState<AppLocale>(deviceLocale);
  const manual = useRef(false);
  const writes = useRef(Promise.resolve());
  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const value = Platform.OS === "web" ? globalThis.localStorage?.getItem(storageKey) : await SecureStore.getItemAsync(storageKey);
        const stored = savedLocale(value);
        if (active && !manual.current && stored) setCurrent(stored);
      } catch { /* Use the platform language when storage is unavailable. */ }
    }
    void restore();
    return () => { active = false; };
  }, []);
  const setLocale = useCallback((next: AppLocale) => {
    if (!savedLocale(next)) return;
    manual.current = true;
    setCurrent(next);
    writes.current = writes.current.then(async () => {
      if (Platform.OS === "web") globalThis.localStorage?.setItem(storageKey, next);
      else await SecureStore.setItemAsync(storageKey, next);
    }).catch(() => {});
  }, []);
  const value = useMemo(() => ({
    locale, setLocale,
    text: (english: string) => strings.get(english)?.[locale === "hi" ? 1 : locale === "hinglish" ? 2 : 0] ?? english,
  }), [locale, setLocale]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const useAppLanguage = () => useContext(Context);
