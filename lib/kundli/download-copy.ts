import type { Locale } from "@/lib/i18n";
import { selectCopy, type LocalizedCopy } from "@/lib/i18n-copy";

const pdfErrors = {
  invalidRequest: ["Invalid PDF request body", "PDF अनुरोध में अमान्य जानकारी है।", "PDF request mein invalid details hain."],
  signInRequired: ["Sign in to download a purchased saved Kundli.", "खरीदी हुई सहेजी गई कुंडली डाउनलोड करने के लिए साइन इन करें।", "Purchased saved Kundli download karne ke liye sign in karein."],
  savedReportRequired: ["Select a purchased saved Kundli from your account.", "अपने खाते से खरीदी हुई सहेजी गई कुंडली चुनें।", "Apne account se purchased saved Kundli chunein."],
  savedReportNotFound: ["Saved report not found", "सहेजी गई रिपोर्ट नहीं मिली।", "Saved report nahi mili."],
  entitlementRequired: ["This saved report has no verified unrefunded premium entitlement. Review Payment History before paying again.", "इस सहेजी गई रिपोर्ट के लिए ऐसी प्रीमियम पहुँच सत्यापित नहीं हुई है जिसका भुगतान वापस न किया गया हो। दोबारा भुगतान करने से पहले भुगतान इतिहास देखें।", "Is saved report ke liye aisi Premium access verify nahi hui hai jiska payment refund na hua ho. Dobara payment karne se pehle Payment History dekhein."],
  missingPayload: ["Missing kundli report payload", "कुंडली रिपोर्ट का विवरण नहीं मिला। कुंडली दोबारा बनाएँ।", "Kundli report ki details nahi mili. Kundli dobara banayein."],
  generationFailed: ["Could not generate the requested Kundli PDF. Please try again.", "कुंडली की PDF नहीं बन पाई। कृपया फिर प्रयास करें।", "Kundli ki PDF nahi ban paayi. Kripya phir try karein."]
} satisfies Record<string, LocalizedCopy>;

const savedActions = {
  downloadPremium: ["Download Premium PDF", "प्रीमियम PDF डाउनलोड करें", "Premium PDF download karein"],
  premiumActive: ["Premium Active", "प्रीमियम सक्रिय", "Premium active hai"],
  paymentReview: ["Payment requires review. Do not pay again.", "भुगतान की जाँच बाकी है। दोबारा भुगतान न करें।", "Payment ki review baaki hai. Dobara payment na karein."],
  unlockPremium: ["Unlock Premium", "प्रीमियम अनलॉक करें", "Premium unlock karein"],
  delete: ["Delete", "हटाएँ", "Delete karein"],
  deleting: ["Deleting…", "हटाया जा रहा है…", "Delete ho raha hai…"],
  confirmDelete: ["Are you sure you want to delete this saved report?", "क्या आप इस सहेजी गई रिपोर्ट को हटाना चाहते हैं?", "Kya aap is saved report ko delete karna chahte hain?"],
  deleteFailed: ["Could not delete this saved report. Please try again.", "सहेजी गई रिपोर्ट नहीं हट पाई। कृपया फिर प्रयास करें।", "Saved report delete nahi ho paayi. Kripya phir try karein."]
} satisfies Record<string, LocalizedCopy>;

export type KundliPdfError = keyof typeof pdfErrors;
export const kundliPdfErrorCopy = (locale: Locale) => selectCopy(pdfErrors, locale);
export const savedKundliActionCopy = (locale: Locale) => selectCopy(savedActions, locale);
