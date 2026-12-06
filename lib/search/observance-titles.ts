// Locale festival labels from CC0 Wikidata records, matched to same-language article titles.
// Sources relate each name to the calendar entry. Other Wikimedia text is not reproduced.
// Raksha Bandhan: Q10266@2539616189
// Dussehra / Vijayadashami: Q10274@2568078759
// Ganga Dussehra: Q12422844@2487136294
// Mauni Amavasya: Q131418054@2575678915
// Chaitra Navratri: Q133728476@2333638679
// Holika Dahan: Q16191443@2526783972
// Dhanteras: Q26994@2575208367
// Hanuman Jayanti: Q2979868@2538567716
// Magha Purnima: Q30675075@2100514543
// Bhai Dooj: Q31023@2569921686
// Akshaya Tritiya: Q3351132@2525759214
// Pausha Putrada Ekadashi: Q3699236@2006406980
// Ratha Saptami: Q3699411@2486608114
// Krishna Janmashtami Puja: Q430574@2571502946
// Govardhan Puja: Q5588583@2568775161
// Nirjala Ekadashi: Q7039977@2510666280
// Tulsi Vivah: Q7852403@2568149004
// Ganesh Chaturthi Puja: Q929250@2554651520
export const observanceTitles: Readonly<Record<string, ReadonlyArray<readonly [string, string]>>> = {
  "ar": [["راكشا باندهان", "Raksha Bandhan"], ["مهرجان غانيش تشاتورثي", "Ganesh Chaturthi Puja"]],
  "as": [["অক্ষয় তৃতীয়া", "Akshaya Tritiya"], ["গণেশ চতুৰ্থী", "Ganesh Chaturthi Puja"], ["জন্মাষ্টমী", "Krishna Janmashtami Puja"], ["তুলসী বিবাহ", "Tulsi Vivah"], ["ধনতেৰাচ", "Dhanteras"], ["নীৰ্জল একাদশী", "Nirjala Ekadashi"], ["বিজয়া দশমী", "Dussehra / Vijayadashami"], ["মৌনী অমাৱস্যা", "Mauni Amavasya"], ["হনুমান জয়ন্তী", "Hanuman Jayanti"], ["হোলিকা দহন", "Holika Dahan"], ["ৰথ সপ্তমী", "Ratha Saptami"], ["ৰাখীবন্ধন", "Raksha Bandhan"]],
  "awa": [["गणेश चतुर्थी", "Ganesh Chaturthi Puja"], ["चैत्र नवरात्री", "Chaitra Navratri"], ["जन्माष्टमी", "Krishna Janmashtami Puja"], ["रक्षाबन्धन", "Raksha Bandhan"], ["हनुमान जयंती", "Hanuman Jayanti"], ["होलिका दहन", "Holika Dahan"]],
  "bg": [["Ракша Бандан", "Raksha Bandhan"]],
  "bn": [["অক্ষয় তৃতীয়া", "Akshaya Tritiya"], ["কৃষ্ণ জন্মাষ্টমী", "Krishna Janmashtami Puja"], ["গণেশ চতুর্থী", "Ganesh Chaturthi Puja"], ["গোবর্ধন পূজা", "Govardhan Puja"], ["তুলসী বিবাহ", "Tulsi Vivah"], ["নির্জলা একাদশী", "Nirjala Ekadashi"], ["পৌষ পুত্রদা একাদশী", "Pausha Putrada Ekadashi"], ["বিজয়া দশমী", "Dussehra / Vijayadashami"], ["ভাইফোঁটা", "Bhai Dooj"], ["মাঘী পূর্ণিমা", "Magha Purnima"], ["মৌনী অমাবস্যা", "Mauni Amavasya"], ["রাখীবন্ধন", "Raksha Bandhan"], ["হনুমান জয়ন্তী", "Hanuman Jayanti"], ["হোলিকা দহন", "Holika Dahan"]],
  "ckb": [["ڕاکشا باندھان", "Raksha Bandhan"]],
  "de": [["Dashahara", "Dussehra / Vijayadashami"], ["Janmashtami", "Krishna Janmashtami Puja"]],
  "en": [["Akshaya Tritiya", "Akshaya Tritiya"], ["Bhai Dooj", "Bhai Dooj"], ["Dhanteras", "Dhanteras"], ["Ganesh Chaturthi", "Ganesh Chaturthi Puja"], ["Ganga Dussehra", "Ganga Dussehra"], ["Govardhan Puja", "Govardhan Puja"], ["Hanuman Jayanti", "Hanuman Jayanti"], ["Krishna Janmashtami", "Krishna Janmashtami Puja"], ["Magha Purnima", "Magha Purnima"], ["Mauni Amavasya", "Mauni Amavasya"], ["Nirjala Ekadashi", "Nirjala Ekadashi"], ["Pausha Putrada Ekadashi", "Pausha Putrada Ekadashi"], ["Raksha Bandhan", "Raksha Bandhan"], ["Ratha Saptami", "Ratha Saptami"], ["Vijayadashami", "Dussehra / Vijayadashami"]],
  "fa": [["گانش چاتورتی", "Ganesh Chaturthi Puja"]],
  "fr": [["Dussehra", "Dussehra / Vijayadashami"], ["Janmashtami", "Krishna Janmashtami Puja"]],
  "gu": [["ગણેશ ચતુર્થી", "Ganesh Chaturthi Puja"], ["જન્માષ્ટમી", "Krishna Janmashtami Puja"], ["દશેરા", "Dussehra / Vijayadashami"], ["હનુમાન જયંતી", "Hanuman Jayanti"]],
  "hi": [["अक्षय तृतीया", "Akshaya Tritiya"], ["गंगा दशहरा", "Ganga Dussehra"], ["गणेश चतुर्थी", "Ganesh Chaturthi Puja"], ["गोवर्धन पूजा", "Govardhan Puja"], ["जन्माष्टमी", "Krishna Janmashtami Puja"], ["तुलसी विवाह", "Tulsi Vivah"], ["दशहरा", "Dussehra / Vijayadashami"], ["धनतेरस", "Dhanteras"], ["निर्जला एकादशी", "Nirjala Ekadashi"], ["मौनी अमावस्या", "Mauni Amavasya"], ["यम द्वितीया", "Bhai Dooj"], ["रक्षाबन्धन", "Raksha Bandhan"], ["रथ सप्तमी", "Ratha Saptami"], ["होलिका दहन", "Holika Dahan"]],
  "hu": [["Raksábandhana", "Raksha Bandhan"]],
  "ja": [["ガネーシュ・フェスティバル", "Ganesh Chaturthi Puja"]],
  "kn": [["ಕೃಷ್ಣ ಜನ್ಮಾಷ್ಟಮಿ", "Krishna Janmashtami Puja"], ["ಗಣೇಶ ಚತುರ್ಥಿ", "Ganesh Chaturthi Puja"], ["ಗೋವರ್ಧನ ಪೂಜೆ", "Govardhan Puja"], ["ತುಳಸಿ ವಿವಾಹ", "Tulsi Vivah"], ["ದಸರ", "Dussehra / Vijayadashami"], ["ರಕ್ಷಾ ಬಂಧನ", "Raksha Bandhan"], ["ರಥ ಸಪ್ತಮಿ", "Ratha Saptami"], ["ಹನುಮ ಜಯಂತಿ", "Hanuman Jayanti"]],
  "ko": [["락샤 반단", "Raksha Bandhan"]],
  "ks": [["دَشہار", "Dussehra / Vijayadashami"], ["زَرمِ ستَم", "Krishna Janmashtami Puja"], ["پَن پوٗزا", "Ganesh Chaturthi Puja"]],
  "lt": [["Krišna Džanmaštami", "Krishna Janmashtami Puja"]],
  "mag": [["गोवर्धन पूजा", "Govardhan Puja"], ["दशहरा", "Dussehra / Vijayadashami"], ["धनतेरस", "Dhanteras"]],
  "mai": [["कृष्ण जन्माष्टमी", "Krishna Janmashtami Puja"], ["गणेश चतुर्थी", "Ganesh Chaturthi Puja"], ["तुलसी विवाह", "Tulsi Vivah"], ["धनतेरस", "Dhanteras"], ["भरदुतिया", "Bhai Dooj"], ["रक्षा बन्धन", "Raksha Bandhan"], ["विजयादशमी", "Dussehra / Vijayadashami"], ["हनुमान जयन्ती", "Hanuman Jayanti"], ["होलीका दहन", "Holika Dahan"]],
  "ml": [["അക്ഷയതൃതീയ", "Akshaya Tritiya"], ["തുളസി വിവാഹ്", "Tulsi Vivah"], ["ഭായ് ദൂജ്", "Bhai Dooj"], ["വിജയദശമി", "Dussehra / Vijayadashami"], ["വിനായക ചതുർഥി", "Ganesh Chaturthi Puja"], ["ശ്രീകൃഷ്ണ ജന്മാഷ്ടമി", "Krishna Janmashtami Puja"], ["ഹനുമാൻ ജയന്തി", "Hanuman Jayanti"]],
  "mr": [["अक्षय्य तृतीया", "Akshaya Tritiya"], ["कृष्ण जन्माष्टमी", "Krishna Janmashtami Puja"], ["गंगा दशहरा", "Ganga Dussehra"], ["गणेश चतुर्थी", "Ganesh Chaturthi Puja"], ["गोवर्धन पूजा", "Govardhan Puja"], ["तुळशी विवाह", "Tulsi Vivah"], ["धनत्रयोदशी", "Dhanteras"], ["भाऊबीज", "Bhai Dooj"], ["रथसप्तमी", "Ratha Saptami"], ["विजयादशमी", "Dussehra / Vijayadashami"], ["हनुमान जयंती", "Hanuman Jayanti"], ["होलिका दहन", "Holika Dahan"]],
  "ms": [["Krishna Jayanti", "Krishna Janmashtami Puja"], ["Vijayadasami", "Dussehra / Vijayadashami"], ["Vinayaka Chaturthi", "Ganesh Chaturthi Puja"]],
  "ne": [["अक्षय तृतीया", "Akshaya Tritiya"], ["गणेश चतुर्थी", "Ganesh Chaturthi Puja"], ["गोवर्धन पूजा", "Govardhan Puja"], ["धनतेरस", "Dhanteras"], ["निर्जला एकादशी", "Nirjala Ekadashi"], ["श्रावण शुक्ल पूर्णिमा", "Raksha Bandhan"], ["हनुमान जयन्ती", "Hanuman Jayanti"], ["होलीका दहन", "Holika Dahan"]],
  "nl": [["Dashera", "Dussehra / Vijayadashami"], ["Janmashtami", "Krishna Janmashtami Puja"]],
  "nn": [["Krisjna-djanmasjtami", "Krishna Janmashtami Puja"], ["Raksja bandhan", "Raksha Bandhan"], ["Vidjayadasjami", "Dussehra / Vijayadashami"]],
  "or": [["ଅକ୍ଷୟ ତୃତୀୟା", "Akshaya Tritiya"], ["କୃଷ୍ଣ ଜନ୍ମାଷ୍ଟମୀ", "Krishna Janmashtami Puja"], ["ଗଙ୍ଗା ଦଶହରା", "Ganga Dussehra"], ["ଗଣେଶ ପୂଜା", "Ganesh Chaturthi Puja"], ["ତୁଳସୀ ବିବାହ", "Tulsi Vivah"], ["ଦଶହରା", "Dussehra / Vijayadashami"], ["ନିର୍ଜଳା ଏକାଦଶୀ", "Nirjala Ekadashi"], ["ରଥ ସପ୍ତମୀ", "Ratha Saptami"], ["ରାକ୍ଷୀ ପୂର୍ଣ୍ଣିମା", "Raksha Bandhan"], ["ହନୁମାନ ଜୟନ୍ତୀ", "Hanuman Jayanti"]],
  "pa": [["ਗਣੇਸ਼ ਚਤੁਰਥੀ", "Ganesh Chaturthi Puja"], ["ਗੋਵਰਧਨ ਪੂਜਾ", "Govardhan Puja"], ["ਤੁਲਸੀ ਵਿਆਹ", "Tulsi Vivah"], ["ਧਨਤੇਰਸ", "Dhanteras"], ["ਨਿਰਜਲਾ ਇਕਾਦਸ਼ੀ", "Nirjala Ekadashi"], ["ਭਾਈ ਦੂਜ", "Bhai Dooj"], ["ਮਾਘੀ ਪੂਰਨਿਮਾ", "Magha Purnima"], ["ਰਥ ਸਪਤਮੀ", "Ratha Saptami"], ["ਹੋਲਿਕਾ ਦਹਨ", "Holika Dahan"]],
  "pl": [["Dasara", "Dussehra / Vijayadashami"], ["Ganeśćaturthi", "Ganesh Chaturthi Puja"], ["Krysznadźanmasztami", "Krishna Janmashtami Puja"], ["Raksza bandhan", "Raksha Bandhan"], ["Tulsi wiwah", "Tulsi Vivah"]],
  "ru": [["Ганеша-чатуртхи", "Ganesh Chaturthi Puja"], ["Кришна-джанмаштами", "Krishna Janmashtami Puja"], ["Хануман-джаянти", "Hanuman Jayanti"]],
  "sa": [["कृष्णजन्माष्टमी", "Krishna Janmashtami Puja"], ["गणेशचतुर्थी", "Ganesh Chaturthi Puja"], ["तुलसीपूजा", "Tulsi Vivah"], ["रक्षाबन्धनम्", "Raksha Bandhan"], ["रथसप्तमी", "Ratha Saptami"], ["होलिकादहनम्", "Holika Dahan"]],
  "sat": [["ᱚᱠᱷᱭᱚᱭ ᱛᱨᱩᱛᱤᱭᱟ", "Akshaya Tritiya"], ["ᱡᱚᱱᱢᱟᱥᱴᱚᱢᱤ", "Krishna Janmashtami Puja"], ["ᱫᱚᱥᱚᱦᱚᱨᱟ", "Dussehra / Vijayadashami"]],
  "sd": [["دسهڙو", "Dussehra / Vijayadashami"], ["راکي ٻڌڻ", "Raksha Bandhan"], ["گڻيش چترٿي", "Ganesh Chaturthi Puja"]],
  "si": [["රක්ෂා බන්ධන", "Raksha Bandhan"]],
  "sv": [["Janmastami", "Krishna Janmashtami Puja"]],
  "ta": [["அட்சய திருதியை", "Akshaya Tritiya"], ["அனுமன் ஜெயந்தி", "Hanuman Jayanti"], ["கிருஷ்ண ஜெயந்தி", "Krishna Janmashtami Puja"], ["கோவர்தனன் பூஜை", "Govardhan Puja"], ["தன திரயோதசி", "Dhanteras"], ["துளசி விவாகம்", "Tulsi Vivah"], ["பௌ-பீஜ்", "Bhai Dooj"], ["ரத சப்தமி", "Ratha Saptami"], ["விஜயதசமி", "Dussehra / Vijayadashami"], ["விநாயக சதுர்த்தி", "Ganesh Chaturthi Puja"], ["ஹோலிகா தகனம்", "Holika Dahan"]],
  "te": [["కృష్ణాష్టమి", "Krishna Janmashtami Puja"], ["గోవర్ధన పూజ", "Govardhan Puja"], ["తులసీ వివాహం", "Tulsi Vivah"], ["దసరా", "Dussehra / Vijayadashami"], ["ధన త్రయోదశి", "Dhanteras"], ["నిర్జల ఏకాదశి", "Nirjala Ekadashi"], ["భాయ్ దూజ్", "Bhai Dooj"], ["రథసప్తమి", "Ratha Saptami"], ["రాఖీ పౌర్ణమి", "Raksha Bandhan"], ["వినాయక చవితి", "Ganesh Chaturthi Puja"], ["హనుమజ్జయంతి", "Hanuman Jayanti"], ["హోళికా దహనం", "Holika Dahan"]],
  "th": [["ธันเตรัส", "Dhanteras"], ["รักษาพันธัน", "Raksha Bandhan"], ["วิชัยทัศมี", "Dussehra / Vijayadashami"]],
  "uk": [["Акшая Трітія", "Akshaya Tritiya"], ["Дасара", "Dussehra / Vijayadashami"], ["Джанмаштамі", "Krishna Janmashtami Puja"], ["Спалення Холіки", "Holika Dahan"]],
  "ur": [["بھائی دوج", "Bhai Dooj"], ["دھنتیرس", "Dhanteras"], ["رکشا بندھن", "Raksha Bandhan"], ["نرجلا ایکادشی", "Nirjala Ekadashi"], ["گنیش چترتھی", "Ganesh Chaturthi Puja"], ["ہنومان جینتی", "Hanuman Jayanti"]],
  "uz": [["Rakshabandhan", "Raksha Bandhan"]],
};
