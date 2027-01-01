"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { Locale } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { existingLocale, findLanguage, languageRegistry, isDeferredLanguage, type LanguageEntry } from "@/lib/global-languages.mjs";
import { useLanguage } from "@/components/language-provider";
import { cn } from "@/lib/utils";
import { publishedDestinationForLocale } from "@/lib/seo-localization";

type Filter = "all" | "india" | "world";
const groups: {id: LanguageEntry["group"] | "available"; label:string}[] = [
  {id:"available",label:"Available languages"},
  {id:"scheduled-indian",label:"Indian scheduled languages"},
  {id:"regional-indian",label:"Additional Indian languages"},
  {id:"international",label:"International languages"}
];

function languageCode(locale: Locale) {
  return locale === "hinglish" ? "HIN" : locale.toUpperCase();
}

// A catalogue entry or a matching device language is not a release.
const released = languageRegistry.filter(entry =>
  entry.status === "existing-ui" && existingLocale(entry.code) === entry.code && !isDeferredLanguage(entry.code)
);
const pickerCopy = {
  en: {
    choices: "Interface options", selected: "Selected", auto: "Use automatic detection",
    search: "Search by language or code", close: "Close language options", empty: "No matching language.",
    unavailable: "This language is unavailable. Choose one of the options above.",
    note: "Some pages stay in English. Check the report language before you order.",
    synced: "Saved to account", saving: "Saving", local: "Saved on this device only", manual: "Manual preference", automatic: "Automatic"
  },
  hi: {
    choices: "इंटरफ़ेस के विकल्प", selected: "चयनित", auto: "भाषा अपने आप चुनें",
    search: "भाषा या कोड खोजें", close: "भाषा के विकल्प बंद करें", empty: "यह भाषा सूची में नहीं मिली।",
    unavailable: "यह भाषा उपलब्ध नहीं है। ऊपर दिए विकल्पों में से चुनें।",
    note: "कुछ पेज अंग्रेज़ी में ही खुलते हैं। ऑर्डर करने से पहले रिपोर्ट की भाषा देखें।",
    synced: "खाते में सहेजा गया", saving: "सहेज रहे हैं", local: "केवल इस डिवाइस पर सहेजा गया", manual: "आपकी पसंद", automatic: "स्वचालित"
  },
  hinglish: {
    choices: "Interface ke options", selected: "Chuna hua", auto: "Language apne aap chunein",
    search: "Language ya code khojein", close: "Language options band karein", empty: "Yeh language list mein nahi mili.",
    unavailable: "Yeh language available nahi hai. Upar diye options mein se chunein.",
    note: "Kuch pages English mein khulte hain. Order se pehle report ki language check karein.",
    synced: "Account mein saved", saving: "Save ho raha hai", local: "Sirf is device par saved", manual: "Aapki choice", automatic: "Automatic"
  }
} as const;

export function LanguageSwitcher({ className, drawerLabel }: { className?: string; drawerLabel?: string }) {
  const { locale, setLocale, recommendation, hasManualPreference, preferenceSync, resetLocale, preview, previewManualPreference, previewEnabled, previewCodes, setPreviewLocale, tr } = useLanguage();
  const selectedCode=preview?.code??locale;
  const visibleCode=preview ? preview.code.toUpperCase() : languageCode(locale);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const popupId = useId();
  const searchId = useId();
  const headingId = useId();
  const copy = pickerCopy[locale];
  const detected = !preview && !hasManualPreference && recommendation?.source !== "route"
    ? released.find(entry => entry.code === recommendation?.suggested) : undefined;
  const entries = useMemo(() => {
    const q=query.trim().toLowerCase();
    const candidates=languageRegistry.filter(entry => {
      if(filter==="india" && entry.group!=="scheduled-indian" && entry.group!=="regional-indian") return false;
      if(filter==="world" && entry.group!=="international") return false;
      return true;
    });
    if(!q) return candidates;
    const exact=candidates.filter(entry=>[entry.name,entry.nativeName,entry.code].some(value=>value.toLowerCase()===q));
    return exact.length ? exact : candidates.filter(entry=>[entry.name,entry.nativeName,entry.code].some(value=>value.toLowerCase().includes(q)));
  },[query,filter]);
  const matches = entries.filter(entry => released.includes(entry));
  // An unsupported search should still leave working choices on screen.
  const options = previewEnabled ? entries : matches.length ? matches : released;
  const syncLabel = preferenceSync === "unavailable" ? copy.local : preferenceSync === "local"
    ? (hasManualPreference ? copy.manual : copy.automatic) : copy[preferenceSync];

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const selected = menuRef.current?.querySelector<HTMLButtonElement>(`[data-language-option="${selectedCode}"]`);
    (selected ?? searchRef.current)?.focus();
  }, [open, selectedCode]);

  function close(restoreFocus=false) {
    setOpen(false);
    if(restoreFocus) triggerRef.current?.focus();
  }
  function openOptions() { setQuery(""); setFilter("all"); setOpen(true); }
  function onOptionsKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if(event.key==="Escape") {
      event.preventDefault(); event.stopPropagation(); close(true);
    }
    if(event.key==="ArrowDown" || event.key==="ArrowUp" || event.key==="Home" || event.key==="End") {
      if (!(event.target as HTMLElement).matches("[data-language-option]") && !(event.target===searchRef.current && event.key==="ArrowDown")) return;
      const options=Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("[data-language-option]:not(:disabled)")??[]);
      if(!options.length) return;
      event.preventDefault();
      const index=options.indexOf(document.activeElement as HTMLButtonElement);
      const next=event.key==="Home"?0:event.key==="End"?options.length-1:event.key==="ArrowDown"?(index+1)%options.length:(index<0?options.length-1:(index+options.length-1)%options.length);
      options[next]?.focus();
    } else if(event.key.length===1 && !event.ctrlKey && !event.metaKey && !event.altKey && (event.target as HTMLElement).matches("[data-language-option]")) {
      const options=Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("[data-language-option]:not(:disabled)")??[]);
      const match=options.find(option=>{ const entry=findLanguage(option.dataset.languageOption); return entry?.name.toLowerCase().startsWith(event.key.toLowerCase()) || entry?.nativeName.toLowerCase().startsWith(event.key.toLowerCase()); });
      if(match){event.preventDefault();match.focus();}
    }
  }

  function choose(nextLocale: Locale) {
    close();
    const path=window.location.pathname;
    const publishedRoute=publishedDestinationForLocale(path,nextLocale);
    // Only use a destination that actually exists; no generated locale URLs.
    const destination=publishedRoute;
    setLocale(nextLocale);
    if(destination && destination!==path) {
      router.push(destination+window.location.search+window.location.hash);
      return;
    }
    // A previous locale navigation can still be waiting for Server Components
    // while this path is visible. Replace the current destination as well so
    // the latest explicit choice supersedes that pending navigation.
    if(destination) router.replace(destination+window.location.search+window.location.hash,{scroll:false});
    triggerRef.current?.focus();
  }

  return (
    <div ref={menuRef} className={cn("relative flex-shrink-0", drawerLabel ? "flex w-full flex-wrap items-center justify-between gap-3" : "hidden sm:block", className)}
      onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setOpen(false);}}>
      {drawerLabel ? <p className="text-xs font-semibold text-[#794051]" dir={preview?.direction}>{drawerLabel}</p> : null}
      <button ref={triggerRef} type="button" data-language-trigger data-interface-languages={released.map(entry=>entry.code).join(" ")} aria-label={`${visibleCode} — ${tr("language")}`} aria-haspopup="dialog" aria-expanded={open}
        aria-controls={open?popupId:undefined} title={detected?"Suggested: "+detected.name:"Change language"}
        onClick={()=>open?close():openOptions()}
        onKeyDown={event=>{if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();openOptions();}}}
        className={cn("flex h-9 min-w-12 items-center justify-center rounded-md border border-[#d9b99f] bg-[#fff8ee] px-2 text-xs font-bold text-[#6e2837] outline-none transition hover:border-[#9b3342] hover:bg-[#f8eadb] focus:border-[#9b3342] focus:ring-2 focus:ring-[#9b3342]/20", drawerLabel ? "w-20" : "w-full")}>
        {visibleCode}
      </button>
      {open?<div id={popupId} role="dialog" aria-labelledby={headingId} onKeyDown={onOptionsKeyDown}
        className={cn("flex max-h-[min(72dvh,36rem)] flex-col overflow-y-auto overscroll-contain rounded-xl border border-[#e6c6a7] bg-[#fffcf8] p-3 text-[#4b3338] shadow-xl ring-1 ring-[#9b3342]/10",
          drawerLabel ? "w-full basis-full" : "absolute right-0 top-full z-[90] mt-2 w-[min(22rem,calc(100vw-2rem))] max-sm:w-[min(19rem,calc(88vw-4rem))]")}>
        <div className="flex items-center justify-between gap-2">
          <p id={headingId} className="text-sm font-bold text-[#7d2735]" lang={preview?.code ?? (locale === "hi" ? "hi" : "en")} dir={preview?.direction}>
            {preview?.copy.chooseLanguage ?? (locale === "hi" ? tr("language") : "Choose your language")}
          </p>
          <button type="button" aria-label={copy.close} onClick={()=>close(true)} className="rounded-md px-2 py-1 text-lg leading-none hover:bg-[#f8e3d2]">×</button>
        </div>
        <label htmlFor={searchId} className="sr-only">Search languages</label>
        <input id={searchId} ref={searchRef} type="search" value={query} onChange={event=>setQuery(event.target.value)}
          placeholder={copy.search} className="my-2 w-full shrink-0 rounded-lg border border-[#d9b99f] bg-white px-3 py-2 text-sm text-[#4b3338] outline-none focus:ring-2 focus:ring-[#9b3342]/30"/>
        {previewEnabled?<div className="mb-2 flex gap-1" aria-label="Language groups">
          {([["all","All"],["india","Indian"],["world","International"]] as const).map(([id,label])=>
            <button key={id} type="button" aria-pressed={filter===id} onClick={()=>setFilter(id)}
              className={cn("flex-1 rounded-md px-1 py-2 text-xs font-semibold",filter===id?"bg-[#7d2735] text-white":"bg-[#f8eadb] text-[#6e2837]")}>{label}</button>)}
        </div>:null}
        <div role="listbox" aria-label="Language options" className="max-h-[min(45vh,24rem)] shrink-0 overflow-y-auto overscroll-contain pr-1">
          {groups.map(group=>{
            const list=group.id==="available" ? ["en","hi","hinglish"].flatMap(code=>options.filter(entry=>entry.code===code&&released.includes(entry))) : options.filter(entry=>entry.group===group.id&&!existingLocale(entry.code));
            if(!list.length)return null;
            return <div key={group.id} className="mb-2">
              <p className="px-2 py-1 text-[11px] font-bold tracking-wide text-[#79564f]">{group.id==="available" ? copy.choices+" · "+list.length : group.label}</p>
              {list.map(entry=>{
                const enabled=existingLocale(entry.code);
                const deferred=isDeferredLanguage(entry.code);
                const canPreview=!deferred&&previewEnabled&&previewCodes.includes(entry.code);
                const active=entry.code===selectedCode;
                return <button key={entry.code} type="button" data-language-option={entry.code}
                  role="option" disabled={!enabled&&!canPreview} aria-selected={active} tabIndex={(enabled||canPreview)&&active?0:-1}
                  onClick={()=>{if(enabled)choose(enabled);else if(canPreview){setPreviewLocale(entry.code);close(true);}}}
                  className={cn("flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm transition",active?"bg-[#f8e3d2] font-bold text-[#7d2735]":enabled||canPreview?"text-[#4b3338] hover:bg-[#fae9dc]":"cursor-not-allowed bg-transparent text-[#69595b]")}>
                  <span className="min-w-0">
                    <span className="block break-words font-semibold" lang={entry.code==="hinglish"?"hi-Latn":entry.code} dir={entry.direction}>{entry.nativeName}</span>
                    {entry.name!==entry.nativeName?<span className="block text-xs font-normal">{entry.name}</span>:null}
                  </span>
                  <span className="shrink-0 text-[11px] text-[#79564f]">{enabled?(active?copy.selected:languageCode(enabled)):canPreview?(active?"Preview selected":"Draft preview"):deferred?"Deferred":"Not released"}</span>
                </button>;
              })}
            </div>;
          })}
        </div>
        <p role="status" className="text-xs text-[#7d2735]">
          {!entries.length ? copy.empty : !previewEnabled && !matches.length ? copy.unavailable : null}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#ead6c0] pt-2">
          <button type="button" onClick={()=>{resetLocale();close(true);}} className="text-xs font-semibold underline underline-offset-2 text-[#7d2735]" lang={preview?.code} dir={preview?.direction}>{preview?.copy.automaticLanguage??copy.auto}</button>
          <span aria-live="polite" className="text-[11px] text-[#79564f]">{preview?(previewManualPreference?"Draft preference on this device":"Automatic draft preview"):syncLabel}</span>
        </div>
        <p className="mt-2 text-xs leading-5 text-[#79564f]">{copy.note}</p>
      </div>:null}
    </div>
  );
}
