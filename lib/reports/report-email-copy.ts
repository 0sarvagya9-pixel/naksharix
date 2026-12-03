import { selectCopy, type LocalizedCopy } from "@/lib/i18n-copy";
import type { Locale } from "@/lib/i18n";

const messages = {
  ready: ["Your personalized report is ready for secure download. Sign in to your Naksharix account to access your private PDF.", "आपकी व्यक्तिगत रिपोर्ट तैयार है। सुरक्षित PDF डाउनलोड करने के लिए अपने Naksharix खाते में साइन इन करें।", "Aapki personalized report ready hai. Secure PDF download ke liye apne Naksharix account mein sign in karein."],
  button: ["Download your PDF report", "अपनी PDF रिपोर्ट डाउनलोड करें", "Apni PDF report download karein"],
  subject: ["Your Naksharix report is ready", "आपकी नक्षरिक्ष रिपोर्ट तैयार है", "Aapki Naksharix report ready hai"],
  tagline: ["Personalized reports · Private & secure", "व्यक्तिगत रिपोर्ट · निजी और सुरक्षित", "Aapki personal report · Private aur surakshit"],
  referenceLabel: ["Request reference", "अनुरोध संख्या", "Request sankhya"],
  supportLabel: ["Support", "सहायता", "Madad"],
  privacy: ["For privacy, this report requires your account sign-in. You can also access it through My Readings or your profile.", "आपकी गोपनीयता के लिए इस रिपोर्ट को खोलने से पहले खाते में साइन इन करना ज़रूरी है। यह आपकी प्रोफ़ाइल के रिपोर्ट अनुभाग में भी उपलब्ध है।", "Aapki privacy ke liye report kholne se pehle account mein sign in karna zaroori hai. Report aapki profile ke reports section mein bhi mil jayegi."],
  disclaimer: ["Astrology and numerology are reflective guidance, not guaranteed outcomes or professional advice.", "ज्योतिष और अंक ज्योतिष आत्मचिंतन के साधन हैं; निश्चित परिणाम या पेशेवर सलाह नहीं।", "Jyotish aur numerology aatma-chintan ke saadhan hain; pakke natije ya professional salah nahi."],
  fallbackTitle: ["Personalized Astrology Report", "व्यक्तिगत ज्योतिष रिपोर्ट", "Aapki personalized jyotish report"],
  greeting: ["Namaste", "नमस्ते", "Namaste"],
  version: ["Version", "संस्करण", "Sanskaran"],
} satisfies Record<string, LocalizedCopy>;

export function reportEmailCopy(locale: Locale) {
  return selectCopy(messages, locale);
}
