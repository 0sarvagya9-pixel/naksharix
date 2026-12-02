import type { HoroscopeContent } from "./types";
import { shortHoroscopeColors } from "./short-period-locales";

type ReadingLocale = "hi" | "hinglish";
const themes = {
  hi: ["नेतृत्व", "सहयोग", "अभिव्यक्ति", "अनुशासन", "बदलाव के साथ ढलना", "ज़िम्मेदारी", "आत्मचिंतन", "प्रबंधन", "करुणा"],
  hinglish: ["leadership", "sahyog", "apni baat rakhna", "anushasan", "badlav ke saath dhalna", "zimmedari", "khud par vichaar", "prabandhan", "karuna"],
};

export function localizedChineseReading(animal: string, index: number, locale: ReadingLocale): HoroscopeContent {
  const markers = { luckyColor: shortHoroscopeColors[locale][index], luckyNumber: String(index % 9 + 1) };
  if (locale === "hi") return {
    title: `${animal} का चीनी राशिफल 2026`, subtitle: `${animal} के लिए 2026 के सामान्य संकेत`,
    overview: `चीनी राशिचक्र में ${animal} के लिए इस वर्ष का विषय है धैर्य से योजना बनाना, उपयोगी संपर्क बनाए रखना और अपने कौशल पर काम करना। इसे सांस्कृतिक परंपरा से जुड़ा चिंतन मानें। यह भविष्य की गारंटी नहीं है।`,
    sections: [
      { title: "काम और अवसर", body: "अपने कौशल का नियमित अभ्यास करें और काम की सीमाएँ स्पष्ट रखें। नया काम लेने से पहले देखें कि आप उसे कितना समय दे सकते हैं।" },
      { title: "धन और खर्च", body: "बचत की योजना बनाएँ और कोई बड़ा वित्तीय दायित्व लेने से पहले उसके खर्च और शर्तें समझें।" },
      { title: "प्रेम और रिश्ते", body: "महत्त्वपूर्ण बात के लिए सही समय चुनें, ईमानदारी से संवाद करें और रोज़मर्रा में किए छोटे वादे निभाएँ।" },
      { title: "सेहत और संतुलन", body: "दिनचर्या, आराम और तनाव सँभालने पर ध्यान दें। यह सामान्य सुझाव है। स्वास्थ्य संबंधी सलाह के लिए डॉक्टर से बात करें।" },
      { title: "साल के लिए सुझाव", body: "एक-एक काम पूरा करें, अपनी ज़िम्मेदारियाँ लिखें और ऐसे लोगों व कामों को समय दें जो आपकी दीर्घकालीन प्राथमिकताओं के अनुकूल हों।" },
    ],
    ...markers, remedy: "हफ़्ते में एक बार रुककर सोचें। नई ज़िम्मेदारी लेने से पहले एक लंबित काम पूरा करें।",
    dos: ["वादा करने से पहले योजना बनाएँ", "साफ़ और व्यावहारिक बातें करें", "आराम के लिए समय रखें"],
    donts: ["जोखिम भरे छोटे रास्तों से बचें", "व्यावहारिक ब्योरे अनदेखे न करें", "जल्दबाज़ी को भाग्य का संकेत न मानें"],
  };
  return {
    title: `${animal} ka Chinese Rashifal 2026`, subtitle: `${animal} ke liye 2026 ke aam sanket`,
    overview: `${animal} ke liye is saal ka vishay hai dhairya se planning, upyogi sampark aur apni skills par kaam. Isse ek saanskritik parampara par sochne ka mauka samjhein. Yeh bhavishya ki guarantee nahi hai.`,
    sections: [
      { title: "Kaam aur mauke", body: "Apni skills ki regular practice karein aur kaam ki boundaries saaf rakhein. Naya kaam lene se pehle apna samay dekhein." },
      { title: "Paise aur kharch", body: "Bachat ki planning karein. Koi badi financial zimmedari lene se pehle uski laagat aur shartein dekhein." },
      { title: "Pyaar aur rishte", body: "Zaroori baat ke liye sahi samay chunein, imaandari se baat karein aur roz ke chhote vaade nibhaayein." },
      { title: "Sehat aur santulan", body: "Routine, aaraam aur tanaav sambhalne par dhyaan dein. Yeh aam sujhav hai. Medical salah ke liye doctor se baat karein." },
      { title: "Saal ka sujhav", body: "Ek-ek kaam poora karein, apni zimmedariyan likhein aur aise rishte aur projects chunein jo aapke lambe samay ke goals se milte hon." },
    ],
    ...markers, remedy: "Hafte mein ek baar rukkar sochein. Nayi zimmedari lene se pehle ek pending kaam poora karein.",
    dos: ["Vaada karne se pehle plan karein", "Baat saaf aur practical rakhein", "Aaraam ka samay rakhein"],
    donts: ["Risky shortcuts se bachein", "Practical details nazarandaaz na karein", "Jaldi ko kismat ka ishara na samjhein"],
  };
}

export function localizedMonthlyNumber(number: number, locale: ReadingLocale): HoroscopeContent {
  const theme = themes[locale][number - 1];
  const markers = { luckyColor: shortHoroscopeColors[locale][number - 1], luckyNumber: String(number) };
  if (locale === "hi") return {
    title: `अंक ${number} का मासिक अंकफल`, subtitle: `अंक ${number} के लिए इस महीने का सामान्य मार्गदर्शन`,
    overview: `अंक ज्योतिष की इस पद्धति में अंक ${number} के लिए महीने का विषय है ${theme}। सोचें कि अपने इरादे पर अमल करने के लिए आप क्या कर सकते हैं। केवल किसी अंक से नतीजा तय नहीं होता।`,
    sections: [
      { title: "काम और लक्ष्य", body: `${theme} के विषय को अपने काम से जोड़ें। एक प्राथमिकता तय करें और उस पर नियमित ध्यान दें।` },
      { title: "पैसे की योजना", body: "खर्च पर नज़र डालें। भावनाओं में आकर फैसला लेने से बचें और उतने ही वादे करें जितने आप निभा सकें।" },
      { title: "रिश्ते", body: "अपनी बात सीधे और धैर्य से कहें। यह भी देखें कि सामने वाला बात करने के लिए तैयार है या नहीं।" },
      { title: "सेहत और ऊर्जा", body: "नींद, पानी और काम की गति का ध्यान रखें। ये सामान्य सुझाव हैं। किसी स्वास्थ्य समस्या के लिए डॉक्टर से सलाह लें।" },
    ],
    ...markers, remedy: "महीने का एक इरादा लिखें। हर सोमवार उसकी समीक्षा करें और उस हफ़्ते के लिए एक कदम तय करें।",
    dos: ["एक प्राथमिकता चुनें", "अपनी आदतों का छोटा लेखा रखें", "अपनी बात स्पष्ट कहें"],
    donts: ["तुरंत नतीजों की उम्मीद न रखें", "कोशिश को कई दिशाओं में न बाँटें", "डर के कारण बड़े बदलाव न करें"],
  };
  return {
    title: `Ank ${number} ka maasik ankphal`, subtitle: `Ank ${number} ke liye is mahine ka aam margdarshan`,
    overview: `Is numerology paddhati mein ank ${number} ka is mahine ka vishay hai ${theme}. Apne iraade par amal ke liye ek practical kadam chunein. Sirf ank se nateeja tay nahi hota.`,
    sections: [
      { title: "Kaam aur goals", body: `Apne kaam mein ${theme} ki bhoomika par sochein. Ek priority tay karein aur us par regular kaam karein.` },
      { title: "Paison ki planning", body: "Kharch dekhein, jazbaat mein faisla lene se bachein aur utni hi zimmedari lein jitni nibha sakein." },
      { title: "Rishte", body: "Apni baat seedhe aur dhairya se kahein. Saamne waale ko bhi jawab dene ka samay dein." },
      { title: "Sehat aur energy", body: "Neend, paani aur kaam ki raftaar ka dhyaan rakhein. Yeh aam sujhav hai. Sehat ki dikkat ho to doctor ki salah lein." },
    ],
    ...markers, remedy: "Mahine ka ek iraada likhein. Har Somvaar use dekhein aur us hafte ke liye ek practical kadam chunein.",
    dos: ["Ek priority chunein", "Aadaton ka chhota record rakhein", "Apni baat saaf kahein"],
    donts: ["Turant nateeje ki ummeed na rakhein", "Mehnat ko bahut si dishaon mein na baantein", "Darr mein bade badlav na karein"],
  };
}
