import Link from "next/link";
import { cookies } from "next/headers";
import { matchingInputIntents } from "@/lib/search/matching-input-intents";
import { answerAnchor } from "@/lib/search/answer-anchor";
import { normalizeSearchTerm } from "@/lib/search/public-search";
import { normalizeLocale, type Locale } from "@/lib/i18n";

const resources = {
  "love": {
    "en": {
      "heading": "How to read a weekly love horoscope",
      "intro": "A weekly love horoscope offers general relationship themes for a selected zodiac sign or rashi. Treat it as a reflection prompt for the week, not a personal birth-chart calculation or a forecast of another person's choices.",
      "questions": [
        [
          "Can a weekly love horoscope tell me whether someone is compatible with me?",
          "No. A shared sign alone cannot establish compatibility. Traditional Kundli matching considers both birth charts; even that interpretation is not a substitute for consent, communication or real-world compatibility."
        ],
        [
          "How do I read my weekly love forecast?",
          "Select your zodiac sign for this week. Choose one communication prompt from the reading and use it to start a conversation or reflect on a boundary. If you are reading a weekly love horoscope for singles, use it to reflect on what you want from a first conversation and which boundaries matter to you."
        ],
        [
          "How can singles use a weekly love horoscope?",
          "If you are single, use the reading to reflect on your own expectations, boundaries and social choices. It cannot identify a future partner or establish whether another person is interested. Choose actions based on real conversations, mutual consent and your circumstances."
        ],
        [
          "What is the difference between a weekly love horoscope and a personal relationship reading?",
          "The weekly page groups general themes by sign. A personalized traditional chart uses recorded birth details and different interpretive methods. Neither is a reliable prediction of a relationship outcome. You can explore the free chart before considering an optional report."
        ]
      ],
      "links": [
        [
          "/free-kundli",
          "Explore a free birth chart"
        ],
        [
          "/kundli-matching",
          "Explore traditional Kundli matching"
        ]
      ]
    },
    "hinglish": {
      "heading": "Weekly love horoscope kaise padhein?",
      "intro": "Weekly love horoscope chuni hui rashi ke liye relationship se jude general reflection points deta hai. Ise personal birth-chart calculation ya kisi doosre insaan ke decisions ki prediction na samjhein.",
      "questions": [
        [
          "Kya weekly love horoscope compatibility bata sakta hai?",
          "Nahi. Sirf ek hi rashi hone se compatibility tay nahi hoti. Traditional Kundli matching mein dono birth charts dekhe jaate hain; woh bhi consent, communication aur real-life compatibility ka replacement nahi hai."
        ],
        [
          "Is guidance ko kaise use karein?",
          "Apni rashi choose karein, communication aur relationship themes padhein aur ek practical step par sochain. Favorable dates ya symbolic advice ko guarantee na samjhein."
        ],
        [
          "Single log weekly love horoscope kaise use karein?",
          "Apni expectations, boundaries aur social choices par reflection ke liye reading use karein. Isse future partner ki pehchan ya kisi aur ki interest prove nahi hoti. Real conversations, mutual consent aur apni circumstances ko priority dein."
        ],
        [
          "Weekly love horoscope aur personal relationship reading mein kya farq hai?",
          "Weekly page rashi ke hisaab se general themes dikhata hai. Personalized traditional chart mein recorded birth details aur alag interpretation methods use hote hain. Dono relationship outcome ki reliable prediction nahi hain. Optional report se pehle free chart dekh sakte hain."
        ]
      ],
      "links": [
        [
          "/free-kundli",
          "Free birth chart dekhein"
        ],
        [
          "/kundli-matching",
          "Traditional Kundli matching dekhein"
        ]
      ]
    },
    "hi": {
      "heading": "साप्ताहिक प्रेम राशिफल कैसे पढ़ें?",
      "intro": "साप्ताहिक प्रेम राशिफल चुनी हुई राशि के लिए संबंधों से जुड़े सामान्य चिंतन संकेत देता है। इसे व्यक्तिगत जन्मकुंडली की गणना या किसी दूसरे व्यक्ति के निर्णय की भविष्यवाणी न समझें।",
      "questions": [
        [
          "क्या केवल राशि से प्रेम अनुकूलता तय हो सकती है?",
          "नहीं। पारंपरिक कुंडली मिलान में दोनों जन्मकुंडलियों पर विचार किया जाता है। यह भी सहमति, संवाद और वास्तविक जीवन की अनुकूलता का विकल्प नहीं है।"
        ],
        [
          "इस मार्गदर्शन का उपयोग कैसे करें?",
          "अपनी राशि चुनें, संवाद और संबंधों के संकेत पढ़ें और एक व्यावहारिक कदम पर विचार करें। शुभ तिथि या सांकेतिक सलाह को गारंटी न समझें।"
        ],
        [
          "अविवाहित लोग साप्ताहिक प्रेम राशिफल का उपयोग कैसे करें?",
          "अपने विचारों, अपेक्षाओं, सीमाओं और सामाजिक निर्णयों पर चिंतन करें। राशिफल किसी भावी साथी की पहचान या किसी दूसरे व्यक्ति की रुचि सिद्ध नहीं करता। वास्तविक संवाद, आपसी सहमति और परिस्थितियों को प्राथमिकता दें।"
        ],
        [
          "साप्ताहिक प्रेम राशिफल और व्यक्तिगत संबंधों की ज्योतिषीय व्याख्या में क्या अंतर है?",
          "साप्ताहिक पृष्ठ राशि के अनुसार सामान्य विषय दिखाता है। व्यक्तिगत पारंपरिक कुंडली के लिए दर्ज जन्म-विवरण और अलग व्याख्या पद्धति का उपयोग होता है। दोनों में से कोई भी रिश्ते के परिणाम की विश्वसनीय भविष्यवाणी नहीं है। वैकल्पिक रिपोर्ट लेने से पहले मुफ्त कुंडली देख सकते हैं।"
        ]
      ],
      "links": [
        [
          "/hi/free-kundli",
          "मुफ्त जन्मकुंडली देखें"
        ],
        [
          "/hi/kundli-milan",
          "पारंपरिक कुंडली मिलान देखें"
        ]
      ]
    }
  },
  "numerology": {
    "en": {
      "heading": "What is a numerology reading?",
      "intro": "A numerology reading interprets numbers derived from a birth date or a written name within a traditional symbolic system. The arithmetic can be checked, but symbolic interpretations are not scientifically established predictions of health, wealth, personality or relationships.",
      "questions": [
        [
          "How are the main birth-date numbers calculated?",
          "Moolank commonly reduces the day of birth; Life Path or Bhagyank reduces the digits of the full birth date. For example, a birth day of 24 gives 2 + 4 = 6 under the usual single-digit reduction."
        ],
        [
          "Is a Name Number the same as a Lo Shu grid?",
          "No. The Name Number uses letter values, while the Lo Shu grid places birth-date digits into nine positions. Different spelling conventions and numerical mappings can change a result, so check the method before comparing readings."
        ],
        [
          "How do I start a numerology reading by date of birth?",
          "Use the recorded date of birth to calculate birth-day and full-date numbers. For a name-based reading, use the exact spelling you want to compare in the Name Number calculator. Check the method and arithmetic before reading any traditional interpretation."
        ],
        [
          "Do I need a paid numerology report to use the free calculators?",
          "No. The free tools can be used independently. If you want a longer structured interpretation, compare the optional Numerology and Lo Shu report contents and current fee before choosing. A report cannot establish scientific predictions or guarantee a result."
        ]
      ],
      "links": [
        [
          "/free-calculators/name-number-calculator",
          "Name Number calculator and worked example"
        ],
        [
          "/free-calculators/lo-shu-grid-calculator",
          "Lo Shu grid calculator and method"
        ],
        [
          "/free-calculators/destiny-number-calculator",
          "Life Path and Destiny Number calculation"
        ],
        [
          "/reports/numerology-lo-shu-report",
          "Compare the optional Numerology and Lo Shu report"
        ]
      ]
    },
    "hinglish": {
      "heading": "Numerology reading kya hoti hai?",
      "intro": "Numerology reading birth date ya likhe hue naam se milne wale numbers ki traditional symbolic interpretation hai. Arithmetic verify ki ja sakti hai, lekin symbolic interpretations health, wealth, personality ya relationships ki scientifically proven predictions nahi hain.",
      "questions": [
        [
          "Birth date se main numbers kaise nikalte hain?",
          "Moolank aam taur par birth day ke digits ko reduce karta hai; Life Path ya Bhagyank poori birth date ke digits ko reduce karta hai. Misal ke liye, 24 tareekh ka Moolank usual single-digit reduction se 2 + 4 = 6 hota hai."
        ],
        [
          "Kya Name Number aur Lo Shu grid same hain?",
          "Nahi. Name Number letter values use karta hai, jabki Lo Shu grid birth-date digits ko nau positions mein rakhta hai. Spelling aur numerical mapping badalne se result alag ho sakta hai, isliye readings compare karne se pehle method check karein."
        ],
        [
          "Date of birth se numerology reading kaise shuru karein?",
          "Recorded birth date se birth-day aur full-date numbers calculate karein. Name-based reading ke liye Name Number calculator mein wahi spelling use karein jise compare karna hai. Traditional interpretation se pehle method aur calculation check karein."
        ],
        [
          "Kya free calculators ke liye paid numerology report zaroori hai?",
          "Nahi. Free tools independently use kar sakte hain. Longer structured interpretation chahiye to optional Numerology aur Lo Shu report ke contents aur current fee compare karein. Report scientific prediction ya result guarantee nahi deti."
        ]
      ],
      "links": [
        [
          "/free-calculators/name-number-calculator",
          "Name Number calculator aur worked example"
        ],
        [
          "/free-calculators/lo-shu-grid-calculator",
          "Lo Shu grid calculator aur method"
        ],
        [
          "/free-calculators/destiny-number-calculator",
          "Life Path aur Destiny Number calculate karein"
        ],
        [
          "/reports/numerology-lo-shu-report",
          "Optional Numerology aur Lo Shu report dekhein"
        ]
      ]
    },
    "hi": {
      "heading": "अंक ज्योतिष रीडिंग क्या है?",
      "intro": "अंक ज्योतिष रीडिंग जन्मतिथि या लिखे गए नाम से प्राप्त अंकों की एक पारंपरिक सांकेतिक व्याख्या है। गणना की जाँच की जा सकती है, लेकिन इसकी व्याख्याएँ स्वास्थ्य, धन, व्यक्तित्व या संबंधों की वैज्ञानिक रूप से प्रमाणित भविष्यवाणियाँ नहीं हैं।",
      "questions": [
        [
          "जन्मतिथि से मुख्य अंक कैसे निकाले जाते हैं?",
          "मूलांक में सामान्यतः जन्म के दिन के अंकों का योग किया जाता है, जबकि भाग्यांक में पूरी जन्मतिथि के अंकों का योग किया जाता है। उदाहरण के लिए, 24 तारीख का मूलांक 2 + 4 = 6 है।"
        ],
        [
          "क्या नामांक और लो शू ग्रिड समान हैं?",
          "नहीं। नामांक में अक्षरों के अंक-मूल्य लिए जाते हैं, जबकि लो शू ग्रिड में जन्मतिथि के अंक नौ स्थानों में रखे जाते हैं। अलग वर्तनी और गणना पद्धति से परिणाम बदल सकते हैं।"
        ],
        [
          "जन्मतिथि से अंक ज्योतिष की शुरुआत कैसे करें?",
          "दर्ज जन्मतिथि का उपयोग करके जन्म के दिन और पूरी जन्मतिथि से संबंधित अंक निकालें। नाम आधारित अध्ययन के लिए नामांक कैलकुलेटर में वही वर्तनी भरें जिसकी तुलना करना चाहते हैं। पारंपरिक व्याख्या पढ़ने से पहले पद्धति और गणना जाँचें।"
        ],
        [
          "क्या मुफ्त कैलकुलेटर के लिए सशुल्क अंक ज्योतिष रिपोर्ट लेना जरूरी है?",
          "नहीं। मुफ्त उपकरणों का अलग से उपयोग किया जा सकता है। विस्तृत व्याख्या चाहिए तो वैकल्पिक अंक ज्योतिष और लो शू रिपोर्ट की सामग्री व वर्तमान शुल्क की तुलना करें। रिपोर्ट वैज्ञानिक भविष्यवाणी या किसी परिणाम की गारंटी नहीं देती।"
        ]
      ],
      "links": [
        [
          "/free-calculators/name-number-calculator",
          "नामांक कैलकुलेटर और उदाहरण (अंग्रेज़ी)"
        ],
        [
          "/free-calculators/lo-shu-grid-calculator",
          "लो शू ग्रिड और गणना पद्धति (अंग्रेज़ी)"
        ],
        [
          "/free-calculators/destiny-number-calculator",
          "भाग्यांक कैलकुलेटर (अंग्रेज़ी)"
        ],
        [
          "/reports/numerology-lo-shu-report",
          "वैकल्पिक अंक ज्योतिष और लो शू रिपोर्ट देखें"
        ]
      ]
    }
  },
  "matching": {
    "en": {
      "heading": "How to use online Guna Milan",
      "intro": "The matching tool compares two recorded birth charts using a traditional compatibility framework. Enter details only with each person's permission and check the birth time, place and calculation method before comparing results.",
      "questions": [
        [
          "Can names alone provide an Ashtakoota Guna Milan score?",
          "A name-based comparison is not interchangeable with the birth-chart method used by this calculator. The conventional eight-factor score depends on chart inputs, including Moon sign and Nakshatra. Use recorded birth details, and treat uncertain inputs as uncertain results."
        ],
        [
          "How should I read a Kundli matching score?",
          "Read each factor as well as the conventional total out of 36. A high or low score does not determine whether a marriage should proceed. Discuss consent, safety, values, expectations and communication without using a chart as a decision rule."
        ],
        [
          "Does numerology calculate the Kundli matching score?",
          "Guna Milan uses the Moon’s position in both birth charts to calculate eight traditional factors. Enter each person’s recorded birth date, local time and place. A numerology reading uses numbers derived from a birth date or the letters of a name. It cannot fill in a missing birth time or supply the 36-point score."
        ]
      ],
      "links": [
        [
          "/free-calculators/guna-milan-calculator",
          "Guna Milan calculator and the eight factors"
        ],
        [
          "/kundli-matching",
          "Kundli matching guide"
        ],
        [
          "/hi/kundli-milan",
          "कुंडली मिलान हिंदी में"
        ]
      ]
    },
    "hi": {
      "heading": "ऑनलाइन गुण मिलान का उपयोग कैसे करें?",
      "intro": "मिलान उपकरण दो व्यक्तियों की दर्ज जन्मकुंडलियों की पारंपरिक पद्धति से तुलना करता है। दोनों की अनुमति से ही विवरण भरें और परिणाम की तुलना से पहले जन्म समय, स्थान और गणना पद्धति जाँचें।",
      "questions": [
        [
          "क्या केवल नाम से अष्टकूट गुण मिलान के अंक निकाले जा सकते हैं?",
          "नाम आधारित तुलना इस जन्मकुंडली कैलकुलेटर की पद्धति के समान नहीं है। आठ पारंपरिक गुणों के लिए चंद्र राशि और नक्षत्र सहित कुंडली के विवरण महत्वपूर्ण हैं। दर्ज जन्म-विवरण दें; अनिश्चित विवरण से परिणाम भी अनिश्चित हो सकते हैं।"
        ],
        [
          "कुंडली मिलान के अंक कैसे समझें?",
          "36 में से कुल अंकों के साथ हर गुण का अलग परिणाम देखें। अधिक या कम अंक से शादी करने का निर्णय तय नहीं होता। सहमति, सुरक्षा, साझा मूल्य, अपेक्षाएँ और संवाद पर आपस में बात करें।"
        ],
        [
          "क्या अंकज्योतिष से कुंडली मिलान के गुण निकलते हैं?",
          "गुण मिलान में दोनों जन्मकुंडलियों में चंद्रमा की स्थिति के आधार पर आठ पारंपरिक पक्षों की गणना होती है। दोनों की दर्ज जन्म तिथि, स्थानीय जन्म समय और स्थान भरें। अंकज्योतिष में जन्म तिथि या नाम के अक्षरों से अंक निकाले जाते हैं। इन अंकों से अज्ञात जन्म समय या 36 में से गुण नहीं निकाले जा सकते।"
        ]
      ],
      "links": [
        [
          "/free-calculators/guna-milan-calculator",
          "गुण मिलान कैलकुलेटर और आठ गुण (अंग्रेज़ी)"
        ],
        [
          "/hi/kundli-milan",
          "हिंदी कुंडली मिलान मार्गदर्शिका"
        ]
      ]
    },
    "hinglish": {
      "heading": "Online Guna Milan kaise use karein?",
      "intro": "Matching tool do recorded birth charts ko traditional compatibility framework mein compare karta hai. Dono logon ki permission se details enter karein aur results compare karne se pehle birth time, place aur calculation method check karein.",
      "questions": [
        [
          "Kya sirf names se Ashtakoota Guna Milan score mil sakta hai?",
          "Name-based comparison is birth-chart method ke samaan nahi hai. Traditional eight-factor score mein Moon sign aur Nakshatra jaise chart inputs important hain. Recorded birth details use karein; uncertain inputs se uncertain results ho sakte hain."
        ],
        [
          "Kundli matching score kaise padhein?",
          "36 mein se conventional total ke saath har factor dekhein. High ya low score shaadi ka decision tay nahi karta. Consent, safety, shared values, expectations aur communication par baat karein."
        ],
        [
          "Kya numerology se Kundli matching ka score nikalta hai?",
          "Guna Milan dono janm kundliyon mein Chandra ki sthiti se aath paramparik factors nikalta hai. Dono ki darj janm tithi, sthaniya janm samay aur sthan bharein. Numerology janm tithi ya naam ke aksharon se ank nikalti hai. In ankon se agyaat janm samay ya 36 mein se Guna score nahi nikalta."
        ]
      ],
      "links": [
        [
          "/free-calculators/guna-milan-calculator",
          "Guna Milan calculator aur eight factors"
        ],
        [
          "/hi/kundli-milan",
          "Hindi mein Kundli Milan guide"
        ]
      ]
    }
  },
  "tarot": {
    "en": {
      "heading": "How to use an online tarot reading",
      "intro": "Choose a reading topic and draw cards in the free tool. Treat the card symbolism as prompts for reflection rather than information about future events or another person's thoughts.",
      "questions": [
        [
          "How do I approach a daily tarot reading?",
          "Choose a practical question about your own actions, read the selected card interpretations and identify one realistic next step. A new draw is not stronger evidence, and you do not need to keep drawing until an answer feels favorable."
        ],
        [
          "Is tarot the same as a personalized Kundli report?",
          "No. Tarot uses card symbolism, while a Kundli report uses birth details and traditional chart calculations. You do not need to buy an astrology report to use this tarot tool."
        ]
      ],
      "links": [
        [
          "/learn",
          "Read the learning library"
        ],
        [
          "/free-kundli",
          "Explore the different birth-chart method"
        ]
      ]
    },
    "hi": {
      "heading": "ऑनलाइन टैरो रीडिंग का उपयोग कैसे करें?",
      "intro": "मुफ्त उपकरण में विषय चुनकर कार्ड निकालें। कार्डों के प्रतीक आत्मचिंतन के संकेत हैं, भविष्य की घटनाओं या दूसरे व्यक्ति के विचारों की विश्वसनीय जानकारी नहीं।",
      "questions": [
        [
          "दैनिक टैरो रीडिंग कैसे करें?",
          "अपने कार्यों से जुड़ा व्यावहारिक सवाल चुनें, निकाले गए कार्डों की व्याख्या पढ़ें और एक वास्तविक अगला कदम सोचें। दोबारा कार्ड निकालना अधिक मजबूत प्रमाण नहीं है; मनचाहा उत्तर मिलने तक कार्ड निकालने की आवश्यकता नहीं है।"
        ],
        [
          "क्या टैरो और व्यक्तिगत कुंडली रिपोर्ट एक ही चीज़ हैं?",
          "नहीं। टैरो में कार्डों के प्रतीक होते हैं, जबकि कुंडली रिपोर्ट जन्म विवरण और पारंपरिक कुंडली गणना पर आधारित होती है। टैरो उपकरण के लिए ज्योतिष रिपोर्ट खरीदना जरूरी नहीं है।"
        ]
      ],
      "links": [
        [
          "/learn",
          "शिक्षण सामग्री देखें"
        ],
        [
          "/hi/free-kundli",
          "जन्म कुंडली की अलग पद्धति समझें"
        ]
      ]
    },
    "hinglish": {
      "heading": "Online tarot reading kaise use karein?",
      "intro": "Free tool mein reading topic choose karke cards draw karein. Card symbolism reflection ke prompts hain, future events ya kisi doosre insaan ke thoughts ki reliable information nahi.",
      "questions": [
        [
          "Daily tarot reading kaise karein?",
          "Apne actions se juda practical question choose karein, selected cards ki interpretation padhein aur ek realistic next step sochein. Naya draw stronger evidence nahi hai; favorable answer milne tak baar-baar cards draw karna zaroori nahi."
        ],
        [
          "Kya tarot aur personalized Kundli report same hain?",
          "Nahi. Tarot card symbolism use karta hai, jabki Kundli report birth details aur traditional chart calculation par based hai. Is tarot tool ko use karne ke liye astrology report kharidna zaroori nahi."
        ]
      ],
      "links": [
        [
          "/learn",
          "Learning library dekhein"
        ],
        [
          "/hi/free-kundli",
          "Birth-chart method samjhein"
        ]
      ]
    }
  },
  "reports": {
    "en": {
      "heading": "Choosing a personalized astrology report",
      "intro": "Start with the question you want to explore. A birth-chart report, a matching report and a numerology report use different inputs and traditional methods. A longer document does not make a prediction scientifically reliable.",
      "questions": [
        [
          "What should I check before ordering a personalized astrology report?",
          "Open the specific report page and review its contents, required information, current availability and displayed fee. Provide only your own details or details you have permission to use. If an offer is unavailable, do not attempt to pay through another route."
        ],
        [
          "How does a report differ from a free reading?",
          "Free tools provide their own calculation or reflection features. An available paid report provides a longer structured interpretation for its stated topic. Buying a report is optional, and current delivery and secure access instructions appear in the report workflow."
        ]
      ],
      "links": [
        [
          "/blog/personalized-astrology-report-delivery-guide",
          "How report creation and secure delivery work"
        ],
        [
          "/free-kundli",
          "Try the free birth chart first"
        ],
        [
          "/numerology",
          "Explore free numerology tools"
        ],
        [
          "/kundli-matching",
          "Understand traditional matching"
        ]
      ]
    },
    "hi": {
      "heading": "व्यक्तिगत ज्योतिष रिपोर्ट कैसे चुनें?",
      "intro": "पहले तय करें कि आप किस विषय को समझना चाहते हैं। जन्मकुंडली, मिलान और अंक ज्योतिष रिपोर्ट में अलग विवरण व पारंपरिक पद्धतियाँ उपयोग होती हैं। अधिक लंबी रिपोर्ट भविष्यवाणी को वैज्ञानिक रूप से विश्वसनीय नहीं बनाती।",
      "questions": [
        [
          "व्यक्तिगत ज्योतिष रिपोर्ट लेने से पहले क्या देखें?",
          "संबंधित रिपोर्ट का पृष्ठ खोलकर सामग्री, आवश्यक विवरण, वर्तमान उपलब्धता और दिखाया गया शुल्क जाँचें। अपने विवरण या अनुमति प्राप्त विवरण ही भरें। कोई प्रस्ताव उपलब्ध न हो तो दूसरे रास्ते से भुगतान करने की कोशिश न करें।"
        ],
        [
          "रिपोर्ट मुफ्त रीडिंग से कैसे अलग है?",
          "मुफ्त उपकरण अपनी गणना या चिंतन सुविधाएँ देते हैं। उपलब्ध सशुल्क रिपोर्ट अपने बताए विषय पर विस्तृत संरचित व्याख्या देती है। रिपोर्ट खरीदना वैकल्पिक है; वर्तमान डिलीवरी और सुरक्षित पहुँच के निर्देश रिपोर्ट प्रक्रिया में दिखते हैं।"
        ]
      ],
      "links": [
        [
          "/blog/personalized-astrology-report-delivery-guide",
          "रिपोर्ट निर्माण और सुरक्षित डिलीवरी की जानकारी (अंग्रेज़ी)"
        ],
        [
          "/hi/free-kundli",
          "पहले मुफ्त जन्मकुंडली देखें"
        ],
        [
          "/numerology",
          "मुफ्त अंक ज्योतिष उपकरण"
        ],
        [
          "/hi/kundli-milan",
          "पारंपरिक कुंडली मिलान समझें"
        ]
      ]
    },
    "hinglish": {
      "heading": "Personalized astrology report kaise choose karein?",
      "intro": "Pehle decide karein ki kaunsa topic explore karna hai. Birth-chart, matching aur numerology reports alag inputs aur traditional methods use karti hain. Lambi report prediction ko scientifically reliable nahi banati.",
      "questions": [
        [
          "Personalized astrology report order karne se pehle kya check karein?",
          "Specific report page par contents, required details, current availability aur displayed fee dekhein. Sirf apni details ya permission wali details enter karein. Offer available nahi hai to doosre route se payment try na karein."
        ],
        [
          "Report free reading se kaise alag hai?",
          "Free tools apni calculation ya reflection features dete hain. Available paid report stated topic par longer structured interpretation deti hai. Report purchase optional hai; current delivery aur secure access instructions report workflow mein milte hain."
        ]
      ],
      "links": [
        [
          "/blog/personalized-astrology-report-delivery-guide",
          "Report creation aur secure delivery samjhein"
        ],
        [
          "/hi/free-kundli",
          "Pehle free birth chart dekhein"
        ],
        [
          "/numerology",
          "Free numerology tools explore karein"
        ],
        [
          "/hi/kundli-milan",
          "Traditional matching samjhein"
        ]
      ]
    }
  }
} as const;

export function matchingInputAnswers(query:string,locale:Locale) {
  const normalized=normalizeSearchTerm(query);
  const intent=matchingInputIntents.find(row=>normalizeSearchTerm(row.text)===normalized);
  if(!intent)return [];
  const index=resources.matching.en.questions.findIndex(([heading])=>heading===intent.heading);
  if(index<0)return [];
  const [heading,answer]=resources.matching[locale].questions[index];
  return [{path:intent.path,href:intent.path+"#"+intent.anchor,locale:locale==="hinglish"?"hi-Latn":locale,heading,answer}];
}

export async function PublicReadingGuide({ topic }: { topic: keyof typeof resources }) {
  const locale = normalizeLocale((await cookies()).get("naksharix-language")?.value);
  const content = resources[topic][locale];
  return (
    <section aria-labelledby={`reading-guide-${topic}`} className="mx-auto mb-12 max-w-6xl px-4 sm:px-6">
      <div className="rounded-3xl border border-[#e7cda3] nx-surface-panel p-5 nx-copy sm:p-8">
        <h2 id={`reading-guide-${topic}`} className="font-cinzel text-2xl font-bold nx-accent-copy">{content.heading}</h2>
        <p className="mt-4 max-w-4xl leading-7 nx-muted-copy">{content.intro}</p>
        {content.questions.map(([question, answer],index) => (
          <div key={question} className="mt-5 border-t border-[#e7cda3]/70 pt-4">
            <h3 id={topic==="matching"?answerAnchor(resources.matching.en.questions[index][0]):undefined} className="text-base font-semibold">{question}</h3>
            <p className="mt-2 max-w-4xl text-sm leading-7 nx-muted-copy">{answer}</p>
          </div>
        ))}
        <nav aria-label={({ en: "Related resources", hi: "संबंधित संसाधन", hinglish: "Related resources dekhein" } as const)[locale]} className="mt-6 flex flex-wrap gap-3 text-sm font-semibold">
          {content.links.map(([href, label]) => (
            <Link key={href} href={href} className="rounded-lg border border-[#dca956]/45 px-4 py-2 nx-accent-copy underline">{label}</Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
