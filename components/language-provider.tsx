"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {useRouter} from "next/navigation";
import { locales, requiredMessages, t, type Locale, type TranslationKey } from "@/lib/i18n";
import { safeTranslation } from "@/lib/i18n-safe-overrides";
import type { RegionalRecommendation } from "@/lib/global-languages.mjs";
import { secureFetch } from "@/lib/security/csrf";
import type { LanguagePreview } from "@/lib/localization/preview";
import type { PublicCopyPacks } from "@/lib/localization/public-copy-formatter";

type LanguageContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  tr: (key: TranslationKey, referenceLanguage?: "en") => string;
  requiredMessage: string;
  apiLocale: "en" | "hi" | "hinglish";
  recommendation?: RegionalRecommendation;
  hasManualPreference: boolean;
  preferenceSync: "local" | "saving" | "synced" | "unavailable";
  resetLocale: () => void;
  preview?: LanguagePreview;
  previewManualPreference: boolean;
  previewEnabled: boolean;
  previewCodes: readonly string[];
  publicCopyPacks?: PublicCopyPacks;
  setPreviewLocale: (code: string) => void;
};

// Keep the established transactional locale contract independent of the global draft registry.
function existingLocale(value:unknown):Locale|undefined {
  return typeof value==="string" && locales.includes(value as Locale) ? value as Locale : undefined;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

// Preview copy is supplied by the server after exact-source matching; legacy API
// locale and explicit English reference strings always stay unchanged.
export function resolveUiTranslation(locale:Locale,key:TranslationKey,referenceLanguage:"en"|undefined,previewEnabled:boolean,preview:LanguagePreview|undefined,previewDictionary:Readonly<Record<string,string>>|undefined){
  if(referenceLanguage==="en")return safeTranslation("en",key,t("en",key));
  if(previewEnabled&&preview&&previewDictionary&&Object.hasOwn(previewDictionary,key))return previewDictionary[key];
  return safeTranslation(locale, key, t(locale, key));
}

export function LanguageProvider({ children, initialLocale = "en", routeLocale, documentLanguage = "en", recommendation, mayBeSignedIn=false, previewEnabled=false, previewCodes=[], preview, previewManualPreference=false, previewDictionary, previewRequiredMessage, publicCopyPacks }: { children: React.ReactNode; initialLocale?: Locale; routeLocale?: Locale; documentLanguage?: string; recommendation?: RegionalRecommendation; mayBeSignedIn?: boolean; previewEnabled?: boolean; previewCodes?: readonly string[]; preview?: LanguagePreview; previewManualPreference?: boolean; previewDictionary?: Readonly<Record<string,string>>; previewRequiredMessage?: string; publicCopyPacks?: PublicCopyPacks }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const localeRef = useRef<Locale>(initialLocale);
  const [hasManualPreference, setHasManualPreference] = useState(Boolean(recommendation?.hasPreference));
  const [preferenceSync,setPreferenceSync] = useState<LanguageContextValue["preferenceSync"]>("local");
  const manualEpoch=useRef(0);
  const saveQueue=useRef<Promise<void>>(Promise.resolve());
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
      manualEpoch.current++;
      const next = existingLocale(event.newValue);
      setHasManualPreference(Boolean(next));
      updateLocale(next ?? initialLocale, false);
      // Sibling tabs share the cookie, but their rendered Server Components still
      // contain the previous choice until the current route is refreshed.
      router.refresh();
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
      document.cookie = `naksharix-language=${nextLocale}; path=/; max-age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
      try { window.localStorage.setItem("naksharix-language", nextLocale); } catch { /* storage unavailable */ }
      window.dispatchEvent(new CustomEvent("naksharix-language-change", { detail: nextLocale }));
    }
  }, [documentLanguage]);

  // A new device without a manual local choice may restore the signed-in
  // account's preference. Dedicated language URLs are never auto-redirected.
  useEffect(() => {
    // Restore an account default only before any explicit local action. A
    // separately selected draft UI must not silently change the legacy API locale.
    if(!mayBeSignedIn || documentLanguage!=="en" || previewManualPreference || manualEpoch.current!==0)return;
    const controller=new AbortController();
    const epoch=manualEpoch.current;
    void fetch("/api/account/language-preference",{cache:"no-store",credentials:"same-origin",signal:controller.signal})
      .then(async response=>{
        if(!response.ok)return;
        const data=await response.json();
        if(controller.signal.aborted||manualEpoch.current!==epoch)return;
        const accountLocale=existingLocale(data?.data?.locale);
        if(!accountLocale)return;
        const cookieLocale=existingLocale(document.cookie.match(/(?:^|;\s*)naksharix-language=([^;]+)/)?.[1]);
        let saved:Locale|undefined;
        try{saved=existingLocale(window.localStorage.getItem("naksharix-language"));}catch{/* storage unavailable */}
        const savedPreview=document.cookie.match(/(?:^|;\s*)naksharix-preview-language=([^;]+)/)?.[1];
        if(cookieLocale||saved||(previewEnabled&&savedPreview&&previewCodes.includes(savedPreview)))return;
        updateLocale(accountLocale,true);
        setPreferenceSync("synced");
        router.refresh();
      }).catch(()=>{/* A failed preference lookup never blocks the site. */});
    return()=>controller.abort();
  },[mayBeSignedIn,documentLanguage,router,updateLocale,previewManualPreference,previewEnabled,previewCodes]);

  useEffect(()=>{
    if(routeLocale){updateLocale(routeLocale,false);return;}
    if(documentLanguage!=="en"){updateLocale(initialLocale,false);return;}
    if(!hasManualPreference)updateLocale(initialLocale,false);
  },[initialLocale,hasManualPreference,routeLocale,documentLanguage,updateLocale]);

  const saveAccountPreference=useCallback((next:Locale|null)=>{
    if(!mayBeSignedIn)return;
    setPreferenceSync("saving");
    const epoch=manualEpoch.current;
    // Preserve mutation ordering if a customer changes language rapidly.
    saveQueue.current=saveQueue.current.catch(()=>{}).then(async()=>{
      try{
        const response=await secureFetch("/api/account/language-preference",{
          method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({locale:next}),silent:true,keepalive:true,
        });
        if(manualEpoch.current===epoch)setPreferenceSync(response.ok?"synced":"unavailable");
      }catch{if(manualEpoch.current===epoch)setPreferenceSync("unavailable");}
    });
  },[mayBeSignedIn]);

  const clearPreview=useCallback(()=>{
    document.cookie="naksharix-preview-language=; path=/; max-age=0; SameSite=Lax"+(window.location.protocol==="https:"?"; Secure":"");
  },[]);
  const setPreviewLocale=useCallback((code:string)=>{
    if(!previewEnabled||!previewCodes.includes(code))return;
    manualEpoch.current++;
    document.cookie=`naksharix-preview-language=${code}; path=/; max-age=31536000; SameSite=Lax${window.location.protocol==="https:"?"; Secure":""}`;
    router.refresh();
  },[previewEnabled,previewCodes,router]);

  const resetLocale=useCallback(()=>{
    clearPreview();
    manualEpoch.current++;
    document.cookie="naksharix-language=; path=/; max-age=0; SameSite=Lax"+(window.location.protocol==="https:"?"; Secure":"");
    try{window.localStorage.removeItem("naksharix-language");}catch{/* storage unavailable */}
    setHasManualPreference(false);
    setPreferenceSync("local");
    saveAccountPreference(null);
    router.refresh();
  },[router,saveAccountPreference,clearPreview]);

  const value = useMemo<LanguageContextValue>(() => ({
    locale,
    setLocale: (nextLocale) => {
      manualEpoch.current++;
      clearPreview();
      const changed = nextLocale !== localeRef.current;
      updateLocale(nextLocale);
      saveAccountPreference(nextLocale);
      // Server-rendered account and purchase status uses the saved language.
      // Hydration and cross-tab synchronization do not invoke this action.
      if (changed || preview) router.refresh();
    },
    tr: (key, referenceLanguage) => resolveUiTranslation(locale,key,referenceLanguage,previewEnabled,preview,previewDictionary),
    requiredMessage: previewEnabled && preview && previewRequiredMessage?.trim() && previewRequiredMessage !== requiredMessages.en
      ? previewRequiredMessage : requiredMessages[locale],
    apiLocale: locale,
    recommendation,
    hasManualPreference,
    preferenceSync,
    resetLocale,
    preview,
    previewManualPreference,
    previewEnabled,
    previewCodes,
    publicCopyPacks: previewEnabled ? publicCopyPacks : undefined,
    setPreviewLocale
  }), [locale,router,updateLocale,recommendation,hasManualPreference,preferenceSync,resetLocale,saveAccountPreference,preview,previewManualPreference,previewEnabled,previewCodes,setPreviewLocale,clearPreview,previewDictionary,previewRequiredMessage,publicCopyPacks]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside LanguageProvider");
  return value;
}
