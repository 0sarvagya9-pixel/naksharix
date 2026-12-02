import { festivalHindi } from "@/lib/seo-seasonal";
import { findPujaTopic } from "@/lib/puja/service-catalogue";
import type { Locale } from "@/lib/i18n";
import { selectCopy, type LocalizedCopy } from "@/lib/i18n-copy";
import { PUJA_STATUS_NOTICES } from "@/lib/puja/customer-notices";

const messages = {
  greeting: ["Namaste,", "नमस्ते,", "Namaste,"],
  requestSubject: ["NAKSHARIX Puja request received — no payment due", "NAKSHARIX पूजा अनुरोध प्राप्त हुआ — अभी भुगतान देय नहीं है", "NAKSHARIX Puja request mili hai — abhi payment due nahi hai"],
  paidSubject: ["NAKSHARIX Puja payment verified — booking reference", "NAKSHARIX पूजा भुगतान सत्यापित — बुकिंग संदर्भ", "NAKSHARIX Puja payment verify hua — booking reference"],
  refundSubject: ["NAKSHARIX — Puja refund processed", "NAKSHARIX — पूजा का रिफंड संसाधित", "NAKSHARIX — Puja refund process hua"],
  topic: ["Puja", "पूजा", "Puja"],
  catalogueTopic: ["Puja (catalog spelling)", "पूजा (सूची में दर्ज मूल नाम)", "Puja (catalog ki original spelling)"],
  eventDate: ["Event date", "आयोजन की तारीख", "Event ki date"],
  eventPending: ["The ceremony time and Pandit are still awaiting confirmation.", "पूजा के समय और पंडित की पुष्टि अभी बाकी है।", "Puja ka samay aur Pandit abhi confirm hone baaki hain."],
  reference: ["Puja reference", "पूजा का संदर्भ", "Puja ka reference"],
  paid: ["Your Naksharix Puja payment has been verified and recorded.", "आपकी नक्षरिक्स पूजा का भुगतान सत्यापित कर दर्ज कर लिया गया है।", "Aapki Naksharix Puja ka payment verify karke record kar liya gaya hai."],
  paidAmount: ["Paid amount", "भुगतान की गई राशि", "Payment ki gayi amount"],
  ceremonyStatus: ["Recorded ceremony status", "पूजा की दर्ज स्थिति", "Puja ki recorded status"],
  paidProof: ["A captured payment does not confirm that the ceremony has occurred.", "प्राप्त भुगतान से यह पुष्टि नहीं होती कि पूजा पूरी हो गई है।", "Captured payment se yeh confirm nahi hota ki Puja ho chuki hai."],
  refunded: ["Your payment provider has processed the full refund for your Naksharix Puja booking.", "भुगतान प्रदाता ने आपकी नक्षरिक्स पूजा बुकिंग का पूरा रिफंड संसाधित कर दिया है।", "Payment provider ne aapki Naksharix Puja booking ka poora refund process kar diya hai."],
  refundAmount: ["Refund amount", "रिफंड की राशि", "Refund ki amount"],
  refundReference: ["Provider refund reference", "प्रदाता का रिफंड संदर्भ", "Provider ka refund reference"],
  refundTiming: ["Bank or UPI credit timing depends on the payment provider and bank.", "बैंक या UPI खाते में राशि आने का समय भुगतान प्रदाता और बैंक पर निर्भर है।", "Bank ya UPI account mein amount aane ka samay payment provider aur bank par depend karta hai."],
  account: ["View the request after signing in", "साइन इन करके अनुरोध देखें", "Sign in karke request dekhein"],
  support: ["Support", "सहायता", "Support"],
  credentials: ["Keep your OTP, PIN, password and card details private.", "अपना OTP, PIN, पासवर्ड और कार्ड विवरण गोपनीय रखें।", "Apna OTP, PIN, password aur card details private rakhein."],
  REQUESTED: ["Requested", "अनुरोध प्राप्त", "Request mili hai"],
  CONFIRMED: ["Confirmed", "पुष्टि दर्ज", "Confirmation record hui"],
  SCHEDULED: ["Scheduled", "समय तय", "Samay tay hai"],
  IN_PROGRESS: ["In progress", "जारी", "Jaari hai"],
  COMPLETED: ["Completed", "पूरा होना दर्ज", "Completion record hui"],
  REJECTED: ["Rejected", "अस्वीकृत", "Accept nahi hui"],
  CANCELED: ["Canceled", "रद्द", "Cancel hui"],
  ACCEPTED: ["Accepted", "स्वीकृति दर्ज", "Acceptance record hui"],
  PAYMENT_PENDING: ["Payment pending", "भुगतान लंबित", "Payment pending hai"],
  PAID: ["Payment recorded", "भुगतान दर्ज", "Payment record hua"]
} satisfies Record<string, LocalizedCopy>;

type PujaEmail = { locale: Locale; reference: string; accountUrl: string } & (
  | { kind: "request"; topic: string; topicId?: string; event?: { date: string; city: string } }
  | { kind: "paid"; amount: number; status: string }
  | { kind: "refund"; amount: number; refundReference: string }
);

/** A customer-facing name must identify the exact item from the service catalogue.
 * Reuse only released festival names. Private translation candidates stay in review.
 */
export function pujaReceiptTopic(id: string | undefined, original: string, locale: Locale) {
  if (locale === "en") return {name: original, catalogueSpelling: false};
  const topic = id ? findPujaTopic(id) : undefined;
  if (locale === "hi" && topic?.name === original && original.endsWith(" Puja")) {
    const base = original.slice(0, -" Puja".length);
    const source = Object.hasOwn(festivalHindi, original) ? festivalHindi[original]
      : Object.hasOwn(festivalHindi, base) ? festivalHindi[base] : undefined;
    if (source) {
      const noun = selectCopy(messages, locale).topic;
      return {name: source.endsWith(noun) ? source : source + " " + noun, catalogueSpelling: false};
    }
  }
  return {name: original, catalogueSpelling: true};
}

export function pujaTransactionEmail(input: PujaEmail) {
  const copy = selectCopy(messages, input.locale);
  const regionalLocale = input.locale === "hi" ? "hi-IN" : "en-IN";
  const reference = `${copy.reference}: ${input.reference}`;
  const trailing = [
    `${copy.account}: ${input.accountUrl}`, "", `${copy.support}: care@naksharix.com`, copy.credentials
  ];
  if (input.kind === "request") {
    const note = PUJA_STATUS_NOTICES.REQUESTED[input.locale];
    const topic = pujaReceiptTopic(input.topicId, input.topic, input.locale);
    const topicLabel = topic.catalogueSpelling ? copy.catalogueTopic : copy.topic;
    const event = input.event ? [
      `${copy.eventDate}: ${new Intl.DateTimeFormat(regionalLocale, { dateStyle: "long", timeZone: "Asia/Kolkata" }).format(new Date(input.event.date + "T12:00:00+05:30"))} (IST) · ${input.event.city}`,
      copy.eventPending
    ] : [];
    return { subject: copy.requestSubject, text: [copy.greeting, "", note, `${topicLabel}: ${topic.name}`, reference, ...event, ...trailing].join("\n") };
  }
  const amount = new Intl.NumberFormat(regionalLocale, { style: "currency", currency: "INR" }).format(input.amount);
  if (input.kind === "paid") {
    const status = ["REQUESTED", "CONFIRMED", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "REJECTED", "CANCELED", "ACCEPTED", "PAYMENT_PENDING", "PAID"] as const;
    const recordedStatus = status.find(value => value === input.status);
    const state = recordedStatus ? [`${copy.ceremonyStatus}: ${copy[recordedStatus]}`] : [];
    return { subject: copy.paidSubject, text: [copy.greeting, "", copy.paid, reference, `${copy.paidAmount}: ${amount}`, ...state, copy.paidProof, ...trailing].join("\n") };
  }
  return { subject: copy.refundSubject, text: [copy.greeting, "", copy.refunded, reference, `${copy.refundAmount}: ${amount}`, `${copy.refundReference}: ${input.refundReference}`, copy.refundTiming, ...trailing].join("\n") };
}
