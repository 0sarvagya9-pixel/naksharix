export const analyticsEventNames = ["page_view", "cta_link", "calculator_started", "calculator_completed", "report_cta_clicked", "report_sample_clicked", "guide_download_clicked", "written_enquiry_clicked", "report_request_intent_reviewed", "horoscope_selector_changed", "contact_cta_clicked"] as const;
export type AggregateEventName = typeof analyticsEventNames[number];
// Internal counts only. The Google endpoint keeps its narrower allowlist.
export const firstPartyEventNames = [...analyticsEventNames, "shop_cart_added"] as const;
export type FirstPartyEventName = typeof firstPartyEventNames[number];
export function acceptsFirstPartyEvent(event: FirstPartyEventName, route: string) {
  return event !== "shop_cart_added" || route === "/shop" || route === "/shop/:public-page";
}
export const analyticsConsentKey = "naksharix-analytics-consent-v1";
const publicPaths = new Set(["/","/hi","/kundli","/free-kundli","/kundli-matching","/matchmaking","/panchang","/numerology","/tarot","/horoscope","/daily-horoscope","/weekly-horoscope","/monthly-horoscope","/yearly-horoscope","/yearly-horoscope-2027","/hi/yearly-horoscope-2027","/festival-calendar","/hi/festival-calendar","/kumbh-mela-2027","/hi/kumbh-mela-2027","/grahan-2027","/hi/grahan-2027","/hi/about","/hi/free-kundli","/hi/kundli-milan","/reports","/shop","/pujas","/puja-calendar","/consultation","/astrologers","/learn","/blog","/pricing","/about","/contact","/faq","/privacy-policy","/terms-and-conditions","/refund-policy","/delivery-policy","/free-calculators",
  // Only the public landing URLs. Never include chat, account or application subpaths.
  "/ai-astrologer",
  "/astrology",
  "/calculators",
  "/career-astrology",
  "/chinese-horoscope-2026",
  "/disclaimer",
  "/hi/aaj-ka-rashifal",
  "/hi/learn/kundli-explained",
  "/join-astrologer",
  "/love-compatibility",
  "/marriage-astrology",
  "/nakshatra",
  "/numerology-monthly-horoscope",
  "/partnerships",
  "/shubh-muhurat",
  "/transits",
  "/weekly-love-horoscope",
  "/zodiac"
]);
export function publicAnalyticsRoute(value: string): string | null {
  if(value.length>180 || value.includes('?') || value.includes('#') || value.includes('%'))return null;
  if(publicPaths.has(value))return value;
  const match = value.match(/^\/(shop|pujas|reports|blog|horoscope|free-calculators|learn|zodiac)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/);
  if (/^\/blog\/category\/[a-z]+(?:-[a-z]+)*$/.test(value)) return "/blog/:public-page";
  if (!match || !/[a-z]/.test(match[2]) || /\d{7}/.test(match[2])) return null;
  if (/^(?:cart|checkout|pay|payment|orders?|tracking|account|profile|sample|download|private|admin|edit|request|preview|saved|dashboard|success|receipt|invoice|booking|bookings)$/.test(match[2])) return null;
  return "/" + match[1] + "/:public-page";
  return null;
}
