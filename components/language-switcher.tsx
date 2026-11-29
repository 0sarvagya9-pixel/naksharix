"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { Locale } from "@/lib/i18n";
import { useLanguage } from "@/components/language-provider";
import { cn } from "@/lib/utils";
import { publishedDestinationForLocale } from "@/lib/seo-localization";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale } = useLanguage();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const listboxId = useId();

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, []);

  useEffect(() => {
    if (open) optionRefs.current[activeIndex]?.focus();
  }, [open, activeIndex]);

  function openOptions() {
    setActiveIndex(Math.max(0, languageOptions.findIndex((option) => option.value === locale)));
    setOpen(true);
  }

  function onOptionsKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const nextIndex = event.key === "ArrowDown" ? (activeIndex + 1) % languageOptions.length
      : event.key === "ArrowUp" ? (activeIndex + languageOptions.length - 1) % languageOptions.length
      : event.key === "Home" ? 0
      : event.key === "End" ? languageOptions.length - 1
      : undefined;
    if (nextIndex !== undefined) {
      event.preventDefault();
      setActiveIndex(nextIndex);
    } else if (event.key === "Escape") {
      // Consume Escape here so a language popup inside the navigation dialog
      // closes before the surrounding dialog does.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key.length === 1 && /\S/.test(event.key)) {
      const index = languageOptions.findIndex((option) => option.label.toLocaleLowerCase().startsWith(event.key.toLocaleLowerCase()));
      if (index !== -1) {
        event.preventDefault();
        setActiveIndex(index);
      }
    }
  }

  function choose(nextLocale: Locale) {
    setOpen(false);
    const path = window.location.pathname;
    const publishedRoute = publishedDestinationForLocale(path, nextLocale);
    const destination = publishedRoute ?? (path.startsWith("/hi/") && nextLocale !== "hi" ? "/" : undefined);
    if (destination && destination !== path) {
      setLocale(nextLocale);
      window.location.assign(destination + window.location.search + window.location.hash);
      return;
    }
    setLocale(nextLocale);
    triggerRef.current?.focus();
  }

  return (
    <div
      ref={menuRef}
      className={cn("relative hidden flex-shrink-0 sm:block", className)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label="Language"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => open ? setOpen(false) : openOptions()}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            openOptions();
          }
        }}
        className="flex h-9 w-full min-w-12 items-center justify-center rounded-md border border-[#d9b99f] bg-[#fff8ee] px-2 text-xs font-bold text-[#6e2837] outline-none transition hover:border-[#9b3342] hover:bg-[#f8eadb] focus:border-[#9b3342] focus:ring-2 focus:ring-[#9b3342]/20"
      >
        {languageCode(locale)}
      </button>
      {open ? (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Language options"
          onKeyDown={onOptionsKeyDown}
          className="absolute right-0 top-full z-[90] mt-2 w-max min-w-36 rounded-xl border border-[#e6c6a7] bg-[#fffcf8]/95 p-1.5 shadow-xl ring-1 ring-[#9b3342]/10 backdrop-blur-xl"
        >
          {languageOptions.map((option, index) => (
            <button
              key={option.value}
              ref={(element) => { optionRefs.current[index] = element; }}
              type="button"
              role="option"
              aria-selected={locale === option.value}
              tabIndex={index === activeIndex ? 0 : -1}
              onFocus={() => setActiveIndex(index)}
              onClick={() => choose(option.value)}
              className={cn(
                "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-semibold transition",
                locale === option.value
                  ? "bg-[#f8e3d2] text-[#7d2735]"
                  : "text-[#4b3338] hover:bg-[#fae9dc] hover:text-[#7d2735]"
              )}
            >
              <span>{option.label}</span>
              <span className="text-[0.65rem] text-[#79564f]">{languageCode(option.value)}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

const languageOptions: { value: Locale; label: string }[] = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी" },
  { value: "hinglish", label: "Hinglish" }
];

function languageCode(locale: Locale) {
  if (locale === "hi") return "HI";
  if (locale === "hinglish") return "HIN";
  return "EN";
}
