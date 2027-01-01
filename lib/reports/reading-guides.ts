// Editorial examples only. Prices, deliverables, availability and sample files belong to the catalogue.
type Text = readonly [english: string, hindi: string, hinglish: string];
type ReadingGuide = {
  question: Text;
  example: Text;
  free: readonly [href: string, label: Text];
  related: readonly string[];
};

export const guides = {
  "premium-kundli": {
    question: ["What does the report add to a free chart?", "मुफ़्त कुंडली से आगे क्या समझ सकते हैं?", "Free chart se aage kya samjhein?"],
    example: ["A chart might show Libra rising and the Moon in Taurus. The first label locates the houses, while the second describes the Moon’s sign. Start with those labels in the free chart. Choose the report if you want to compare houses, Navamsa and Dasha together.", "किसी कुंडली में तुला लग्न और वृषभ चंद्र राशि हो सकती है। पहले से भावों का क्रम समझते हैं और दूसरे से चंद्रमा की राशि। मुफ्त कुंडली में दोनों देखें। भाव, नवांश और दशा को साथ समझने के लिए विस्तृत रिपोर्ट देखें।", "Tula Lagna aur Vrishabha Moon sign ek hi chart mein ho sakte hain. Pehle free chart ke labels dekhein. Houses, Navamsa aur Dasha ko saath padhne ke liye detailed report dekhein."],
    free: ["/kundli", ["Make a free chart", "मुफ़्त कुंडली बनाएं", "Free Kundli banayein"]],
    related: ["baby-name-report", "manglik-kaal-sarp-report"]
  },
  "couple-kundli": {
    question: ["What does 24 out of 36 mean?", "36 में से 24 का क्या मतलब है?", "36 mein se 24 ka kya matlab hai?"],
    example: ["Two pairs can both score 24 yet differ on individual factors. Read the eight rows before the total. The score cannot predict the chance of a happy marriage. Discuss expectations and mutual consent independently.", "दो जोड़ियों के 24 अंक अलग-अलग कूटों से बन सकते हैं। कुल से पहले आठों कूट देखें। इस अंक से शादी की सफलता का प्रतिशत तय नहीं होता। आपसी सहमति और अपेक्षाओं पर अलग से बात करें।", "Do pairs ka total 24 ho sakta hai aur individual factors alag. Aath koot dekhein. Score se shaadi ki success ka percentage tay nahi hota. Mutual consent aur expectations par baat karein."],
    free: ["/matchmaking", ["Compare eight factors", "आठ कूटों का मिलान करें", "Aath factors compare karein"]],
    related: ["love-report", "manglik-kaal-sarp-report"]
  },
  "career-report": {
    question: ["How could I use the 90-day plan?", "90 दिनों की योजना का उपयोग कैसे करें?", "90 din ke plan ko kaise use karein?"],
    example: ["Suppose you want to teach. Spend the first month preparing a short lesson, the next month trying it with a small group and the last month reviewing feedback. Use the chart as a reflection prompt. A job or promotion is never assured.", "अगर आप पढ़ाना चाहते हैं तो पहले महीने एक छोटा पाठ तैयार करें। दूसरे में कुछ लोगों को पढ़ाएं। तीसरे में उनकी राय के आधार पर सुधार करें। कुंडली विचार करने का एक माध्यम है। नौकरी या पदोन्नति तय नहीं होती।", "Teaching mein interest hai? Pehle mahine lesson banayein, doosre mein ek group ko padhayein aur teesre mein feedback se sudhaar karein. Isse job ya promotion ki guarantee nahi milti."],
    free: ["/career-astrology", ["Read the career guide", "करियर की गाइड पढ़ें", "Career guide padhein"]],
    related: ["fortune-report", "yearly-horoscope-report"]
  },
  "wealth-report": {
    question: ["How can I use a money reflection checklist?", "पैसों की आदतों पर कैसे विचार करें?", "Money habits ka review kaise karein?"],
    example: ["Choose one recurring expense and write down what you expected to spend and what actually happened. Use the comparison to frame questions. A chart cannot establish investment returns or replace financial advice.", "एक नियमित खर्च चुनें। आपने कितना सोचा था और वास्तव में कितना खर्च हुआ, दोनों लिखें। इस फर्क से सवाल बनाएं। कुंडली निवेश का लाभ तय नहीं कर सकती और वित्तीय सलाह की जगह नहीं लेती।", "Ek regular kharche ka estimate aur actual bill compare karein. Apne sawaal note karein. Chart se investment returns tay nahi hote. Yeh financial advice nahi hai."],
    free: ["/learn/kundli-explained", ["Learn how houses work", "भावों का अर्थ समझें", "Houses samjhein"]],
    related: ["career-report", "fortune-report"]
  },
  "love-report": {
    question: ["Do I need another person’s details?", "क्या साथी का विवरण भी चाहिए?", "Kya partner ki details bhi chahiye?"],
    example: ["This reading considers your own chart. A useful question is how you ask for time together after a difficult week. It cannot reveal another person’s feelings. For a comparison, use both charts only with permission.", "यह अध्ययन आपकी अपनी कुंडली पर है। सोचें कि कठिन सप्ताह के बाद साथ समय बिताने की इच्छा आप कैसे जताते हैं। इससे दूसरे व्यक्ति की भावनाएं जानना संभव नहीं है। दो कुंडलियों के मिलान के लिए पहले अनुमति लें।", "Yeh aapke apne chart par hai. Busy week ke baad saath samay bitane ki baat kaise rakhenge? Kisi aur ki feelings ka pata chart se nahi chalta. Matching ke liye permission lein."],
    free: ["/weekly-love-horoscope", ["Read the weekly reflection", "साप्ताहिक विचार पढ़ें", "Weekly reflection padhein"]],
    related: ["couple-kundli"]
  },
  "baby-name-report": {
    question: ["How do I compare a shortlist of names?", "चुने हुए नामों की तुलना कैसे करें?", "Shortlist ke naam kaise compare karein?"],
    example: ["Start with the suggested sound for the Nakshatra quarter, then say each candidate aloud with the family name. Two spellings may sound alike and give different name numbers. Keep pronunciation, meaning and family preference in view.", "नक्षत्र के चरण की आरंभिक ध्वनि देखें। हर नाम को उपनाम के साथ बोलें। समान उच्चारण वाली दो वर्तनियों के नामांक अलग हो सकते हैं। अर्थ, उच्चारण और परिवार की पसंद भी देखें।", "Nakshatra pada ki sound se shuru karein. Har naam surname ke saath bolkar dekhein. Ek hi sound ki do spellings se alag name numbers aa sakte hain. Meaning aur family preference bhi dekhein."],
    free: ["/free-calculators/nakshatra-calculator", ["Check the birth star", "जन्म नक्षत्र देखें", "Janma Nakshatra dekhein"]],
    related: ["name-correction-report", "premium-kundli"]
  },
  "sade-sati-report": {
    question: ["Which sign starts the comparison?", "तुलना किस राशि से शुरू होती है?", "Comparison kis Rashi se hota hai?"],
    example: ["If the natal Moon is in Taurus, the traditional three-sign sequence is Aries, Taurus and Gemini. Compare Saturn’s position to those signs. Retrograde motion can revisit a boundary. A phase alone says nothing certain about an event.", "वृषभ में जन्म का चंद्रमा हो तो पारंपरिक क्रम मेष, वृषभ और मिथुन है। शनि की स्थिति इनसे मिलाएं। वक्री गति में सीमा दोबारा पार हो सकती है। केवल चरण से कोई घटना तय नहीं होती।", "Vrishabha Moon ke liye Mesha, Vrishabha aur Mithuna ka sequence dekhein. Shani retrograde ho to boundary dobara cross ho sakti hai. Phase se koi event tay nahi hota."],
    free: ["/free-calculators/moon-sign-calculator", ["Find your Moon sign", "चंद्र राशि जानें", "Moon sign dekhein"]],
    related: ["transit-report", "rahu-ketu-report"]
  },
  "manglik-kaal-sarp-report": {
    question: ["Why can two rule checks differ?", "दो गणनाओं में अंतर क्यों हो सकता है?", "Do checks alag kyun aa sakte hain?"],
    example: ["Mars counted from the ascendant may occupy a different numbered house when counted from the Moon. Compare the reference point and exceptions before comparing labels. The node-axis check is separate. A label cannot decide whether to marry.", "लग्न और चंद्रमा से गिनने पर मंगल का भाव अलग हो सकता है। नतीजे मिलाने से पहले आधार और अपवाद देखें। राहु और केतु की धुरी की जांच अलग है। किसी एक संकेत से विवाह का निर्णय तय नहीं होता।", "Lagna aur Moon se count karne par Mars ka house number badal sakta hai. Pehle reference aur exceptions dekhein. Rahu–Ketu axis alag check hai. Ek label se shaadi ka faisla tay nahi hota."],
    free: ["/blog/kaal-sarp-dosha-rule", ["Read the rule and limits", "नियम और सीमाएं पढ़ें", "Rule aur limitations samjhein"]],
    related: ["couple-kundli", "rahu-ketu-report"]
  },
  "numerology-lo-shu-report": {
    question: ["What does a repeated digit show?", "दोहराया अंक क्या बताता है?", "Repeat digit kaise padhein?"],
    example: ["In a practice grid, two occurrences of 3 go into the same cell. Count the original digits first, then check which derived numbers the method includes. An empty cell has no bearing on a person’s worth or ability.", "अभ्यास में 3 दो बार आए तो उसी खाने में दो बार लिखें। पहले मूल अंक गिनें, फिर देखें कि विधि कौन से निकाले हुए अंक जोड़ती है। खाली खाने से किसी की योग्यता तय नहीं होती।", "Practice grid mein 3 do baar aaye to usi cell mein likhein. Original digits aur derived numbers ko alag ginen. Empty cell se ability tay nahi hoti."],
    free: ["/free-calculators/lo-shu-grid-calculator", ["Build a free grid", "मुफ़्त ग्रिड बनाएं", "Free grid banayein"]],
    related: ["name-correction-report", "fortune-report"]
  },
  "name-correction-report": {
    question: ["Why does spelling affect the result?", "वर्तनी से नामांक कैसे बदलता है?", "Spelling se name number kyun badalta hai?"],
    example: ["Try Mira and Meera as a fictional comparison. The spoken name may be similar but the letters being counted differ. Check the method and retain the spelling you prefer. A change of legal name is unnecessary for this exercise.", "मीरा की दो वर्तनियों Mira और Meera को उदाहरण मानें। उच्चारण मिलता है लेकिन गिने जाने वाले अक्षर अलग हैं। विधि देखें और अपनी पसंद की वर्तनी रखें। इस अभ्यास के लिए कानूनी नाम बदलना आवश्यक नहीं है।", "Mira aur Meera ka pronunciation milta hai lekin letters alag hain. Same method mein compare karein. Is exercise ke liye legal name badalna zaroori nahi."],
    free: ["/free-calculators/name-number-calculator", ["Try two spellings", "दो वर्तनियां आज़माएं", "Do spellings try karein"]],
    related: ["numerology-lo-shu-report", "baby-name-report"]
  },
  "yearly-horoscope-report": {
    question: ["How is a personal year different from a sign guide?", "व्यक्तिगत वर्ष और राशि गाइड में क्या अंतर है?", "Personal year aur Rashi guide mein kya farq hai?"],
    example: ["A sign guide is shared by everyone reading that sign. For a personal review, pick one skill to practise and revisit it each quarter alongside the Dasha and monthly snapshots. Keep your own notes on what changed.", "राशि गाइड सभी पाठकों के लिए साझा होती है। व्यक्तिगत समीक्षा के लिए एक कौशल चुनें। हर तिमाही में दशा और मासिक ग्रह स्थिति के साथ उसका अभ्यास देखें। बदलाव अपने शब्दों में लिखें।", "Rashi guide sabke liye common hai. Ek skill chunein aur har quarter mein Dasha aur monthly positions ke saath apni progress note karein."],
    free: ["/yearly-horoscope", ["See the annual sign guide", "वार्षिक राशिफल देखें", "Yearly guide dekhein"]],
    related: ["fortune-report", "transit-report"]
  },
  "transit-report": {
    question: ["Why can the same transit mean different things?", "एक ही गोचर का संदर्भ कैसे बदलता है?", "Ek hi transit ka context kyun badalta hai?"],
    example: ["A planet in Gemini is in the third whole sign from Aries but the second from Taurus. The planet stays put and the starting point changes. Compare six monthly checkpoints using the same reference throughout.", "मिथुन में ग्रह मेष से तीसरी और वृषभ से दूसरी राशि में है। ग्रह की जगह वही है, गिनती का आधार बदलता है। छह मासिक स्थितियां एक ही आधार से देखें।", "Mithuna, Mesha se teesri aur Vrishabha se doosri Rashi hai. Planet wahi hai, counting point badla hai. Chhah monthly snapshots ko same reference se dekhein."],
    free: ["/transits", ["Check current transits", "वर्तमान गोचर देखें", "Current Gochar dekhein"]],
    related: ["jupiter-transit-report", "rahu-ketu-report", "sade-sati-report"]
  },
  "rahu-ketu-report": {
    question: ["Why read both lunar nodes together?", "राहु और केतु को साथ क्यों देखें?", "Rahu aur Ketu saath kyun dekhein?"],
    example: ["In a simple sign example, Rahu in Aries puts Ketu in Libra, opposite it. First mark that axis in the birth chart, then check the dated position separately. Comparing a birth position to a current one can explain apparently conflicting readings.", "उदाहरण में मेष में राहु हो तो केतु सामने तुला में होगा। पहले जन्म कुंडली में यह धुरी अंकित करें। फिर गोचर की तारीख के अनुसार स्थिति अलग देखें। जन्म और वर्तमान स्थिति अलग होने से दो विवरण अलग दिख सकते हैं।", "Mesha mein Rahu ho to saamne Tula mein Ketu hota hai. Pehle birth chart ki axis dekhein, phir date ke hisaab se current position. Dono ko alag note karein."],
    free: ["/transits", ["Explore the lunar nodes", "राहु और केतु का गोचर देखें", "Rahu aur Ketu ka Gochar dekhein"]],
    related: ["transit-report", "sade-sati-report"]
  },
  "jupiter-transit-report": {
    question: ["What can monthly snapshots tell me?", "मासिक स्थितियों को कैसे पढ़ें?", "Monthly positions ko kaise padhein?"],
    example: ["Jupiter may be in the same sign at two monthly checkpoints even if it moved within the sign. A snapshot cannot pinpoint the moment of a change. Use the twelve observations to revisit a learning goal.", "दो महीनों में गुरु एक ही राशि में रहकर भी उसके भीतर आगे या पीछे जा सकता है। मासिक स्थिति से परिवर्तन का सटीक क्षण नहीं मिलता। बारह स्थितियों के साथ सीखने के किसी लक्ष्य की समीक्षा करें।", "Do monthly dates par Guru ki Rashi same ho sakti hai jabki degree badli ho. Snapshot se exact change time nahi milta. Baarah observations ke saath learning goal ka review karein."],
    free: ["/transits", ["Explore the transit timeline", "गोचर का क्रम देखें", "Transit timeline dekhein"]],
    related: ["transit-report", "yearly-horoscope-report"]
  },
  "fortune-report": {
    question: ["How should I compare different traditions?", "दो परंपराओं की तुलना कैसे करें?", "Do traditions kaise compare karein?"],
    example: ["For a possible course, use the chart section to frame questions about time and the number section as a separate reflection. Compare both with the actual timetable and fee. Agreement between traditions is no guarantee of an outcome.", "किसी नए पाठ्यक्रम के लिए समय से जुड़े सवाल कुंडली वाले भाग में देखें। अंक वाले भाग पर अलग से विचार करें। फिर वास्तविक समय सारणी और शुल्क देखें। दोनों विधियों में समानता किसी परिणाम का आश्वासन नहीं है।", "Course ke liye chart aur numbers ki baat alag likhein. Phir actual timetable aur fees dekhein. Dono methods agree karein tab bhi result ki guarantee nahi hai."],
    free: ["/numerology", ["Try the free numerology tools", "मुफ़्त अंक गणना करें", "Free numerology tools dekhein"]],
    related: ["wealth-report", "yearly-horoscope-report"]
  }
} as const satisfies Record<string, ReadingGuide>;

export function readingGuide(slug: string): ReadingGuide | undefined {
  return Object.hasOwn(guides, slug) ? guides[slug as keyof typeof guides] : undefined;
}
