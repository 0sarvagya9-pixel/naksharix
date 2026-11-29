import { emailCategory } from "@/lib/admin/operations-control-copy";
import { type Locale } from "@/lib/i18n";
import { readLanguageFromRequest } from "@/lib/server-language";

/** Use the same saved UI cookie as other request-localized messages. */
export function diagnosticEmailLanguage(request: Request): Locale {
  try {
    return readLanguageFromRequest(request);
  } catch (error) {
    // A malformed preference cookie must not turn an authorized diagnostic
    // into a server failure or let a caller supply arbitrary message content.
    if (error instanceof URIError) return "en";
    throw error;
  }
}

const copy = {
  en: {
    suiteHeading: "NAKSHARIX — PRODUCTION TRANSACTIONAL EMAIL RECEIPT TEST",
    synthetic: "Synthetic template only. No real OTP, order, Puja, appointment, report, payment or customer action occurred.",
    inspect: "Please confirm receipt in Inbox/Promotions/Spam and inspect SPF, DKIM and DMARC in full message headers.",
    boundary: "Provider acceptance is not proof of inbox delivery.",
    singleSubject: "NAKSHARIX admin email delivery verification",
    singleText: "NAKSHARIX administrator-requested email test. If this message reached your inbox, record the date and verify the sender's SPF/DKIM/DMARC alignment. Provider acceptance alone does not prove inbox delivery. This message does not confirm a booking, payment or order."
  },
  hi: {
    suiteHeading: "NAKSHARIX — प्रोडक्शन ईमेल पहुँच की जाँच",
    synthetic: "यह केवल जाँच के लिए बनाया गया नमूना संदेश है। कोई वास्तविक OTP जारी नहीं हुआ और कोई ऑर्डर, पूजा, अपॉइंटमेंट, रिपोर्ट, भुगतान या ग्राहक कार्रवाई नहीं हुई।",
    inspect: "इनबॉक्स, प्रमोशन्स या स्पैम में संदेश मिलने की पुष्टि करें और पूरे संदेश हेडर में SPF, DKIM तथा DMARC जाँचें।",
    boundary: "प्रदाता की स्वीकृति इनबॉक्स में संदेश पहुँचने का प्रमाण नहीं है।",
    singleSubject: "NAKSHARIX एडमिन ईमेल डिलीवरी जाँच",
    singleText: "NAKSHARIX एडमिन के अनुरोध पर भेजा गया जाँच ईमेल। यदि यह संदेश आपके इनबॉक्स में पहुँचा है, तो तारीख दर्ज करें और भेजने वाले के SPF, DKIM तथा DMARC मिलान की जाँच करें। केवल प्रदाता की स्वीकृति इनबॉक्स में संदेश पहुँचने का प्रमाण नहीं है। यह संदेश किसी बुकिंग, भुगतान या ऑर्डर की पुष्टि नहीं करता।"
  },
  hinglish: {
    suiteHeading: "NAKSHARIX — PRODUCTION EMAIL RECEIPT KI JAANCH",
    synthetic: "Yeh sirf jaanch ke liye banaya gaya sample message hai. Koi real OTP issue nahi hua aur koi order, Puja, appointment, report, payment ya customer action nahi hua.",
    inspect: "Inbox, Promotions ya Spam mein message milne ki pushti karein aur poore message headers mein SPF, DKIM aur DMARC check karein.",
    boundary: "Provider acceptance inbox mein message pahunchne ka proof nahi hai.",
    singleSubject: "NAKSHARIX admin email delivery ki jaanch",
    singleText: "NAKSHARIX admin ke request par bheja gaya test email. Agar yeh message aapke inbox mein pahuncha hai, to date record karein aur sender ka SPF/DKIM/DMARC alignment check karein. Sirf provider acceptance inbox delivery ka proof nahi hai. Yeh message kisi booking, payment ya order ki pushti nahi karta."
  }
} as const;

export function diagnosticSuiteEmailMessage(locale: Locale, index: number) {
  const category = emailCategory(index, locale);
  if (!Number.isInteger(index) || !category) throw new RangeError("INVALID_DIAGNOSTIC_EMAIL_CATEGORY");
  const message = copy[locale];
  return {
    // Keep the established diagnostic subject prefix for mailbox matching.
    subject: `[NAKSHARIX REAL EMAIL TEST ${index}/11] ${category}`,
    text: [message.suiteHeading, category, message.synthetic, message.inspect, message.boundary].join("\n")
  };
}

export function diagnosticSingleEmailMessage(locale: Locale) {
  return { subject: copy[locale].singleSubject, text: copy[locale].singleText };
}
