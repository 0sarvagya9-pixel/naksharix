import type { HoroscopeContent, HoroscopeOption } from "./types";

type Locale = "hi" | "hinglish";
type Period = "daily" | "weekly" | "monthly" | "weekly-love";
type Tone = readonly [outlook: string, work: string, relationship: string];

// The same sign themes drive the English reading: strength, balance, work and relationships.
const signThemes: Record<Locale, Record<string, Tone>> = {
  hi: {
    aries: ["पहल करने से पहले एक बार ठहरकर सोचें।", "काम की अगुआई करें तो पहले ज़िम्मेदारियाँ तय कर लें।", "जवाब देने से पहले सामने वाले की बात पूरी सुनें।"],
    taurus: ["लगातार कोशिश जारी रखें और ज़रूरत पड़ने पर अपना तरीका बदलें।", "काम जल्दी निपटाने के दबाव में उसकी गुणवत्ता से समझौता न करें।", "अपनी भावनाएँ सीधे और सहज शब्दों में कहें।"],
    gemini: ["बातचीत की अपनी खूबी को किसी एक अहम मुद्दे पर लगाएँ।", "ऐसी एक बातचीत चुनें जिससे रुका हुआ काम आगे बढ़ सके।", "जो कहना चाहते हैं उसे साफ़ कहें ताकि मिला-जुला संकेत न जाए।"],
    cancer: ["दूसरों की परवाह करते हुए अपनी सीमाओं का भी ध्यान रखें।", "शांत मन से योजना बनाएँ और एक समय में एक काम करें।", "अपनी ज़रूरतें बिना आरोप लगाए बताएँ।"],
    leo: ["आत्मविश्वास के साथ दूसरों की राय के लिए भी जगह रखें।", "अगुआई करते हुए टीम को फ़ैसले में शामिल करें।", "अपनापन दिखाएँ और दूसरे व्यक्ति को अपनी पसंद चुनने दें।"],
    virgo: ["बारीकियों पर ध्यान देते हुए अपने प्रति भी नरमी बरतें।", "एक ज़रूरी सुधार चुनें और काम पूरा करने का समय तय करें।", "किसी छोटे से स्नेह भरे व्यवहार की सराहना करें।"],
    libra: ["संतुलन की चाह के साथ समय पर फ़ैसला लेने का अभ्यास करें।", "टले हुए फ़ैसले के लिए दो विकल्प लिखें और उनके असर की तुलना करें।", "दोनों की बात सुनें और अपनी राय भी ईमानदारी से रखें।"],
    scorpio: ["गहराई से सोचने के साथ भरोसे को भी बढ़ने दें।", "अपना ध्यान किसी सवाल की जाँच या आगे की तैयारी पर लगाएँ।", "जो बात मन में है, उसे उतना ही साझा करें जितना सहज लगे।"],
    sagittarius: ["बड़े विचार के साथ उसे पूरा करने का एक छोटा कदम तय करें।", "नई योजना के अगले काम और उसकी समय-सीमा को लिखें।", "सच कहें और ध्यान रखें कि आपके शब्द दूसरे को कैसे लगेंगे।"],
    capricorn: ["अनुशासन के साथ आराम का समय भी रखें।", "काम को छोटे हिस्सों में बाँटकर नियमित रूप से आगे बढ़ें।", "व्यस्तता के बीच सुकून से साथ बैठने का समय निकालें।"],
    aquarius: ["नई सोच के साथ आसपास के लोगों की भावनाओं पर भी ध्यान दें।", "अपने विचार को किसी ठोस उदाहरण से समझाएँ।", "किसी अपने से पूछें कि उसे किस तरह के साथ की ज़रूरत है।"],
    pisces: ["मन की आवाज़ सुनें और व्यावहारिक बातों को भी परखें।", "रचनात्मक काम के लिए समय तय करें और उसे पूरा करने की तारीख लिखें।", "सहानुभूति दिखाएँ और अपनी सीमा स्पष्ट रखें।"]
  },
  hinglish: {
    aries: ["Pehla kadam lene se pehle ek pal ruk kar sochiye.", "Team lead kar rahe hain toh pehle zimmedariyan tay kar lijiye.", "Jawaab dene se pehle saamne wale ki poori baat suniye."],
    taurus: ["Koshish jaari rakhiye aur zaroorat pade toh apna tareeka badaliye.", "Jaldi ke chakkar mein kaam ki quality se samjhauta mat kijiye.", "Apni feelings seedhe aur aasaan shabdon mein bataiye."],
    gemini: ["Baatcheet ki apni khoobi ko ek zaroori mudde par lagaiye.", "Ek aisi baat kijiye jisse atka hua kaam aage badh sake.", "Jo kehna chahte hain use saaf kahiye, taaki mixed signals na jaayen."],
    cancer: ["Doosron ka khayal rakhte hue apni boundaries bhi yaad rakhiye.", "Shaant man se plan banaiye aur ek waqt mein ek kaam kijiye.", "Ilzaam lagaye bina bataiye ki aapko kya chahiye."],
    leo: ["Apne confidence ke saath doosron ki rai ko bhi jagah dijiye.", "Lead karte hue team ko faisle mein shaamil kijiye.", "Apnapan dikhaiye aur doosre ki pasand ka sammaan kijiye."],
    virgo: ["Details par dhyaan dete hue khud se bhi narmi rakhiye.", "Ek zaroori sudhaar chuniye aur kaam poora karne ka waqt tay kijiye.", "Kisi chhote se pyaar bhare gesture ki tareef kijiye."],
    libra: ["Balance dhoondhte hue faisla lene ki tareekh bhi tay rakhiye.", "Atke hue faisle ke do options likhkar unka asar dekhiye.", "Dono ki baat suniye aur apni rai imaandari se rakhiye."],
    scorpio: ["Gehraai se sochiye aur bharosa badhne ka waqt dijiye.", "Apna focus research ya kisi kaam ki taiyaari par lagaiye.", "Jo baat man mein hai, utni hi share kijiye jitni aapko theek lage."],
    sagittarius: ["Bade idea ko poora karne ka ek chhota kadam tay kijiye.", "Plan ka agla kaam aur uski deadline likh lijiye.", "Sach kahiye aur apne shabdon ka asar bhi sochiye."],
    capricorn: ["Discipline ke saath aaraam ke liye bhi waqt rakhiye.", "Kaam ko chhote hisson mein baantkar roz thoda aage badhiye.", "Busy din mein bhi aaraam se saath baithne ka waqt nikaaliye."],
    aquarius: ["Nayi soch ke saath aas-paas ke logon ki feelings par bhi dhyaan dijiye.", "Apna idea kisi practical misaal se samjhaiye.", "Kisi apne se poochhiye ki unhein kaisa saath chahiye."],
    pisces: ["Man ki baat suniye aur practical pehlu bhi jaanchiye.", "Creative kaam ke liye waqt nikaaliye aur finish karne ki tareekh likhiye.", "Doosre ki feelings samajhiye aur apni boundaries saaf rakhiye."]
  }
};
const periodText = {
  hi: {
    daily: ["आज का राशिफल", "आज एक छोटी प्राथमिकता चुनें। शाम को देखें कि आप उसके लिए कितना समय निकाल पाए।"],
    weekly: ["साप्ताहिक राशिफल", "हफ़्ते की शुरुआत में अपनी प्राथमिकताएँ लिखें। बीच हफ़्ते में देखें कि किस योजना में बदलाव चाहिए।"],
    monthly: ["मासिक राशिफल", "महीने के लिए एक व्यवहारिक लक्ष्य रखें। हर हफ़्ते उसकी प्रगति देखें और अगला कदम तय करें।"]
  },
  hinglish: {
    daily: ["Aaj ka rashifal", "Aaj ek chhoti priority chuniye. Shaam ko dekhiye ki uske liye kitna waqt mil paaya."],
    weekly: ["Is hafte ka rashifal", "Hafte ki shuruaat mein apni priorities likhiye. Beech hafte mein dekhiye ki plan kahaan badalna hai."],
    monthly: ["Is mahine ka rashifal", "Mahine ke liye ek practical goal rakhiye. Har hafte progress dekhkar agla kadam tay kijiye."]
  }
} as const;
export const shortHoroscopeColors = {
  hi: ["सुनहरा","पन्ना हरा","मोती जैसा सफ़ेद","गहरा नीला","गुलाबी","केसरिया","चाँदी जैसा","गहरा बैंगनी","आसमानी","तांबई","फ़िरोज़ी","क्रीम"],
  hinglish: ["Sunehra","Panna hara","Moti jaisa safed","Gehra neela","Gulaabi","Kesari","Chaandi jaisa","Gehra baingani","Aasmaani","Taambai","Firozi","Cream"]
};
const times = {
  hi: ["सुबह 7:30 से 9:00","सुबह 10:00 से 11:30","दोपहर 12:15 से 1:15","दोपहर 3:00 से 4:30","शाम 5:30 से 7:00","रात 8:00 से 9:00"],
  hinglish: ["Subah 7:30 se 9:00","Subah 10:00 se 11:30","Dopahar 12:15 se 1:15","Dopahar 3:00 se 4:30","Shaam 5:30 se 7:00","Raat 8:00 se 9:00"]
};

export function localizedShortHoroscope(kind: Period, option: HoroscopeOption, index: number, locale: Locale): HoroscopeContent {
  const hindi = locale === "hi";
  const sign = hindi ? option.labels.hi : (option.labels.hinglish.split(" / ").at(-1) ?? option.value);
  const [outlook,work,love] = signThemes[locale][option.slug];
  const markers = {luckyColor:shortHoroscopeColors[locale][index], luckyNumber:String(index % 9 + 1)};
  if (kind === "weekly-love") {
    return {
      ...markers,
      title: hindi ? `${sign} राशि का साप्ताहिक प्रेम राशिफल` : `${sign} rashi ka is hafte ka love rashifal`,
      subtitle: hindi ? "इस हफ़्ते रिश्तों पर विचार करने के लिए कुछ सुझाव।" : "Is hafte rishton par sochne ke liye kuch baatein.",
      overview: hindi ? `${love} इस हफ़्ते किसी ज़रूरी बातचीत के लिए ऐसा समय चुनें जब दोनों के पास सुनने की गुंजाइश हो।` : `${love} Is hafte zaroori baat ke liye aisa waqt chuniye jab dono aaraam se sun sakein.`,
      sections: [
        {title:hindi?"नए परिचय":"Nayi pehchaan",body:hindi?"नई जान-पहचान में अपनी रुचि ईमानदारी से ज़ाहिर करें। आगे बढ़ने की रफ़्तार दोनों को तय करने दें।":"Nayi pehchaan mein apni dilchaspi imaandari se bataiye. Aage badhne ki raftaar milkar tay kijiye."},
        {title:hindi?"साथी के साथ":"Partner ke saath",body:hindi?"साथी की किसी छोटी कोशिश की सराहना करें। संवेदनशील बात छेड़ने से पहले पूछें कि अभी समय ठीक है या नहीं।":"Partner ki kisi chhoti koshish ki tareef kijiye. Sensitive baat shuru karne se pehle poochhiye ki abhi waqt theek hai ya nahi."},
        {title:hindi?"भावनाएँ":"Jazbaat",body:outlook},
        {title:hindi?"बातचीत":"Baatcheet",body:love}
      ],
      remedy:hindi?"किसी सच्ची सराहना को शब्द दें और भावनात्मक फ़ैसला लेने से पहले अपने लिए थोड़ा समय रखें।":"Dil se ki gayi tareef ko shabdon mein kahiye aur jazbaati faisla lene se pehle thoda waqt lijiye.",
      dos:hindi?["पूरी बात सुनें","निभाने योग्य वादा करें","नरमी से बात करें"]:["Poori baat suniye","Wahi vaada kijiye jo nibha sakein","Narmi se baat kijiye"],
      donts:hindi?["वफ़ादारी की परीक्षा न लें","पुरानी बहस न दोहराएँ","निजी फ़ैसले में जल्दबाज़ी न करें"]:["Wafa ka imtihaan mat lijiye","Puraani behas mat dohraiye","Niji faisle mein jaldbaazi mat kijiye"]
    };
  }
  const [title, focus] = periodText[locale][kind];
  return {
    ...markers, luckyTime:times[locale][index % times[locale].length],
    title: hindi ? `${sign} राशि · ${title}` : `${sign} rashi · ${title}`,
    subtitle:hindi?`${sign} राशि के लिए पारंपरिक चिंतन और योजना के सुझाव।`:`${sign} rashi ke liye paramparik vichaar aur planning ke sujhaav.`,
    overview:`${outlook} ${focus}`,
    sections:[
      {title:hindi?"प्रेम और रिश्ते":"Pyaar aur rishte",body:love},
      {title:hindi?"कामकाज":"Kaamkaaj",body:work},
      {title:hindi?"पैसे और खर्च":"Paisa aur kharch",body:hindi?"नए खर्च से पहले अपनी मौजूदा ज़िम्मेदारियाँ और बजट देखें। अगर मन बेचैन हो तो खरीद का फ़ैसला बाद में लें।":"Naya kharch karne se pehle budget aur maujooda zimmedariyan dekhiye. Man bechain ho toh khareed ka faisla baad mein lijiye."},
      {title:hindi?"सेहत और दिनचर्या":"Sehat aur dincharya",body:hindi?"आराम, पानी और अपनी सुविधा के अनुसार हल्की गतिविधि के लिए समय रखें। यह सामान्य विचार है, चिकित्सा सलाह नहीं।":"Aaraam, paani aur apni sahooliyat ke mutaabik halki activity ke liye waqt rakhiye. Yeh aam sujhaav hai, medical salah nahi."},
      {title:hindi?"परिवार और मेलजोल":"Parivaar aur meljol",body:hindi?"घर या दोस्तों में मतभेद हो तो शांति से सुनें और अपनी बात स्पष्ट रखें।":"Ghar ya doston mein matbhed ho toh shaanti se suniye aur apni baat saaf rakhiye."}
    ],
    remedy:hindi?"दिन की शुरुआत में कोई छोटा आभार लिखें, शांत प्रार्थना करें या कुछ मिनट सहज साँस पर ध्यान दें।":"Din ki shuruaat mein shukriya ki ek baat likhiye, shaant prarthana kijiye ya kuch minute apni saans par dhyaan dijiye.",
    dos:hindi?["व्यवहारिक योजना बनाएँ","अपनी बात स्पष्ट रखें","एक ज़रूरी काम चुनें"]:["Practical plan banaiye","Apni baat saaf rakhiye","Ek zaroori kaam chuniye"],
    donts:hindi?["डर में फ़ैसला न लें","ज़रूरत से ज़्यादा वादा न करें","मन बहलाने के लिए खर्च न करें"]:["Dar mein faisla mat lijiye","Zaroorat se zyaada vaada mat kijiye","Man behlaane ke liye kharch mat kijiye"]
  };
}
