import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { AppState, Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { accountExplore } from "./account-explore-copy";
import { mobileWords } from "./mobile-copy";
import { loadRegionalPreview, mobileLanguageDisplay, regionalPreviewRequest, type RegionalPreview } from "./regional-preview";

import { mobileRequest, onMobileSessionChange, savedAccessToken } from "../auth/mobile-session";
import { AppLanguageSync, type AppLocale, type PreferenceState } from "./language-sync";
export type { AppLocale } from "./language-sync";
export const appLanguages = { en: "English", hi: "हिन्दी", hinglish: "Hinglish" } as const;
const storageKey = "naksharix-mobile-ui-language";
const strings = new Map<string, readonly [string,string,string]>([...Object.values(accountExplore), ...Object.values(mobileWords)].map(row => [row[0], row]));

// Expo inlines public variables. The dev gate keeps regional selection out of release builds.
const regionalRequest = typeof __DEV__ !== "undefined" && __DEV__ ? regionalPreviewRequest(true,
  process.env.EXPO_PUBLIC_LOCALIZATION_PREVIEW_LOCALE, process.env.EXPO_PUBLIC_LOCALIZATION_PREVIEW_ORIGIN) : undefined;

function deviceLocale(): AppLocale {
  try {
    const tag = Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().replace(/_/g, "-");
    if (/^hi-latn(?:-|$)/.test(tag)) return "hinglish";
    return /^hi(?:-|$)/.test(tag) ? "hi" : "en";
  } catch { return "en"; }
}

const preferencePath="/api/mobile/account?view=ui-language";
const Context = createContext({
  locale:"en" as AppLocale, connected:false, status:"device" as PreferenceState,
  setLocale:(_next:AppLocale)=>{}, refreshAccountLanguage:async()=>{}, useAccountLanguage:async()=>{},
  regional:undefined as RegionalPreview | undefined, selectedLanguage:"en", selectRegional:()=>{},
  formatLocale:"en-IN", direction:"ltr" as "ltr" | "rtl", text:(english:string)=>english
});

export function AppLanguageProvider({ children }: {children: ReactNode}) {
  const [sync]=useState(()=>new AppLanguageSync(deviceLocale(),{
    local:async()=>Platform.OS==="web"?globalThis.localStorage?.getItem(storageKey)??null:SecureStore.getItemAsync(storageKey),
    store:async value=>{
      if(Platform.OS==="web"){
        const storage=globalThis.localStorage;
        if(!storage)throw Error("Device storage is unavailable.");
        if(value===null)storage.removeItem(storageKey);else storage.setItem(storageKey,value);
      }else if(value===null)await SecureStore.deleteItemAsync(storageKey);
      else await SecureStore.setItemAsync(storageKey,value);
    },
    session:async()=>savedAccessToken(),
    onSession:onMobileSessionChange,
    read:async token=>(await mobileRequest<{locale:unknown}>(preferencePath,{token})).locale,
    write:async(token,value)=>(await mobileRequest<{locale:unknown}>(preferencePath,{method:"PATCH",token,body:{preferredUiLocale:value}})).locale
  }));
  const [regional, setRegional] = useState<RegionalPreview>();
  const [previewEnabled, setPreviewEnabled] = useState(true);
  useEffect(() => {
    if (!regionalRequest) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    void loadRegionalPreview(regionalRequest, controller.signal, strings)
      .then(rows => { if (!controller.signal.aborted) setRegional(rows); })
      .catch(() => {})
      .finally(() => clearTimeout(timeout));
    return () => { clearTimeout(timeout); controller.abort(); };
  }, []);
  const snapshot=useSyncExternalStore(sync.subscribe,sync.snapshot,sync.snapshot);
  useEffect(()=>{
    const stop=sync.start();
    const wake=AppState.addEventListener("change",state=>{if(state==="active")void sync.refresh();});
    return ()=>{wake.remove();stop();};
  },[sync]);
  const active = previewEnabled ? regional : undefined;
  const value=useMemo(()=>({
    ...snapshot, regional, ...mobileLanguageDisplay(snapshot.locale, active, strings),
    selectRegional: () => setPreviewEnabled(true),
    setLocale: (locale: AppLocale) => { setPreviewEnabled(false); return sync.select(locale); },
    refreshAccountLanguage: sync.refresh,
    useAccountLanguage: () => { setPreviewEnabled(false); return sync.useAccountDefault(); }
  }),[snapshot,sync,regional,active]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const useAppLanguage = () => useContext(Context);
