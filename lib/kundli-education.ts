import { bindCalculationContract } from "@/lib/astrology/calculation-contract";
import type { KundliGuideLanguage } from "./kundli-guide-routes";

const englishGuideTitle = "What Is a Kundli? Birth Chart, Lagna, Rashi and Dasha Guide";

/** Published and private preview text. Client navigation imports only the route manifest. */
export const kundliEducation = {
  "en": {
    "label": "English",
    "title": englishGuideTitle,
    "description": "Learn how a Vedic Kundli is structured, what birth date, time and place change, and how to read lagna, rashi, nakshatra, houses and dasha responsibly.",
    "heading": englishGuideTitle,
    "intro": "A Kundli, also called Janam Kundali, Janmapatri or a Vedic birth chart, is a traditional map of planetary positions for a person's reported birth moment and birthplace. A Kundli and horoscope can both refer to this individual chart. A daily sign horoscope is broader and applies to people who share a sign. The importance of Kundli in Vedic astrology lies in using one birth moment to interpret houses, planetary positions and periods. These readings are a cultural tradition.",
    "sections": [
      [
        "The twelve houses and Lagna",
        "Lagna is the ascendant, the zodiac sign rising at the eastern horizon for the chosen place and time. A traditional chart arranges twelve houses representing broad areas of life. A planet's meaning is read in relation to its sign, house, and other chart factors, not in isolation. The same chart may be displayed in North or South Indian styles without changing the underlying positions."
      ],
      [
        "Rashi, Nakshatra and Dasha",
        "Rashi commonly refers to the Moon sign in Vedic use, while Nakshatra divides the zodiac into 27 lunar mansion segments. Vimshottari Dasha is a traditional sequence of planetary periods. These are different concepts; a single favourable or unfavourable label should not be treated as an event prediction. Different calculation settings can also lead to differences between websites."
      ],
      [
        "Birth time and birthplace accuracy",
        "Use a recorded birth time and the correct local birthplace whenever possible. Birth time can change the ascendant or house placement, especially near boundaries. Historical time zones and daylight-saving rules matter. If a birth time is estimated or unknown, avoid precise conclusions that depend on the ascendant. Check whether you are comparing charts with similar ayanamsha and node conventions."
      ]
    ],
    "faq": [
      [
        "Do I need coordinates to generate a Kundli?",
        "On Naksharix, you enter your birthplace and the application attempts to resolve the coordinates; you do not need to calculate latitude and longitude yourself."
      ],
      [
        "Can a birth chart predict my future with certainty?",
        "No. Vedic astrology is a cultural interpretive tradition, not a scientifically established way to predict individual outcomes."
      ],
      [
        "Why might two Kundli websites disagree?",
        "They may use different ayanamsha, house, time-zone or Rahu/Ketu settings. Compare calculation methods before assuming a particular result is wrong."
      ]
    ],
    "cta": "Generate a free Kundli",
    "matching": "Explore Kundli matching",
    "caution": "Use traditional interpretations for reflection, not as a substitute for health, financial, legal or relationship decisions."
  },
  "hi": {
    "label": "हिन्दी",
    "title": "कुंडली क्या है? लग्न, राशि, नक्षत्र और दशा समझें",
    "description": "जन्म कुंडली कैसे बनती है? जन्म समय, स्थान, लग्न, बारह भाव, राशि, नक्षत्र और दशा का अर्थ सरल हिंदी में जानें।",
    "heading": "जन्म कुंडली क्या है और इसे कैसे समझें?",
    "intro": "जन्म कुंडली या जन्मपत्री वैदिक ज्योतिष की एक पारंपरिक पद्धति है। इसमें व्यक्ति की बताई गई जन्म-तारीख, समय और स्थान के आधार पर ग्रहों की स्थिति का मानचित्र बनाया जाता है। इसे सांस्कृतिक परंपरा और आत्मचिंतन के संदर्भ में पढ़ना उचित है; यह भविष्य की निश्चित जानकारी नहीं देती।",
    "sections": [
      [
        "लग्न और बारह भाव का अर्थ",
        "लग्न उस राशि को कहते हैं जो जन्म के चुने हुए समय और स्थान पर पूर्वी क्षितिज में उदित हो रही होती है। कुंडली के बारह भाव जीवन के अलग-अलग विषयों के प्रतीक माने जाते हैं। किसी ग्रह को समझने के लिए उसकी राशि, भाव और अन्य स्थितियों को साथ देखना चाहिए। उत्तर भारतीय और दक्षिण भारतीय कुंडली की बनावट अलग दिख सकती है, जबकि मूल ग्रह-स्थिति समान रह सकती है।"
      ],
      [
        "राशि, नक्षत्र और दशा में अंतर",
        "वैदिक ज्योतिष में राशि से अक्सर चंद्र राशि का अभिप्राय होता है। नक्षत्र आकाशीय पथ को 27 पारंपरिक भागों में बाँटने की अवधारणा है। विंशोत्तरी दशा ग्रहों से जुड़े कालखंडों का पारंपरिक क्रम है। ये तीनों अलग बातें हैं। केवल एक योग, दोष या संख्या के आधार पर किसी व्यक्ति का भविष्य तय नहीं किया जा सकता।"
      ],
      [
        "सही जन्म-समय क्यों जरूरी है?",
        "जन्म के समय और स्थान से लग्न तथा भावों की गणना प्रभावित होती है। कुछ परिस्थितियों में समय की थोड़ी सी गलती भी लग्न बदल सकती है। पुराने समय-क्षेत्र या डेलाइट सेविंग के नियम भी मायने रखते हैं। यदि जन्म-समय का पता नहीं है, तो बहुत बारीक निष्कर्ष न निकालें। दो वेबसाइटों की कुंडली तुलना करते समय अयनांश और राहु-केतु की गणना की पद्धति भी देखें।"
      ]
    ],
    "faq": [
      [
        "क्या कुंडली के लिए अक्षांश और देशांतर खुद लिखना होगा?",
        "नहीं। Naksharix में जन्मस्थान बताने पर उपलब्ध सुविधा उसके निर्देशांक खोजने का प्रयास करती है।"
      ],
      [
        "क्या जन्म कुंडली भविष्य की गारंटी देती है?",
        "नहीं। ज्योतिष एक पारंपरिक व्याख्यात्मक प्रणाली है, किसी व्यक्तिगत घटना की वैज्ञानिक रूप से प्रमाणित भविष्यवाणी नहीं।"
      ],
      [
        "एक ही जन्म विवरण से दो कुंडलियाँ अलग क्यों दिखती हैं?",
        "अयनांश, समय-क्षेत्र, भाव-पद्धति या राहु-केतु की गणना अलग होने से परिणाम बदल सकते हैं।"
      ]
    ],
    "cta": "फ्री जन्म कुंडली बनाएं",
    "matching": "कुंडली मिलान समझें",
    "caution": "स्वास्थ्य, विवाह, निवेश या कानूनी फैसलों के लिए केवल ज्योतिषीय संकेतों पर निर्भर न रहें।"
  },
  "mr": {
    "label": "मराठी",
    "title": "जन्मकुंडली म्हणजे काय? लग्न, रास, नक्षत्र आणि दशा",
    "description": "वैदिक जन्मकुंडलीतील बारा भाव, लग्न, चंद्ररास, नक्षत्र, दशा आणि जन्मवेळेचे महत्त्व मराठीत समजून घ्या.",
    "heading": "जन्मकुंडली म्हणजे काय आणि ती कशी समजून घ्यावी?",
    "intro": "जन्मकुंडली किंवा जन्मपत्रिका ही वैदिक ज्योतिषातील पारंपरिक संकल्पना आहे. जन्माची तारीख, अचूक वेळ आणि ठिकाण यांच्या आधारे ग्रहस्थितीचा नकाशा तयार केला जातो. हा नकाशा सांस्कृतिक संदर्भ आणि आत्मचिंतनासाठी वापरला जातो; भविष्यातील घटना निश्चितपणे सांगणारा वैज्ञानिक पुरावा म्हणून त्याकडे पाहू नये.",
    "sections": [
      [
        "लग्न आणि बारा भाव",
        "जन्माच्या वेळी पूर्व क्षितिजावर उगवणारी रास म्हणजे लग्न. कुंडलीतील बारा भाव जीवनाच्या विविध पैलूंशी पारंपरिकरीत्या जोडलेले असतात. एखाद्या ग्रहाचा अर्थ लावताना त्याची रास, भाव आणि इतर ग्रहस्थिती यांचा एकत्र विचार केला जातो. उत्तर भारतीय व दक्षिण भारतीय कुंडलींची मांडणी वेगळी असली, तरी मूलभूत ग्रहस्थिती समान असू शकते."
      ],
      [
        "रास, नक्षत्र आणि दशा",
        "वैदिक संदर्भात रास म्हणजे अनेकदा चंद्ररास असते. नक्षत्र ही आकाशीय मार्गाच्या २७ पारंपरिक विभागांची संकल्पना आहे. विंशोत्तरी दशा ग्रहांशी संबंधित कालखंडांची परंपरागत पद्धत आहे. ही तीन वेगवेगळी मोजमापे आहेत. एका योगावर किंवा दोषावरून व्यक्तीचे आयुष्य ठरवणे योग्य नाही."
      ],
      [
        "जन्मवेळ अचूक असणे महत्त्वाचे",
        "जन्मस्थान आणि वेळ बदलल्यास लग्न किंवा भावांची मांडणी बदलू शकते. विशेषतः राशीच्या सीमेच्या आसपास काही मिनिटांचा फरक महत्त्वाचा ठरू शकतो. जुने वेळक्षेत्र आणि डेलाइट सेव्हिंगचे नियमही तपासावेत. जन्मवेळ निश्चित नसेल, तर अत्यंत तपशीलवार निष्कर्ष टाळा. वेगवेगळ्या संकेतस्थळांची कुंडली तुलना करताना अयनांश व राहू-केतूच्या गणनेची पद्धत पाहा."
      ]
    ],
    "faq": [
      [
        "जन्मकुंडलीसाठी अक्षांश-रेखांश स्वतः मोजावे लागतात का?",
        "नाही. Naksharix मध्ये जन्मस्थान भरल्यावर उपलब्ध प्रणाली स्थानाचे निर्देशांक शोधण्याचा प्रयत्न करते."
      ],
      [
        "कुंडली भविष्याची खात्री देते का?",
        "नाही. ज्योतिष ही पारंपरिक व्याख्येची पद्धत आहे; वैयक्तिक घटनांची वैज्ञानिकदृष्ट्या सिद्ध भविष्यवाणी नाही."
      ],
      [
        "दोन संकेतस्थळांवरील कुंडली वेगळी का असते?",
        "अयनांश, वेळक्षेत्र, भावपद्धती किंवा राहू-केतू मोजण्याच्या नियमांमुळे फरक पडू शकतो."
      ]
    ],
    "cta": "मोफत जन्मकुंडली तयार करा",
    "matching": "कुंडली जुळवणी पाहा",
    "caution": "आरोग्य, आर्थिक व्यवहार, विवाह किंवा कायदेशीर निर्णय घेताना केवळ ज्योतिषावर अवलंबून राहू नका."
  },
  "bn": {
    "label": "বাংলা",
    "title": "জন্মকুণ্ডলী কী? লগ্ন, রাশি, নক্ষত্র ও দশা বোঝার নির্দেশিকা",
    "description": "বাংলায় বৈদিক জন্মকুণ্ডলী, বারোটি ভাব, লগ্ন, চন্দ্ররাশি, নক্ষত্র, দশা এবং জন্মসময়ের গুরুত্ব সম্পর্কে জানুন।",
    "heading": "জন্মকুণ্ডলী কী এবং কীভাবে বুঝবেন?",
    "intro": "জন্মকুণ্ডলী বা জন্মপত্রিকা বৈদিক জ্যোতিষের একটি প্রচলিত ধারণা। জন্মের তারিখ, সময় ও স্থান অনুযায়ী গ্রহগুলির অবস্থান একটি চার্টে দেখানো হয়। এটি সাংস্কৃতিক ঐতিহ্য ও আত্মপর্যালোচনার অংশ হিসেবে পড়া যেতে পারে; ভবিষ্যতের ঘটনা নির্ভুলভাবে বলার বৈজ্ঞানিক প্রমাণ হিসেবে নয়।",
    "sections": [
      [
        "লগ্ন ও বারোটি ভাব",
        "জন্মমুহূর্তে পূর্ব আকাশে যে রাশিটি উঠছিল, তাকে লগ্ন বলা হয়। জন্মকুণ্ডলীর বারোটি ভাবকে জীবনের বিভিন্ন ক্ষেত্রের সঙ্গে ঐতিহ্যগতভাবে যুক্ত করা হয়। কোনো একটি গ্রহকে আলাদা করে বিচার না করে তার রাশি, ভাব এবং অন্য অবস্থানও দেখতে হয়। উত্তর ভারতীয় ও দক্ষিণ ভারতীয় চার্টের নকশা আলাদা হলেও গ্রহগুলির মূল অবস্থান একই থাকতে পারে।"
      ],
      [
        "রাশি, নক্ষত্র ও দশার পার্থক্য",
        "বৈদিক ব্যবহারে রাশি বলতে অনেক সময় চন্দ্ররাশি বোঝায়। নক্ষত্র হলো আকাশপথকে ২৭টি প্রচলিত ভাগে দেখার ব্যবস্থা। বিংশোত্তরী দশা গ্রহসম্পর্কিত সময়পর্বের একটি ঐতিহ্যগত ক্রম। এই ধারণাগুলি এক নয়। একটি যোগ বা দোষের ওপর ভিত্তি করে কারও জীবন সম্পর্কে নিশ্চিত সিদ্ধান্ত নেওয়া উচিত নয়।"
      ],
      [
        "জন্মসময় নির্ভুল হওয়া কেন দরকার",
        "জন্মের স্থান ও সময় লগ্ন এবং ভাবের অবস্থানকে প্রভাবিত করতে পারে। সীমান্তবর্তী অবস্থায় কয়েক মিনিটের পার্থক্যও গুরুত্বপূর্ণ হতে পারে। ঐতিহাসিক সময় অঞ্চল ও ডেলাইট সেভিং নিয়মও খেয়াল রাখতে হয়। জন্মসময় জানা না থাকলে খুব সূক্ষ্ম ভবিষ্যদ্বাণীকে নিশ্চিত ভাববেন না। দুটি সাইটের ফল তুলনার সময় অয়নাংশ ও রাহু-কেতুর গণনাপদ্ধতিও দেখুন।"
      ]
    ],
    "faq": [
      [
        "জন্মস্থানের অক্ষাংশ ও দ্রাঘিমাংশ নিজে দিতে হবে?",
        "না। Naksharix-এ জন্মস্থান লিখলে ব্যবস্থা উপলব্ধ তথ্য থেকে স্থানাঙ্ক খোঁজার চেষ্টা করে।"
      ],
      [
        "জন্মকুণ্ডলী কি ভবিষ্যৎ নিশ্চিতভাবে বলে?",
        "না। জ্যোতিষ একটি প্রথাগত ব্যাখ্যামূলক পদ্ধতি, ব্যক্তিগত ঘটনার বৈজ্ঞানিকভাবে প্রতিষ্ঠিত ভবিষ্যদ্বাণী নয়।"
      ],
      [
        "দুটি সাইটের কুণ্ডলী আলাদা কেন?",
        "অয়নাংশ, সময় অঞ্চল, ভাব নির্ধারণ বা রাহু-কেতুর হিসাবের নিয়ম আলাদা হতে পারে।"
      ]
    ],
    "cta": "বিনামূল্যে জন্মকুণ্ডলী তৈরি করুন",
    "matching": "কুণ্ডলী মিলন দেখুন",
    "caution": "স্বাস্থ্য, অর্থনীতি, আইন বা সম্পর্কের গুরুত্বপূর্ণ সিদ্ধান্তে শুধু জ্যোতিষের ওপর নির্ভর করবেন না।"
  },
  "es": {
    "label": "Español",
    "title": "¿Qué es una Kundli? Guía de carta natal védica, Lagna y Dasha",
    "description": "Descubre qué es una Kundli, cómo funcionan las doce casas, el ascendente, Rashi, Nakshatra y Dasha, y por qué importan la hora y el lugar de nacimiento.",
    "heading": "¿Qué es una Kundli o carta natal védica?",
    "intro": "Una Kundli, también llamada Janam Kundali, es una carta tradicional de la astrología védica. Representa posiciones planetarias calculadas para una fecha, una hora y un lugar de nacimiento determinados. Muchas personas la consultan como parte de una tradición cultural y para reflexionar; no constituye una prueba científica de acontecimientos futuros.",
    "sections": [
      [
        "El ascendente (Lagna) y las doce casas",
        "El Lagna es el signo zodiacal que ascendía por el horizonte oriental en el momento y lugar elegidos. Una carta tradicional se divide en doce casas relacionadas simbólicamente con distintos ámbitos de la vida. La interpretación considera el signo, la casa y las demás posiciones planetarias en conjunto. Los diseños de cartas del norte y del sur de la India pueden ser diferentes sin alterar las posiciones calculadas."
      ],
      [
        "Rashi, Nakshatra y Dasha no son lo mismo",
        "En el uso védico, Rashi suele referirse al signo lunar. Nakshatra designa una división tradicional del recorrido zodiacal en 27 segmentos. La Dasha Vimshottari organiza períodos simbólicos asociados a los planetas. Son conceptos distintos: una etiqueta favorable o desfavorable no determina el futuro de una persona. Además, los sitios pueden emplear convenciones de cálculo diferentes."
      ],
      [
        "Por qué importan la hora y la ciudad de nacimiento",
        "La hora precisa y la ubicación influyen en el ascendente y en la distribución de las casas. Unos minutos pueden marcar diferencias cerca de los límites de un signo. También importan los cambios históricos de huso horario y de horario de verano. Si desconoces la hora exacta, evita conclusiones muy específicas. Al comparar sitios, revisa el ayanamsha y las convenciones de Rahu y Ketu."
      ]
    ],
    "faq": [
      [
        "¿Debo introducir coordenadas geográficas?",
        "En Naksharix puedes indicar tu lugar de nacimiento; el sistema intenta resolver las coordenadas mediante los datos disponibles."
      ],
      [
        "¿Predice una Kundli mi futuro con certeza?",
        "No. La astrología védica es una tradición interpretativa y no un procedimiento científicamente probado para predecir sucesos personales."
      ],
      [
        "¿Por qué dos cartas pueden ser distintas?",
        "Pueden variar el ayanamsha, el huso horario, el sistema de casas o la convención utilizada para Rahu y Ketu."
      ]
    ],
    "cta": "Crear una Kundli gratuita",
    "matching": "Explorar compatibilidad védica",
    "caution": "No sustituyas el asesoramiento médico, jurídico o financiero ni tus decisiones personales por interpretaciones astrológicas."
  },
  "fr": {
    "label": "Français",
    "title": "Qu'est-ce qu'une Kundli ? Guide du thème astral védique",
    "description": "Comprendre le thème natal védique, le Lagna, les douze maisons, le Rashi, les Nakshatra et les Dasha, ainsi que l'importance de l'heure de naissance.",
    "heading": "Qu'est-ce qu'une Kundli, ou thème natal védique ?",
    "intro": "Une Kundli, également appelée Janam Kundali, est une carte traditionnelle utilisée en astrologie védique. Elle représente des positions planétaires calculées pour une date, une heure et un lieu de naissance. Elle peut être consultée comme élément de patrimoine culturel ou de réflexion personnelle, mais elle ne permet pas de prédire scientifiquement l'avenir.",
    "sections": [
      [
        "Le Lagna et les douze maisons",
        "Le Lagna correspond au signe qui se levait à l'horizon oriental au moment et au lieu choisis. Le thème comporte douze maisons associées, dans la tradition, à différents domaines de la vie. Une position planétaire s'examine avec son signe, sa maison et les autres éléments du thème. Les représentations du nord et du sud de l'Inde peuvent différer sans modifier les positions de départ."
      ],
      [
        "Rashi, Nakshatra et Dasha : trois notions distinctes",
        "Dans l'usage védique, le Rashi désigne souvent le signe lunaire. Le Nakshatra correspond à l'une des 27 divisions traditionnelles du parcours zodiacal. La Dasha Vimshottari est une succession conventionnelle de périodes associées aux planètes. Ces notions ne se remplacent pas entre elles : un indicateur isolé ne permet pas de conclure à un événement futur."
      ],
      [
        "L'importance de l'heure et du lieu de naissance",
        "Une heure de naissance précise et un lieu correctement identifié influencent le calcul de l'ascendant et des maisons. Près d'une limite, quelques minutes peuvent compter. Les anciens fuseaux horaires et les changements d'heure d'été ont aussi leur importance. Si l'heure est inconnue, évitez les interprétations trop détaillées. Pour comparer deux sites, examinez l'ayanamsha et les conventions de calcul de Rahu et Ketu."
      ]
    ],
    "faq": [
      [
        "Faut-il saisir soi-même la latitude et la longitude ?",
        "Sur Naksharix, vous indiquez votre lieu de naissance et le service tente de retrouver les coordonnées à partir des données disponibles."
      ],
      [
        "Une Kundli peut-elle prédire l'avenir avec certitude ?",
        "Non. L'astrologie védique est une tradition interprétative, et non une méthode scientifiquement établie pour prévoir les événements individuels."
      ],
      [
        "Pourquoi deux thèmes peuvent-ils différer ?",
        "Le choix de l'ayanamsha, du fuseau horaire, des maisons ou du calcul de Rahu et Ketu peut modifier les résultats."
      ]
    ],
    "cta": "Créer une Kundli gratuite",
    "matching": "Comprendre la compatibilité védique",
    "caution": "N'utilisez pas l'astrologie pour remplacer les conseils médicaux, juridiques ou financiers ni votre propre jugement."
  }
} as const satisfies Record<KundliGuideLanguage, unknown>;
bindCalculationContract(kundliEducation, "education");

// New English explanations have no translated counterparts. Keep the six
// aligned editorial editions intact and share this supplement with the page,
// search passages and the English-source corpus exporter.
export const englishKundliGuideFaqSupplement = [
  [
    "What does horoscope mean in a birth-chart guide?",
    "A horoscope can mean an individual's natal chart or a general forecast for a sign. In this guide, Kundli means the natal chart calculated for a person's birth date, local time and place. A daily or weekly sign horoscope describes a broad group and does not recreate that person's ascendant, houses or Dasha. Use a Kundli to understand the individual chart's structure, and read a sign horoscope as a separate, general interpretation."
  ],
  [
    "Why do Vedic astrology readings start with a Kundli?",
    "In traditional Vedic astrology, a Kundli provides a shared starting record of the birth inputs, planetary positions, signs and houses. A reader uses that record when discussing the ascendant, Moon sign and Dasha, instead of treating a single sign as the whole chart. Start by checking the date, local time, birthplace and calculation settings, then read the main chart terms together. This traditional use of a chart does not make its interpretations certain."
  ]
] as const;

export function kundliGuideFaq(locale: KundliGuideLanguage) {
  return locale === "en"
    ? [...englishKundliGuideFaqSupplement, ...kundliEducation.en.faq]
    : kundliEducation[locale].faq;
}

export { kundliGuideLanguages, kundliGuidePath, indexableKundliGuideLanguages, isIndexableKundliGuideLanguage, type KundliGuideLanguage } from "./kundli-guide-routes";
