import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { AppState, Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { accountExplore } from "./account-explore-copy";
import { mobileWords } from "./mobile-copy";

import { mobileRequest, onMobileSessionChange, savedAccessToken } from "../auth/mobile-session";
import { AppLanguageSync, type AppLocale, type PreferenceState } from "./language-sync";
export type { AppLocale } from "./language-sync";
export const appLanguages = { en: "English", hi: "हिन्दी", hinglish: "Hinglish" } as const;
const storageKey = "naksharix-mobile-ui-language";
const strings = new Map<string, readonly [string,string,string]>([...Object.values(accountExplore), ...Object.values(mobileWords)].map(row => [row[0], row]));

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
  text:(english:string)=>english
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
  const snapshot=useSyncExternalStore(sync.subscribe,sync.snapshot,sync.snapshot);
  useEffect(()=>{
    const stop=sync.start();
    const wake=AppState.addEventListener("change",state=>{if(state==="active")void sync.refresh();});
    return ()=>{wake.remove();stop();};
  },[sync]);
  const value=useMemo(()=>({
    ...snapshot,setLocale:sync.select,refreshAccountLanguage:sync.refresh,useAccountLanguage:sync.useAccountDefault,
    text:(english:string)=>strings.get(english)?.[snapshot.locale==="hi"?1:snapshot.locale==="hinglish"?2:0]??english
  }),[snapshot,sync]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const useAppLanguage = () => useContext(Context);
