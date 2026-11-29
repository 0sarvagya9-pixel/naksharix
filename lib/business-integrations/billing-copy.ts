import { normalizeLocale, type Locale } from "@/lib/i18n";
import type { BillingErrorCode } from "@/lib/business-integrations/billing-contract";

const en = {
  title: "Monthly billing drafts", disclosure: "Internal usage drafts only. Commercial terms and tax treatment are unapproved. No invoice is issued, and no payment is collected.",
  period: "Closed UTC month", prepare: "Prepare billing draft", refresh: "Refresh billing drafts", download: "Download draft JSON",
  noPeriods: "No closed usage month is available.", noDrafts: "No billing drafts prepared.", loading: "Loading billing drafts…",
  reference: "Draft reference", units: "Completed units", subtotal: "Usage subtotal (tax not determined)", tax: "Tax and payable total: not determined",
  blocked: "Draft blocked pending commercial and tax configuration", saved: "Billing draft confirmed. No invoice or charge was created.",
  unconfirmed: "The draft request is unconfirmed. Refresh and review existing drafts before retrying.", unavailable: "Billing drafts are unavailable.",
  UNAVAILABLE: "Billing draft preparation is disabled or the reviewed registry is unavailable.", NOT_FOUND: "The requested business usage or draft was not found.",
  INACTIVE_TENANT: "New billing drafts and references require an active, unexpired contract.", PERIOD_OPEN: "Select a completed UTC month. Current and future months cannot be closed.",
  USAGE_UNSETTLED: "This month still has unfinished calculation requests. Reconcile them before preparing a draft.",
  USAGE_MISMATCH: "Usage does not reconcile with completed and failed calculation records. Review the ledger before preparing a draft.",
  INVALID_REFERENCE: "The payment, subscription or invoice does not match this tenant and billing draft.", REFERENCE_CONFLICT: "This draft already has a different immutable payment reference.",
  unauthenticated: "Sign in to view your business billing drafts.", forbidden: "Only the authorized owner administrator can link billing references."
};
export const businessBillingCopy: Record<Locale, typeof en> = {
  en,
  hi: {
    title: "मासिक बिलिंग मसौदे", disclosure: "ये केवल आंतरिक उपयोग के मसौदे हैं। व्यावसायिक शर्तें और कर व्यवस्था अभी स्वीकृत नहीं हैं। कोई चालान जारी नहीं होता और कोई भुगतान नहीं लिया जाता।",
    period: "पूरा हो चुका UTC महीना", prepare: "बिलिंग मसौदा बनाएँ", refresh: "बिलिंग मसौदे फिर देखें", download: "मसौदा JSON डाउनलोड करें",
    noPeriods: "किसी पूरे हो चुके महीने का उपयोग उपलब्ध नहीं है।", noDrafts: "अभी कोई बिलिंग मसौदा नहीं बना है।", loading: "बिलिंग मसौदे लोड हो रहे हैं…",
    reference: "मसौदे का संदर्भ", units: "पूरी हुई इकाइयाँ", subtotal: "उपयोग का उप-योग (कर अभी तय नहीं)", tax: "कर और देय कुल राशि: अभी तय नहीं",
    blocked: "व्यावसायिक और कर व्यवस्था की स्वीकृति तक मसौदा रुका है", saved: "बिलिंग मसौदा बनने की पुष्टि हुई। कोई चालान या शुल्क नहीं बना।",
    unconfirmed: "मसौदे के अनुरोध की पुष्टि नहीं हुई। फिर कोशिश करने से पहले रीफ़्रेश करके पुराने मसौदे देखें।", unavailable: "बिलिंग मसौदे उपलब्ध नहीं हैं।",
    UNAVAILABLE: "बिलिंग मसौदे बनाना बंद है या सत्यापित रजिस्ट्री उपलब्ध नहीं है।", NOT_FOUND: "माँगा गया व्यावसायिक उपयोग या मसौदा नहीं मिला।",
    INACTIVE_TENANT: "नए मसौदे और संदर्भ जोड़ने के लिए सक्रिय, वैध अनुबंध चाहिए।", PERIOD_OPEN: "पूरा हो चुका UTC महीना चुनें। चालू या भविष्य का महीना बंद नहीं किया जा सकता।",
    USAGE_UNSETTLED: "इस महीने के कुछ गणना अनुरोध अधूरे हैं। मसौदा बनाने से पहले उनका मिलान करें।",
    USAGE_MISMATCH: "उपयोग का मिलान पूरी और असफल गणनाओं से नहीं हुआ। मसौदा बनाने से पहले लेजर जाँचें।",
    INVALID_REFERENCE: "भुगतान, सदस्यता या चालान का इस व्यावसायिक खाते और मसौदे से मिलान नहीं हुआ।", REFERENCE_CONFLICT: "इस मसौदे से पहले ही दूसरा अपरिवर्तनीय भुगतान संदर्भ जुड़ा है।",
    unauthenticated: "अपने व्यावसायिक बिलिंग मसौदे देखने के लिए साइन इन करें।", forbidden: "केवल अधिकृत मालिक व्यवस्थापक बिलिंग संदर्भ जोड़ सकता है।"
  },
  hinglish: {
    title: "Monthly billing drafts", disclosure: "Yeh sirf internal usage drafts hain. Commercial terms aur tax treatment abhi approved nahi hain. Koi invoice issue ya payment collect nahi hota.",
    period: "Poora ho chuka UTC month", prepare: "Billing draft banayein", refresh: "Billing drafts refresh karein", download: "Draft JSON download karein",
    noPeriods: "Kisi poore ho chuke month ka usage available nahi hai.", noDrafts: "Abhi koi billing draft nahi bana hai.", loading: "Billing drafts load ho rahe hain…",
    reference: "Draft reference", units: "Complete hui units", subtotal: "Usage subtotal (tax abhi tay nahi)", tax: "Tax aur payable total: abhi tay nahi",
    blocked: "Commercial aur tax configuration approve hone tak draft blocked hai", saved: "Billing draft confirm hua. Koi invoice ya charge nahi bana.",
    unconfirmed: "Draft request confirm nahi hui. Retry se pehle refresh karke existing drafts dekhein.", unavailable: "Billing drafts available nahi hain.",
    UNAVAILABLE: "Billing drafts banana disabled hai ya reviewed registry available nahi hai.", NOT_FOUND: "Requested business usage ya draft nahi mila.",
    INACTIVE_TENANT: "Naye drafts aur references ke liye active, unexpired contract chahiye.", PERIOD_OPEN: "Poora ho chuka UTC month chunein. Current ya future month close nahi ho sakta.",
    USAGE_UNSETTLED: "Is month mein calculation requests unfinished hain. Draft se pehle unka reconciliation karein.",
    USAGE_MISMATCH: "Usage completed aur failed calculations se match nahi karta. Draft se pehle ledger review karein.",
    INVALID_REFERENCE: "Payment, subscription ya invoice is tenant aur billing draft se match nahi karta.", REFERENCE_CONFLICT: "Is draft ka alag immutable payment reference pehle se hai.",
    unauthenticated: "Apne business billing drafts ke liye sign in karein.", forbidden: "Sirf authorized owner administrator billing references link kar sakta hai."
  }
};

export function businessBillingLocale(request: Request): Locale {
  try {
    const cookie = request.headers.get("cookie")?.split(";").map(value => value.trim()).find(value => value.startsWith("naksharix-language="));
    return normalizeLocale(cookie ? decodeURIComponent(cookie.slice("naksharix-language=".length)) : null);
  } catch { return "en"; }
}
export function billingErrorCode(value: unknown): BillingErrorCode | null {
  return typeof value === "string" && ["UNAVAILABLE", "NOT_FOUND", "INACTIVE_TENANT", "PERIOD_OPEN", "USAGE_UNSETTLED", "USAGE_MISMATCH", "INVALID_REFERENCE", "REFERENCE_CONFLICT"].includes(value) ? value as BillingErrorCode : null;
}
