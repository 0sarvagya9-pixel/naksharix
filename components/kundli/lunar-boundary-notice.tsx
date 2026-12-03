import { nearbyLunarBoundary } from "@/lib/astrology/own-engine/nakshatra";
import type { Locale } from "@/lib/i18n";

const messages = {
  en: {
    nakshatra: "The Moon is close to the boundary between two Nakshatras. Small differences in the birth time or lunar position can change the Nakshatra and the starting Mahadasha.",
    pada: "The Moon is close to a Pada boundary. A small difference in the birth time or lunar position can change the Pada shown."
  },
  hi: {
    nakshatra: "जन्म के समय चंद्रमा दो नक्षत्रों की सीमा के पास था। जन्म समय या चंद्रमा की स्थिति में थोड़ा अंतर होने पर जन्म नक्षत्र और पहली महादशा बदल सकते हैं।",
    pada: "जन्म के समय चंद्रमा दो चरणों की सीमा के पास था। जन्म समय या चंद्रमा की स्थिति में थोड़ा अंतर होने पर यहाँ दिखाया गया चरण बदल सकता है।"
  },
  hinglish: {
    nakshatra: "Janm ke samay Chandra do Nakshatron ki seema ke paas tha. Birth time ya Chandra ki position mein thoda antar hone par Janma Nakshatra aur pehli Mahadasha badal sakte hain.",
    pada: "Janm ke samay Chandra do Padas ki seema ke paas tha. Birth time ya Chandra ki position mein thoda antar hone par dikhaya gaya Pada badal sakta hai."
  }
} satisfies Record<Locale, Record<"nakshatra" | "pada", string>>;

export function LunarBoundaryNotice({ longitude, locale, dashaOnly = false }: {
  longitude: number | undefined;
  locale: Locale;
  dashaOnly?: boolean;
}) {
  const boundary = nearbyLunarBoundary(longitude);
  if (!boundary || (dashaOnly && boundary === "pada")) return null;
  return <p className="mt-3 rounded-xl border border-current/25 p-3 text-sm nx-copy">{messages[locale][boundary]}</p>;
}
