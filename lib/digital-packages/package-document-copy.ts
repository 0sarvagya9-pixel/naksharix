import type {Locale} from "@/lib/i18n";
import {selectCopy} from "@/lib/i18n-copy";
import {marriageChapters,type WorkbookChapter} from "./workbooks";

const messages={
 library:["NAKSHARIX  /  DIGITAL LIBRARY","नक्षारिक्स  /  डिजिटल संग्रह","NAKSHARIX  /  DIGITAL LIBRARY"],
 footer:["www.naksharix.com | Reflective education","www.naksharix.com | चिंतन और अध्ययन","www.naksharix.com | Chintan aur adhyayan"],
 business:["Business Name Numerology","व्यावसायिक नाम अंकज्योतिष","Business Name Numerology"],
 convention:["Spaces, punctuation and case do not affect the totals. Each total is reduced to one digit; 11, 22 and 33 follow the same rule here.","रिक्त स्थान, विराम-चिह्न और छोटे-बड़े अक्षर योग को नहीं बदलते। हर योग को एक अंक तक घटाया गया है। यहाँ 11, 22 और 33 पर भी यही नियम लागू है।","Spaces, punctuation aur letter case se total nahi badalta. Har total ko ek digit tak ghataya gaya hai, 11, 22 aur 33 ko bhi."],
 mappings:["Pythagorean values repeat from 1 to 9 over A–Z. Chaldean groups are listed below. These methods offer symbolic interpretations.","पाइथागोरियन पद्धति में A से Z तक 1 से 9 के अंक क्रम से दोहरते हैं। नीचे कैल्डियन समूह दिए हैं। दोनों पद्धतियाँ सांकेतिक व्याख्या देती हैं।","Pythagorean mapping mein A–Z par 1 se 9 repeat hote hain. Neeche Chaldean groups diye hain. Dono paramparik sanketik vidhiyan hain."],
 summary:["Candidate comparison","प्रस्तावित नामों की तुलना","Naam ki tulna"],
 pythagorean:["Pythagorean","पाइथागोरियन","Pythagorean"],
 chaldean:["Chaldean","कैल्डियन","Chaldean"],
 legend:["Each pair shows the letter sum followed by its single-digit root.","हर जोड़ी में पहले अक्षरों का योग और फिर उसका एकल अंक दिया है।","Har jodi mein pehle letters ka total, phir reduced digit hai."],
 same:["Both mappings reach the same symbolic theme for this spelling.","इस वर्तनी के लिए दोनों पद्धतियाँ एक ही सांकेतिक विषय तक पहुँचती हैं।","Is spelling par dono mappings ka sanketik vishay ek hai."],
 different:["The two traditional mappings suggest different themes for this spelling. Consider which description fits the brand message you actually want to communicate.","इस वर्तनी की दोनों पारंपरिक व्याख्याएँ अलग हैं। देखिए आप जिस ब्रांड-संदेश को लोगों तक पहुँचाना चाहते हैं, उससे कौन-सा विवरण मेल खाता है।","Is spelling ke do alag sanketik vishay hain. Apne brand ka asli message dekhein aur sochein kaunsi vyakhya usse milti hai."],
 checklist:["Practical name selection checklist","नाम चुनने की व्यावहारिक जाँच","Naam chunne ki vyavaharik jaanch"],
 test:["Read each name aloud. Ask customers to spell it back and describe the business they associate with it.","हर नाम बोलकर देखें। ग्राहकों से उसकी वर्तनी लिखने और यह बताने को कहें कि नाम सुनकर किस तरह का व्यवसाय याद आता है।","Har naam bolkar dekhein. Customers se spelling aur naam se yaad aane wala business poochein."],
 registry:["Check the relevant trademark and company registers, domain availability, and local meanings before choosing. This report does not check availability or predict earnings.","चुनने से पहले संबंधित ट्रेडमार्क और कंपनी रजिस्टर, डोमेन उपलब्धता और स्थानीय अर्थ जाँचें। यह रिपोर्ट उपलब्धता की जाँच या कमाई की भविष्यवाणी नहीं करती।","Chunne se pehle trademark aur company registers, domain availability aur sthaniya arth jaanchein. Yeh report availability ya kamai ka anumaan nahi deti."],
 marriage:["Marriage Planning Workbook","विवाह योजना पुस्तिका","Vivah Yojana Workbook"],
 for:["Prepared for","इनके लिए तैयार","Inke liye taiyar"],
 birthStars:["Birth nakshatras used for comparison","तुलना के जन्म नक्षत्र","Tulna ke janm nakshatra"],
 pada:["Pada","चरण","Pada"],
 verifyStars:["Find each lunar mansion and quarter in the corresponding birth profile in your compatibility PDF. If either differs, check the recorded time and its UTC offset before interpreting the comparison.","अनुकूलता PDF में दोनों की जन्म कुंडलियों से नक्षत्र और चरण मिलाएँ। कोई अंतर हो तो व्याख्या करने से पहले दर्ज समय और उसका UTC अंतर जाँचें।","Compatibility PDF mein dono ke janm profiles se nakshatra aur pada milaayein. Antar ho to tulna padhne se pehle darj samay aur UTC offset jaanchein."],
 contents:["Contents","विषय सूची","Vishay suchi"],
 practice:["Practice","अभ्यास","Abhyas"],
 answer:["Answer explanation","उत्तर की व्याख्या","Jawab ki vyakhya"],
 notes:["Your notes","आपकी टिप्पणियाँ","Aapke notes"],
 together:["Read your two-person compatibility report together. Each person can record their own priorities before agreeing on a plan.","दोनों अपनी अनुकूलता रिपोर्ट साथ पढ़ें। योजना पर सहमति से पहले दोनों अपनी प्राथमिकताएँ अलग-अलग लिख सकते हैं।","Apni compatibility report saath padhein. Yojana tay karne se pehle dono apni priorities alag likh sakte hain."],
 ceremony:["Proposed ceremony date","प्रस्तावित समारोह तिथि","Prastavit ceremony date"],
 lunar:["Lunar values at local noon","स्थानीय दोपहर के चंद्र मान","Sthaniya dopahar ke Chandra maan"],
 sun:["Sunrise / sunset","सूर्योदय / सूर्यास्त","Suryoday / suryast"],
 abhijit:["Abhijit window","अभिजित काल","Abhijit kaal"],
 rahu:["Rahu Kaal","राहु काल","Rahu kaal"],
 unavailable:["Unavailable for this date and location","इस तिथि और स्थान पर अनुपलब्ध","Is tithi aur sthan par uplabdh nahi"],
 windowNote:["Abhijit is the middle fifteenth of local daylight. These are general Panchang windows. A personal wedding muhurat requires additional traditional criteria and local confirmation.","अभिजित स्थानीय दिनमान का बीच वाला पंद्रहवाँ भाग है। ये सामान्य पंचांग काल हैं। व्यक्तिगत विवाह मुहूर्त के लिए अतिरिक्त पारंपरिक मानदंड और स्थानीय पुष्टि आवश्यक हैं।","Abhijit sthaniya dinmaan ka beech wala pandrahvan hissa hai. Ye saamanya Panchang windows hain. Vyaktigat vivah muhurat ke liye anya paramparik maapdand aur sthaniya pushti chahiye."],
} as const;
export function documentCopy(language:Locale){return selectCopy(messages,language);}

const marriageHindi:WorkbookChapter[]=[
 {title:"1. सहमति और अपेक्षाएँ",body:["रिश्ते और समारोह का निर्णय दोनों व्यक्ति स्वतंत्र रूप से लें। गुणों का अंक या किसी दोष का डर किसी की सहमति की जगह नहीं ले सकता।","काम, परिवार, रहने की व्यवस्था, निजता और फैसले लेने के बारे में अपनी अपेक्षाएँ लिखें।"],exercise:"तिथि तय करने से पहले किन तीन विषयों पर आप दोनों अकेले बात करना चाहते हैं?",answer:"एक सही उत्तर नहीं है। धन, घरेलू जिम्मेदारियाँ या मतभेद सुलझाने का तरीका चुन सकते हैं।"},
 {title:"2. अनुकूलता रिपोर्ट पढ़ें",body:["अष्टकूट में चंद्र राशि और नक्षत्र के आधार पर आठ पक्षों की पारंपरिक गणना होती है। अंक रिश्ते की गुणवत्ता का वैज्ञानिक माप नहीं है।","दोनों के जन्म विवरण और उनको साझा करने की अनुमति जाँचें।"],exercise:"रिपोर्ट से एक गणना और अपने संवाद से एक वास्तविक अनुभव दर्ज करें।",answer:"गुण का अंक पारंपरिक गणना है। मतभेद पर आदर से बात करना वास्तविक व्यवहार है।"},
 {title:"3. समारोह की तिथि की पुष्टि",body:["पर्व की तिथि, स्थल का आरक्षण और व्यक्तिगत समारोह का समय अलग-अलग तय होते हैं। स्थानीय रीति जानना चाहें तो संबंधित जानकार से पूछें।","अग्रिम राशि देने से पहले स्थल, यात्रा, पहुँच, मौसम, दस्तावेज़ और सेवाओं की लिखित शर्तें जाँचें।"],exercise:"तिथि पक्की करने से पहले किस-किस की पुष्टि चाहिए?",answer:"दोनों की सहमति, स्थल, आवश्यक हो तो स्थानीय समय, अतिथियों की जरूरत, यात्रा, बजट और आपूर्तिकर्ताओं की लिखित शर्तें।"},
 {title:"4. खर्च और जिम्मेदारियाँ",body:["स्थल, भोजन, ठहरने, पोशाक, यात्रा, कागज़ात और आकस्मिक खर्च के लिए वास्तविक कीमतें लिखें।","भुगतान मंजूर करने और रसीद रखने की जिम्मेदारी तय करें। रद्द करने की शर्तें पढ़ें।"],exercise:"स्थल का खर्च 40,000 और भोजन का 60,000 हो, तो इन दोनों का जोड़ क्या है?",answer:"उसी मुद्रा में 100,000। बाकी सेवाएँ और आकस्मिक खर्च अलग होंगे।"},
 {title:"5. अंतिम जाँच",body:["सहमति, तिथि, दस्तावेज़, भुगतान रसीद और स्थल की फिर जाँच करें। बदलाव की सूचना देने के लिए एक व्यक्ति चुनें।","इस पुस्तिका से स्थल, पुरोहित या परामर्श की बुकिंग नहीं होती।"],exercise:"अगला काम, जिम्मेदार व्यक्ति और पूरा होने का प्रमाण लिखें।",answer:"उदाहरण के लिए स्थल तक पहुँच की पुष्टि, समन्वयक का नाम और स्थल संचालक का लिखित उत्तर।"}
];
const marriageHinglish:WorkbookChapter[]=[
 {title:"1. Sahmati aur ummeedein",body:["Rishta aur ceremony chunne mein dono ki swatantra sahmati zaroori hai. Score ya dosha ka dar is faisle ki jagah nahi le sakta.","Kaam, parivaar, rehne ka tareeka, privacy aur faislon par apni ummeedein likhein."],exercise:"Tithi chunne se pehle kin teen baaton par aapas mein charcha karenge?",answer:"Koi ek sahi jawab nahi. Paise, ghar ki zimmedari ya matbhed suljhane ka tareeka chun sakte hain."},
 {title:"2. Compatibility report padhein",body:["Ashtakoot mein Chandra rashi aur nakshatra se aath pehlu gine jaate hain. Score rishte ki quality ka scientific maap nahi hai.","Dono ke janm vivaran aur unhe share karne ki sahmati dobara jaanchein."],exercise:"Ek chart calculation aur apni baatcheet ka ek vastavik anubhav likhein.",answer:"Guna score paramparik calculation hai. Matbhed par samman se baat karna vastavik vyavahar hai."},
 {title:"3. Ceremony ki tithi ki pushti",body:["Parv ki tithi, venue booking aur vyaktigat ceremony time alag faisle hain. Sthaniya reeti ke liye zarurat par kisi jaankar se baat karein.","Advance dene se pehle venue, travel, accessibility, mausam, documents aur vendor ki likhit shartein jaanchein."],exercise:"Tithi pakki karne se pehle kya confirm karna hai?",answer:"Dono ki sahmati, venue, zarurat par sthaniya time, guests ki zaruratein, travel, budget aur vendor ki shartein."},
 {title:"4. Kharch aur zimmedari",body:["Venue, khana, thaharna, kapde, safar, kagazaat aur achanak kharch ke liye actual quotes lein.","Kaun payment approve karega aur receipts rakhega, tay karein. Cancellation ki shartein padhein."],exercise:"Venue 40,000 aur khana 60,000 ho to dono ka total kitna hai?",answer:"Ussi currency mein 100,000. Baaki services aur contingency alag hongi."},
 {title:"5. Antim jaanch",body:["Sahmati, tithi, documents, receipts aur venue phir jaanchein. Badlav ki soochna dene ke liye ek vyakti chunein.","Is workbook se venue, purohit ya consultation book nahi hota."],exercise:"Agla kaam, zimmedar vyakti aur poora hone ka saboot likhein.",answer:"Udaharan: venue ki accessibility confirm karna, coordinator ka naam aur venue ka likhit jawab."}
];
export function planningChapters(language:Locale){return language==="hi"?marriageHindi:language==="hinglish"?marriageHinglish:marriageChapters;}
