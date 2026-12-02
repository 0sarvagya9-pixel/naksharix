import type { Locale } from "@/lib/i18n";
import { selectCopy, type LocalizedCopy } from "@/lib/i18n-copy";

const words = {
  revenueOps: ["Revenue Ops", "राजस्व प्रबंधन", "Revenue manage karein"],
  revenueTitle: ["Admin Revenue Dashboard", "राजस्व डैशबोर्ड", "Revenue ka dashboard"],
  paid: ["Payments marked paid", "भुगतान किए गए के रूप में दर्ज राशि", "Paid darj hui rakam"],
  pendingPayments: ["Pending payments", "लंबित भुगतान", "Baaki payments"],
  invoices: ["Invoices", "चालान", "Invoices"],
  subscriptions: ["Active subscriptions", "सक्रिय सदस्यताएँ", "Active subscriptions"],
  captured: ["Captured live report orders", "प्राप्त भुगतान वाले वास्तविक रिपोर्ट ऑर्डर", "Live report orders jinka payment mil chuka hai"],
  exclusions: ["The report-order count excludes recorded refunds and test payments.", "रिपोर्ट ऑर्डर की गिनती से दर्ज की गई धनवापसी और परीक्षण भुगतान बाहर रखे गए हैं।", "Report orders ki ginti se darj refunds aur test payments hata diye gaye hain."],
  reconcile: ["Paid report orders needing reconciliation", "भुगतान वाले रिपोर्ट ऑर्डर जिनका मिलान बाकी है", "Paid report orders jinka milaan baaki hai"],
  recentPayments: ["Recent payments", "हाल के भुगतान", "Haal ke payments"],
  noPayments: ["No payments recorded yet.", "अभी कोई भुगतान दर्ज नहीं है।", "Abhi koi payment darj nahi hai."],
  financeOps: ["Finance Ops", "वित्तीय संचालन", "Finance ka kaam"],
  payoutTitle: ["Admin Payout Dashboard", "भुगतान वितरण डैशबोर्ड", "Payout ka dashboard"],
  gross: ["Gross", "कुल अर्जित राशि", "Kul kamaai"],
  paidOut: ["Paid", "वितरित राशि", "Di gayi rakam"],
  pending: ["Pending", "देय राशि", "Baaki rakam"],
  noBalance: ["No pending payout balances found.", "कोई बकाया वितरण राशि नहीं मिली।", "Koi payout baaki nahi mila."],
  recentPayouts: ["Recent payout records", "हाल के भुगतान वितरण रिकॉर्ड", "Haal ke payout records"],
  noPayouts: ["No payouts recorded yet.", "अभी कोई भुगतान वितरण दर्ज नहीं है।", "Abhi koi payout darj nahi hai."],
} as const satisfies Record<string, LocalizedCopy>;

export const financeCopy = (locale: Locale) => selectCopy(words, locale);

export function financeAmount(value: number | string | null, currency: string, locale: Locale) {
  if (value === null || value === "" || !Number.isFinite(Number(value))) return "—";
  const regional = locale === "hi" ? "hi-IN" : "en-IN";
  if (!/^[A-Z]{3}$/.test(currency)) return new Intl.NumberFormat(regional).format(Number(value)) + " " + currency;
  return new Intl.NumberFormat(regional, { style: "currency", currency, currencyDisplay: "code" }).format(Number(value));
}
