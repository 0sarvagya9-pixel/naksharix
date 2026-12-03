"use client";

import { InteractiveTarot } from "@/components/interactive-tarot";
import { Section } from "@/components/section";
import { useLanguage } from "@/components/language-provider";

import { tarotDisplayLocale, tarotLang, tarotNotes, tarotSpanishLabels } from "@/lib/astrology/tarot-reading";

export function TarotPageContent() {
  const { tr, locale, preview, previewEnabled } = useLanguage();
  const display = tarotDisplayLocale(locale, previewEnabled ? preview?.code : undefined);
  const label = (key: "navTarot" | "tarotPageTitle") => display === "es" ? tarotSpanishLabels[key] : tr(key);
  return (
    <Section className="inner-page-shell">
      <div lang={display === "es" ? "es" : undefined} className="glass-panel rounded-3xl p-6 md:p-10">
        <p className="font-cinzel text-sm font-semibold uppercase tracking-[0.22em] text-[#c98924]">{label("navTarot")}</p>
        <h1 className="mt-3 font-cinzel text-4xl font-black text-[#17181d]">{label("tarotPageTitle")}</h1>
        <p lang={tarotLang(display)} className="mt-3 text-base text-[#525866]">{tarotNotes[display].overview}</p>
        <div className="mt-8"><InteractiveTarot /></div>
      </div>
    </Section>
  );
}
