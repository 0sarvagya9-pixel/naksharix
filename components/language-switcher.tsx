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
  const detected = !preview && !hasManualPreference && recommendation?.source !== "route" ? findLanguage(recommendation?.suggested) : undefined;
  const regional = !preview && !hasManualPreference && recommendation?.source !== "route" ? findLanguage(recommendation?.regional) : undefined;
  const entries = useMemo(() => {
    const q=query.trim().toLowerCase();
    return languageRegistry.filter(entry => {
      if(filter==="india" && entry.group!=="scheduled-indian" && entry.group!=="regional-indian") return false;
      if(filter==="world" && entry.group!=="international") return false;
      return !q || [entry.name,entry.nativeName,entry.code].some(value=>value.toLowerCase().includes(q));
    });
  },[query,filter]);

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
      <button ref={triggerRef} type="button" data-language-trigger aria-label={`${visibleCode} — ${tr("language")}`} aria-haspopup="dialog" aria-expanded={open}
        aria-controls={open?popupId:undefined} title={detected?"Suggested: "+detected.name:"Change language"}
        onClick={()=>open?close():openOptions()}
        onKeyDown={event=>{if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();openOptions();}}}
        className={cn("flex h-9 min-w-12 items-center justify-center rounded-md border border-[#d9b99f] bg-[#fff8ee] px-2 text-xs font-bold text-[#6e2837] outline-none transition hover:border-[#9b3342] hover:bg-[#f8eadb] focus:border-[#9b3342] focus:ring-2 focus:ring-[#9b3342]/20", drawerLabel ? "w-20" : "w-full")}>
        {visibleCode}
      </button>
      {open?<div id={popupId} role="dialog" aria-labelledby={headingId} onKeyDown={onOptionsKeyDown}
        className={cn("flex flex-col rounded-xl border border-[#e6c6a7] bg-[#fffcf8] p-3 text-[#4b3338] shadow-xl ring-1 ring-[#9b3342]/10",
          drawerLabel ? "w-full basis-full" : "absolute right-0 top-full z-[90] mt-2 w-[min(22rem,calc(100vw-2rem))] max-sm:w-[min(19rem,calc(88vw-4rem))]")}>
        <div className="flex items-center justify-between gap-2">
          <p id={headingId} className="text-sm font-bold text-[#7d2735]" lang={preview?.code ?? (locale === "hi" ? "hi" : "en")} dir={preview?.direction}>
            {preview?.copy.chooseLanguage ?? (locale === "hi" ? tr("language") : "Choose your language")}
          </p>
          <button type="button" aria-label="Close language options" onClick={()=>close(true)} className="rounded-md px-2 py-1 text-lg leading-none hover:bg-[#f8e3d2]">×</button>
        </div>
        {detected?<div className="mb-2 rounded-lg bg-[#f8eadb] p-2 text-xs">
          <p>Suggested: <strong lang={detected.code==="hinglish"?"hi-Latn":detected.code} dir={detected.direction}>{detected.nativeName}</strong></p>
          {detected.status==="not-released"?<p>Translation is not yet released. Current language: {findLanguage(locale)?.name}.</p>:null}
          {regional&&regional.code!==detected.code?<p>Regional suggestion: {regional.nativeName}{regional.status==="not-released"?" (not yet released)":""}</p>:null}
        </div>:null}
        <label htmlFor={searchId} className="sr-only">Search languages</label>
        <input id={searchId} ref={searchRef} type="search" value={query} onChange={event=>setQuery(event.target.value)}
          placeholder="Search language / भाषा खोजें" className="w-full rounded-lg border border-[#d9b99f] bg-white px-3 py-2 text-sm text-[#4b3338] outline-none focus:ring-2 focus:ring-[#9b3342]/30"/>
        <div className="my-2 flex gap-1" aria-label="Language groups">
          {([["all","All"],["india","Indian"],["world","International"]] as const).map(([id,label])=>
            <button key={id} type="button" aria-pressed={filter===id} onClick={()=>setFilter(id)}
              className={cn("flex-1 rounded-md px-1 py-2 text-xs font-semibold",filter===id?"bg-[#7d2735] text-white":"bg-[#f8eadb] text-[#6e2837]")}>{label}</button>)}
        </div>
        <p className="mb-1 text-xs text-[#79564f]" aria-live="polite">{entries.length} languages • Unreleased translations are clearly marked.</p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#ead6c0] pt-2"><button type="button" onClick={()=>{resetLocale();close(true);}} className="text-xs font-semibold underline underline-offset-2 text-[#7d2735]" lang={preview?.code} dir={preview?.direction}>{preview?.copy.automaticLanguage??"Use automatic detection"}</button><span aria-live="polite" className="text-[11px] text-[#79564f]">{preview?(previewManualPreference?"Draft preference on this device":"Automatic draft preview"):preferenceSync==="synced"?"Saved to account":preferenceSync==="saving"?"Saving preference":preferenceSync==="unavailable"?"Saved on this device only":hasManualPreference?"Manual preference":"Automatic"}</span></div>
        <div role="listbox" aria-label="Language options" className="max-h-[min(45vh,24rem)] overflow-y-auto overscroll-contain pr-1">
          {groups.map(group=>{
            const list=group.id==="available" ? ["en","hi","hinglish"].flatMap(code=>entries.filter(entry=>entry.code===code)) : entries.filter(entry=>entry.group===group.id&&!existingLocale(entry.code));
            if(!list.length)return null;
            return <div key={group.id} className="mb-2">
              <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-[#79564f]">{group.label}</p>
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
                  <span className="shrink-0 text-[10px] text-[#79564f]">{enabled?(active?"Selected":entry.code.toUpperCase()):canPreview?(active?"Preview selected":"Draft preview"):deferred?"Deferred":"Not released"}</span>
                </button>;
              })}
            </div>;
          })}
          {!entries.length?<p className="p-3 text-sm" role="status">No matching language.</p>:null}
        </div>

        <p className="mt-2 text-[11px] text-[#79564f]">Current UI and report support varies by language. Location does not change your birth details, checkout or shipping address.</p>
      </div>:null}
    </div>
  );
}
