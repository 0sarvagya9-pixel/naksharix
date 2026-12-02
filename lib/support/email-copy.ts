import type { Locale } from "@/lib/i18n";
import { selectCopy, type LocalizedCopy } from "@/lib/i18n-copy";

const messages = {
  subject: ["Naksharix Support: New response to your ticket", "Naksharix सहायता: आपके अनुरोध का नया उत्तर", "Naksharix Support: Aapki request ka naya reply"],
  greeting: ["Namaste,", "नमस्ते,", "Namaste,"],
  replied: ["A member of the Naksharix support team has replied to your support ticket.", "Naksharix सहायता दल ने आपके सहायता अनुरोध का उत्तर दिया है।", "Naksharix support team ne aapki support request ka reply diya hai."],
  reference: ["Reference", "संदर्भ", "Reference"],
  action: ["Read the response securely after signing in", "प्रवेश करके उत्तर सुरक्षित रूप से पढ़ें", "Sign in karke reply securely padhein"],
  privacy: ["We do not include private ticket messages, birth details, OTPs or passwords in this notification.", "इस सूचना में निजी संदेश, जन्म विवरण, OTP या पासवर्ड शामिल नहीं हैं।", "Is notification mein private messages, birth details, OTP ya password shaamil nahi hain."],
  receipt: ["Provider acceptance of this message does not prove inbox delivery.", "ईमेल सेवा द्वारा स्वीकार किया जाना inbox तक पहुँचने का प्रमाण नहीं है।", "Email provider ka accept karna inbox delivery ka proof nahi hai."],
} satisfies Record<string, LocalizedCopy>;

export function supportReplyEmail(locale: Locale, reference: string, url: string) {
  const copy = selectCopy(messages, locale);
  return {
    subject: copy.subject,
    text: [
      copy.greeting, "", copy.replied, `${copy.reference}: ${reference}`,
      `${copy.action}: ${url}`, "", copy.privacy, copy.receipt,
    ].join("\n"),
  };
}
