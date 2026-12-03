import type { WorkbookChapter } from "@/lib/digital-packages/workbooks";
import { studyChapters } from "@/lib/digital-packages/workbooks";
import { courseModules } from "@/lib/learning/paid-course-contract";

export type StudyLocale = "en" | "hi" | "hinglish";
type Lesson = WorkbookChapter & {
  objective: string;
  caseStudy: string;
  questions: {prompt: string; choices: string[]; explanation: string}[];
};
type Copy = [hi: string, hinglish: string];
type BilingualLesson = {
  title: Copy; body: Copy[]; exercise: Copy; answer: Copy;
  objective: Copy; caseStudy: Copy;
  questions: {prompt: Copy; choices: [Copy,Copy,Copy]; explanation: Copy}[];
};

const lessons: Record<string,BilingualLesson> = {
 "civil-time": {
  title:["1. जन्म का समय और स्थान","1. Janm ka samay aur jagah"],
  body:[
   ["कुंडली किसी समय और स्थान पर खगोलीय पिंडों की स्थिति दिखाती है। उस स्थिति का पारंपरिक अर्थ अलग से लिखा जाता है।","Kundli ek khaas pal aur jagah par grahon ki sthiti dikhaati hai. Uska paramparik arth alag likhein."],
   ["स्थानीय तारीख, समय, अक्षांश, देशांतर और जन्म के समय लागू UTC अंतर लिखें। UTC+05:30 पर 08:15 का अर्थ उसी दिन 02:45 UTC है।","Local date, time, latitude, longitude aur janm ke waqt ka UTC offset likhein. UTC+05:30 par 08:15 usi din 02:45 UTC hai."],
   ["समय सटीक है, अनुमानित है या अज्ञात है, यह दर्ज करें। अनुमानित समय से लग्न के अंश को सटीक बताने से बचें।","Samay exact hai, andaaze se hai ya pata nahi, yeh darj karein. Anishchit samay se lagna ki exact degree bataane se bachein."]
  ],
  exercise:["2 जनवरी को स्थानीय समय 01:10 और UTC अंतर +05:30 है। UTC तारीख और समय निकालें।","2 January ko 01:10 local time aur UTC offset +05:30 hai. UTC date aur time nikaalein."],
  answer:["1 जनवरी को 19:40 UTC। साढ़े पाँच घंटे घटाने पर समय पिछले दिन में पहुँचता है।","1 January, 19:40 UTC. Saadhe paanch ghante ghataane par pichhli tareekh aati hai."],
  objective:["स्थानीय समय को UTC में बदलें और अनिश्चितता दर्ज करें।","Local time ko UTC mein badlein aur uncertainty darj karein."],
  caseStudy:["3 जून को UTC+05:30 पर 00:40 का रिकॉर्ड 2 जून के 19:10 UTC के बराबर है। यदि परिवार को केवल घंटा याद है तो मिनटों को अनुमानित लिखें।","3 June ko UTC+05:30 par 00:40 ka record 2 June ke 19:10 UTC ke barabar hai. Parivaar ko sirf ghanta yaad ho to minutes ko andaaza likhein."],
  questions:[
   {prompt:["12 मार्च को UTC+05:30 पर 02:00 बजे हैं। UTC में क्या समय है?","12 March ko UTC+05:30 par 02:00 hain. UTC time kya hai?"],choices:[["12 मार्च, 07:30","12 March, 07:30"],["11 मार्च, 20:30","11 March, 20:30"],["12 मार्च, 20:30","12 March, 20:30"]],explanation:["धनात्मक अंतर घटाएँ। आधी रात पार करने पर तारीख एक दिन पीछे जाती है।","Positive offset ghataayein. Midnight paar karne par tareekh ek din peechhe jaati hai."]},
   {prompt:["घड़ी पीछे करने के कारण जन्म वाला घंटा दो बार आया। अब क्या करें?","Clock peechhe karne se local hour do baar aaya. Ab kya karein?"],choices:[["लागू UTC अंतर की पुष्टि करें या अस्पष्टता लिखें","Asli UTC offset confirm karein ya ambiguity likhein"],["हमेशा पहला घंटा चुनें","Hamesha pehla hour chunein"],["आज का UTC अंतर लगाएँ","Aaj ka offset lagaayein"]],explanation:["एक स्थानीय समय दो अलग क्षणों का संकेत दे सकता है। UTC अंतर से उनकी पहचान होती है।","Ek local time do alag pal dikha sakta hai. Verified UTC offset se pehchaan hoti hai."]}
  ]
 },
 "zodiac-houses": {
  title:["2. राशि, अंश और भाव","2. Rashi, degree aur bhaav"],
  body:[
   ["360 अंश के चक्र में बारह बराबर राशियाँ हैं। हर राशि 30 अंश की है। मेष 0, वृषभ 30 और मिथुन 60 अंश पर शुरू होती है।","360 degree ke chakra mein baarah barabar rashiyan hain. Har rashi 30 degree ki hai. Mesh 0, Vrishabh 30 aur Mithun 60 degree par shuru hoti hai."],
   ["94 अंश कर्क राशि में आता है। कर्क 90 अंश से शुरू होती है, इसलिए स्थिति कर्क में 4 अंश की है।","94 degree Kark mein aata hai. Kark 90 degree se shuru hoti hai, isliye position Kark mein 4 degree hai."],
   ["पूर्ण-राशि भाव पद्धति में लग्न की राशि पहला भाव है। आगे हर राशि को एक भाव गिनें। दूसरी पद्धतियों में सीमाएँ अलग हो सकती हैं।","Whole-sign method mein lagna ki rashi pehla bhaav hai. Aage har rashi ko ek bhaav ginein. Doosre systems ki boundaries alag ho sakti hain."]
  ],
  exercise:["सिंह लग्न में गुरु वृश्चिक में है। गुरु किस पूर्ण-राशि भाव में है? 211 अंश पर राशि और अंश भी निकालें।","Singh lagna mein Guru Vrishchik mein hai. Guru ka whole-sign bhaav bataayein. 211 degree ki rashi aur uske andar ki degree nikaalein."],
  answer:["वृश्चिक चौथा भाव है। यह 210 अंश पर शुरू होती है, इसलिए 211 अंश वृश्चिक का 1 अंश है।","Vrishchik chautha bhaav hai. Yeh 210 degree se shuru hoti hai, isliye 211 degree Vrishchik mein 1 degree hai."],
  objective:["देशांतर से राशि और अंश पहचानें और लग्न से भाव गिनें।","Longitude se rashi aur degree pehchaanein aur lagna se bhaav ginein."],
  caseStudy:["275 अंश पर स्थिति मकर के 5 अंश में है। तुला लग्न से तुला, वृश्चिक, धनु, मकर गिनें। मकर चौथा भाव है।","275 degree par grah Makar mein 5 degree par hai. Tula lagna se Tula, Vrishchik, Dhanu, Makar ginein. Makar chautha bhaav hai."],
  questions:[
   {prompt:["152 अंश पर कौन-सी राशि और अंश है?","152 degree par kaunsi rashi aur degree hai?"],choices:[["सिंह, 2 अंश","Singh, 2 degree"],["कन्या, 2 अंश","Kanya, 2 degree"],["तुला, 2 अंश","Tula, 2 degree"]],explanation:["कन्या 150 अंश पर शुरू होती है। 152 में से 150 घटाने पर 2 अंश बचते हैं।","Kanya 150 degree par shuru hoti hai. 152 mein se 150 ghataane par 2 degree milti hain."]},
   {prompt:["वृषभ लग्न से कुंभ कौन-सा पूर्ण-राशि भाव है?","Vrishabh lagna se Kumbh kaunsa whole-sign bhaav hai?"],choices:[["नौवाँ","Nauvaan"],["ग्यारहवाँ","Gyaarahvaan"],["दसवाँ","Dasvaan"]],explanation:["वृषभ को एक मानकर गिनने पर कुंभ दसवें स्थान पर है।","Vrishabh ko ek maan kar ginne se Kumbh dasvein sthaan par hai."]}
  ]
 },
 "reference-signs": {
  title:["3. सूर्य, चंद्र और लग्न","3. Surya, Chandra aur lagna"],
  body:[
   ["सूर्य और चंद्रमा के अपने खगोलीय देशांतर हैं। स्थानीय पूर्वी क्षितिज पर उदित होता क्रांतिवृत्त का बिंदु लग्न कहलाता है। यह समय और स्थान के साथ बदलता है।","Surya aur Chandra ke alag longitude hote hain. Local poorvi horizon par ecliptic ka ubharta bindu lagna hai. Yeh time aur jagah ke saath badalta hai."],
   ["मार्गदर्शिका चंद्र राशि, सूर्य राशि या लग्न पर आधारित हो सकती है। पढ़ने से पहले उसका आधार पहचानें।","Guide Chandra rashi, Surya rashi ya lagna par aadharit ho sakti hai. Padhne se pehle uska reference dekhein."],
   ["गणना से निकली स्थिति और उससे जुड़ा पारंपरिक अर्थ अलग लिखें। व्यक्ति का संवाद उसके वास्तविक व्यवहार से समझ आता है।","Calculation se nikli position aur paramparik arth alag likhein. Baatcheet ka andaaz asli vyavahaar se samajh aata hai."]
  ],
  exercise:["चंद्र राशि की मार्गदर्शिका है और आपको केवल सूर्य राशि पता है। उसका उपयोग कैसे करें?","Chandra rashi ki guide hai aur aapko sirf Surya rashi pata hai. Iska istemaal kaise karein?"],
  answer:["सही जन्म विवरण से चंद्र राशि निकालें या पाठ को एक सामान्य उदाहरण की तरह पढ़ें।","Sahi janm vivaran se Chandra rashi nikaalein ya guide ko ek saamaanya udaharan ki tarah padhein."],
  objective:["सूर्य राशि, चंद्र राशि और लग्न में अंतर पहचानें।","Surya rashi, Chandra rashi aur lagna ka antar pehchaanein."],
  caseStudy:["सूर्य मेष, चंद्रमा कर्क और लग्न कन्या में है। चंद्र राशि की मार्गदर्शिका के लिए कर्क चुनें। लग्न से भाव गिनने के लिए कन्या से शुरू करें।","Surya Mesh, Chandra Kark aur lagna Kanya hai. Chandra-aadharit guide mein Kark chunein. Lagna se bhaav ginte waqt Kanya se shuru karein."],
  questions:[
   {prompt:["चंद्र राशि की मार्गदर्शिका का आधार क्या है?","Chandra-rashi guide ka reference kya hai?"],choices:[["जन्म के समय चंद्रमा की राशि","Janm ke pal par Chandra ki calculated rashi"],["जन्म के महीने की सूर्य राशि","Janm ke mahine ki Surya rashi"],["दोपहर में उदित राशि","Dopahar mein ubharti rashi"]],explanation:["आधार जन्म के निर्दिष्ट क्षण पर चंद्रमा की राशि है।","Iska aadhar janm ke nirdisht pal par Chandra ki rashi hai."]},
   {prompt:["सटीक लग्न के लिए कौन-सा विवरण ज़रूरी है?","Sahi lagna ke liye kya khaas zaroori hai?"],choices:[["केवल नाम","Sirf naam"],["केवल जन्म का महीना","Sirf janm ka mahina"],["जन्म का वास्तविक समय और स्थान","Janm ka asal samay aur jagah"]],explanation:["उदय बिंदु स्थानीय क्षितिज और समय पर निर्भर करता है।","Rising point local horizon aur samay par nirbhar hai."]}
  ]
 },
 "nakshatra-pada": {
  title:["4. नक्षत्र और चरण","4. Nakshatra aur pada"],
  body:[
   ["समान-विभाजन पद्धति में 360 अंश के निरयन चक्र में 27 नक्षत्र हैं। एक नक्षत्र 13 अंश 20 कला का है। उसके चार चरणों में से हर चरण 3 अंश 20 कला का है।","Barabar hisson waali paddhati mein 360 degree ke sidereal chakra mein 27 nakshatra hain. Ek nakshatra 13 degree 20 arcminute ka hai. Uske chaar padas mein se har pada 3 degree 20 arcminute ka hai."],
   ["देशांतर को 0 से 360 अंश के बीच लाएँ। 360/27 से भाग देने पर पूर्ण भाग शून्य से गिना नक्षत्र क्रमांक देता है। शेष दूरी से चरण निकालें। सीमा के पास अयनांश और गोलाई जाँचें।","Longitude ko 0 se 360 degree ke daayre mein laayein. 360/27 se divide karne par poora hissa zero se gina nakshatra index deta hai. Bachi doori se pada nikaalein. Boundary ke paas ayanamsa aur rounding dekhein."],
   ["माध्य और वास्तविक चंद्र पात अलग गणना पद्धतियाँ हैं। दो कुंडलियाँ मिलाते समय उनकी पद्धति दर्ज करें।","Mean aur true lunar node ki conventions alag hain. Do charts milaane se pehle unki convention likhein."]
  ],
  exercise:["16 अंश पर एक से गिना नक्षत्र क्रमांक और चरण निकालें।","16 degree par ek se gina nakshatra number aur pada nikaalein."],
  answer:["दूसरा नक्षत्र भरणी, पहला चरण। 13 अंश 20 कला घटाने पर 2 अंश 40 कला बचती हैं।","Doosra nakshatra Bharani, pehla pada. 13 degree 20 arcminute ghataane par 2 degree 40 arcminute bachte hain."],
  objective:["नक्षत्र और चरण के अंतराल निकालें और सीमा के पास अनिश्चितता पहचानें।","Nakshatra aur pada ke interval nikaalein aur boundary ke paas uncertainty pehchaanein."],
  caseStudy:["तीसरा नक्षत्र 26 अंश 40 कला पर शुरू होता है। 29 अंश पर उसके भीतर 2 अंश 20 कला पूरी हुई हैं। यह पहले चरण के भीतर है।","Teesra nakshatra 26 degree 40 arcminute par shuru hota hai. 29 degree par uske andar 2 degree 20 arcminute hue hain. Yeh pehle pada mein hai."],
  questions:[
   {prompt:["एक समान नक्षत्र कितना बड़ा है?","Ek barabar nakshatra ka phailaav kitna hai?"],choices:[["12 अंश","12 degree"],["13 अंश 20 कला","13 degree 20 arcminute"],["15 अंश","15 degree"]],explanation:["360 अंश को 27 से भाग देने पर 13 अंश 20 कला मिलती हैं।","360 ko 27 se divide karne par 13 degree 20 arcminute milte hain."]},
   {prompt:["सीमा के पास दो गणनाएँ अलग चरण दिखाती हैं। क्या करें?","Boundary ke paas do calculations alag pada dikhaati hain. Kya karein?"],choices:[["अंतर दर्ज करें और पद्धति व विवरण मिलाएँ","Fark likhein aur method aur inputs milaayein"],["अधिक शुभ परिणाम चुनें","Zyada shubh nateeja chunein"],["दोनों को अगली राशि में गोल करें","Dono ko agli rashi mein round karein"]],explanation:["सटीक चरण लिखने से पहले अयनांश, संदर्भ समय और गोलाई जाँचें।","Sahi pada likhne se pehle ayanamsa, reference time aur rounding jaanchein."]}
  ]
 },
 panchang: {
  title:["5. पंचांग और समय की सीमाएँ","5. Panchang aur samay ki seema"],
  body:[
   ["चंद्र देशांतर से सूर्य का देशांतर घटाएँ और अंतर को 0 से 360 अंश के बीच लाएँ। 12 अंश का हर अंतराल एक तिथि है। कुल 30 तिथियाँ बनती हैं।","Chandra longitude se Surya longitude ghataakar antar ko 0 se 360 degree ke daayre mein laayein. Har 12 degree par ek tithi hai. Kul 30 tithiyan hain."],
   ["स्थानीय दिन के बीच तिथि बदल सकती है। अलग नगरों में सूर्योदय अलग समय पर होता है। पर्व का दिन और निजी समारोह का मुहूर्त अलग प्रश्न हैं।","Local din ke beech tithi badal sakti hai. Do shehron mein sunrise alag waqt par hota hai. Parv ka din aur vyaktigat ceremony ka muhurat alag sawaal hain."],
   ["पंचांग मिलाते समय स्थान, समय क्षेत्र, गणना पद्धति और संदर्भ क्षण दर्ज करें। मतभेद हो तो स्थानीय परंपरा की पुष्टि करें।","Panchang milaate waqt jagah, timezone, calculation convention aur reference time likhein. Fark ho to sthaniya parampara ki pushti karein."]
  ],
  exercise:["चंद्र-सूर्य देशांतर का सामान्यीकृत अंतर 38 अंश है। एक से गिनने पर तिथि क्रमांक क्या है?","Chandra-Surya ka normalized antar 38 degree hai. Ek se ginne par tithi number kya hai?"],
  answer:["4। 38 में 12 के तीन पूरे अंतराल बीत चुके हैं। यह उस क्षण का क्रमांक है।","4. 38 mein 12 ke teen poore interval beet chuke hain. Yeh us pal ka tithi number hai."],
  objective:["देशांतर के अंतर से तिथि निकालें और स्थानीय पर्व के दिन से उसका संबंध समझें।","Longitude ke antar se tithi nikaalein aur sthaniya parv ke din se uska sambandh samjhein."],
  caseStudy:["100 अंश में 12 के आठ पूरे अंतराल हैं। उस क्षण नौवीं तिथि चल रही है। स्थानीय पर्व का दिन जानने के लिए सूर्योदय और पालन के नियम भी चाहिए।","100 degree mein 12 ke aath poore interval hain. Us pal nauvi tithi chal rahi hai. Parv ka din nikaalne ke liye local sunrise aur niyam bhi dekhein."],
  questions:[
   {prompt:["73 अंश के अंतर पर तिथि क्रमांक क्या है?","73 degree ke normalized antar par tithi number kya hai?"],choices:[["6","6"],["7","7"],["8","8"]],explanation:["73 में 12 के छह पूरे अंतराल हैं। वर्तमान क्रमांक 6 + 1 = 7 है।","73 mein 12 ke chhah poore interval hain. Maujooda number 6 + 1 = 7 hai."]},
   {prompt:["क्या दिल्ली के कैलेंडर से सिडनी के समारोह का वही समय तय कर सकते हैं?","Kya Delhi ke calendar se Sydney ki ceremony ka wahi samay tay kar sakte hain?"],choices:[["हाँ, सूर्योदय का असर नहीं होता","Haan, sunrise ka asar nahi hota"],["हाँ, यदि तारीख एक है","Haan, agar date ek hai"],["स्थानीय समय और परंपरा की पुष्टि करनी होगी","Local time aur parampara confirm karni hogi"]],explanation:["स्थान, स्थानीय समय, सूर्योदय और पालन के नियम अलग हो सकते हैं।","Jagah, local time, sunrise aur parv manaane ke niyam alag ho sakte hain."]}
  ]
 },
 "transit-dasha": {
  title:["6. गोचर और दशा","6. Gochar aur Dasha"],
  body:[
   ["गोचर किसी बाद के क्षण पर ग्रह की गणना की गई स्थिति है। महीने की पहली तारीख के नमूने से राशि बदलने का सटीक मिनट नहीं मिलता।","Gochar kisi baad ke pal mein grah ki calculated position hai. Mahine ki pehli tareekh ka sample rashi badalne ka exact minute nahi bataata."],
   ["विंशोत्तरी दशा जन्म के समय चंद्रमा के नक्षत्र और उसमें बची दूरी से जुड़ी पारंपरिक काल-पद्धति है। वर्ष की लंबाई और सीमाओं की गणना से तारीखों में अंतर आ सकता है।","Vimshottari Dasha janm ke waqt Chandra ke nakshatra aur usmein bachi doori se judi paramparik samay paddhati hai. Saal ki lambai aur boundary calculation se tareekhein badal sakti hain."],
   ["व्याख्या को विचार के अवसर की तरह लें। नौकरी बदलने से पहले भूमिका, बचत, कौशल और वास्तविक विकल्प जाँचें।","Vyakhya ko sochne ka avsar samjhein. Career ka faisla lete waqt role, bachat, skills aur asal vikalp dekhein."]
  ],
  exercise:["सारणी हर महीने की पहली तारीख को शनि की राशि देती है। राशि बदलने के ठीक समय के लिए और क्या चाहिए?","Table har mahine ki pehli tareekh ko Shani ki rashi deti hai. Rashi badalne ke exact waqt ke liye aur kya chahiye?"],
  answer:["तय गणना पद्धति से दो नमूनों के बीच छोटे समय अंतराल पर सीमा पार करने का क्षण खोजना होगा।","Tay method se do samples ke beech chhote time interval par boundary cross karne ka pal dhoondhna hoga."],
  objective:["किसी क्षण की स्थिति, राशि-प्रवेश और पारंपरिक दशा में अंतर पहचानें।","Ek pal ki position, sign crossing aur paramparik Dasha mein antar samjhein."],
  caseStudy:["1 अप्रैल और 1 मई को ग्रह अलग राशियों में है। बीच में उसने सीमा कब और कितनी बार पार की, यह जाँचने के लिए छोटे अंतराल पर गणना करें। आभासी वक्री गति संभव है।","1 April aur 1 May ko grah alag rashiyon mein hai. Beech mein crossing kab aur kitni baar hui, iske liye chhote interval par calculation karein. Apparent retrograde motion bhi sambhav hai."],
  questions:[
   {prompt:["मासिक सारणी में राशि की प्रविष्टि क्या बताती है?","Monthly table ki sign entry kya bataati hai?"],choices:[["निर्दिष्ट क्षण पर गणना की गई राशि","Sample ke pal ki calculated rashi"],["बीच में प्रवेश का सटीक मिनट","Beech ki crossing ka exact minute"],["भविष्य की निश्चित घटना","Jeevan ki tay ghatna"]],explanation:["सारणी नमूने के समय की स्थिति बताती है।","Table sample ke pal ki sthiti bataati hai."]},
   {prompt:["दशा बदलने की तारीखें दो गणनाओं में अलग क्यों हो सकती हैं?","Dasha badalne ki dates do calculations mein alag kyun ho sakti hain?"],choices:[["नाम की वर्तनी हमेशा तारीख बदलती है","Naam ki spelling hamesha date badalti hai"],["जन्म का चंद्र देशांतर, वर्ष की लंबाई और गोलाई अलग हो सकती है","Janm ka Chandra longitude, saal ki lambai aur rounding alag ho sakte hain"],["सभी पद्धतियों की मान्यताएँ एक हैं","Sabhi methods ki assumptions ek hain"]],explanation:["तुलना से पहले गणना की विधि, विवरण और मान्यताएँ दर्ज करें।","Tulna se pehle method, inputs aur conventions darj karein."]}
  ]
 },
 "responsible-reading": {
  title:["7. ज़िम्मेदारी से कुंडली पढ़ें","7. Zimmedari se kundli padhein"],
  body:[
   ["जन्म विवरण, गणना की गई स्थिति और उसका पारंपरिक अर्थ अलग लिखें। समय या स्थान अधूरा हो तो उसे चिह्नित करें। अंश और भाव पढ़ने से पहले गणना की सीमाएँ देखें।","Janm vivaran, calculated position aur paramparik arth alag likhein. Adhoore samay ya jagah ko mark karein. Degree aur bhaav padhne se pehle calculation ki seema dekhein."],
   ["रिश्ते में दोनों लोगों की सहमति और खुला संवाद ज़रूरी है। स्वास्थ्य, धन और कानूनी मामलों में उपयुक्त योग्य पेशेवर से सलाह लें।","Rishte mein dono ki sahmati aur khuli baatcheet zaroori hai. Sehat, paise aur kanooni maamlon mein sambandhit qualified professional se salah lein."],
   ["एक व्यावहारिक कदम और एक अनिश्चितता दर्ज करें। किसी का जन्म विवरण साझा करने से पहले अनुमति लें और उसकी निजता सुरक्षित रखें।","Ek practical kadam aur ek uncertainty likhein. Kisi ka janm vivaran share karne se pehle permission lein aur uski privacy banaaye rakhein."]
  ],
  exercise:["एक काल्पनिक पाठ के लिए एक गणना, एक पारंपरिक विषय और एक जाँचने योग्य कदम लिखें।","Kisi kalpanik reading ke liye ek calculation, ek paramparik vishay aur ek jaanchne laayak kadam likhein."],
  answer:["चंद्रमा का देशांतर 94 अंश है। परिवार से जुड़ा चिंतन एक पारंपरिक विषय है। कार्यक्रम की तारीख तय करने से पहले परिवार से उपलब्धता पूछना जाँचने योग्य कदम है।","Chandra longitude 94 degree hai. Parivaar se juda chintan ek paramparik vishay hai. Event ki date tay karne se pehle parivaar se availability poochhna practical kadam hai."],
  objective:["गणना, सांस्कृतिक अर्थ और प्रमाण पर आधारित फैसले अलग पहचानें।","Calculation, sanskritik arth aur pramaan par aadharit faisle alag pehchaanein."],
  caseStudy:["एक पाठ में ग्रह का देशांतर, शिक्षा से जुड़ा पारंपरिक विषय और पाठ्यक्रम में प्रवेश की योग्यता जाँचने का सुझाव है। पहला गणना है, दूसरा परंपरा है और तीसरा स्वयं जाँचा जा सकता है।","Ek reading mein grah ka longitude, padhai par paramparik chintan aur ek course ki eligibility jaanchne ka sujhaav hai. Pehla calculation hai, doosra parampara, teesra khud verify kar sakte hain."],
  questions:[
   {prompt:["कम मिलान अंक आने पर सहमति का फैसला कौन करता है?","Matching score kam aaye to consent ka faisla kis ka hai?"],choices:[["सहमति की ज़रूरत नहीं रहती","Consent ki zaroorat khatam ho jaati hai"],["अंक दोनों की इच्छा बदल देते हैं","Score dono ki marzi badal deta hai"],["सहमति और रिश्ते का निर्णय दोनों लोगों का है","Consent aur rishte ka faisla dono logon ka hai"]],explanation:["पारंपरिक अंक रिश्ते की गुणवत्ता या व्यक्ति की इच्छा तय नहीं करते।","Paramparik score rishte ki quality ya kisi ki marzi tay nahi karte."]},
   {prompt:["व्याख्या से स्वास्थ्य की चिंता हुई। उचित कदम क्या है?","Reading se sehat ki chinta hui. Sahi kadam kya hai?"],choices:[["योग्य चिकित्सक से वास्तविक चिंता पर सलाह लें","Asli chinta ke liye qualified doctor se salah lein"],["निश्चित इलाज का दावा खरीदें","Guaranteed ilaaj khareedein"],["व्याख्या को निदान मानें","Reading ko diagnosis maanein"]],explanation:["स्वास्थ्य की जाँच और निदान योग्य चिकित्सक कर सकते हैं।","Sehat ki jaanch aur diagnosis qualified clinician kar sakta hai."]}
  ]
 }
};

export function studyLocale(value: string | null | undefined): StudyLocale {
 if (value == null || value === "en") return "en";
 if (value === "hi" || value === "hinglish") return value;
 throw Error("PACKAGE_DOCUMENT_EDITION_MISMATCH");
}

export function localizedStudyLesson(locale: StudyLocale, id: string): Lesson | undefined {
 if(locale === "en") return undefined;
 const source=lessons[id];
 if(!source) throw Error("STUDY_CHAPTER_MISSING");
 const pick=(value:Copy)=>value[locale === "hi" ? 0 : 1];
 return {
  title:pick(source.title), body:source.body.map(pick), exercise:pick(source.exercise), answer:pick(source.answer),
  objective:pick(source.objective), caseStudy:pick(source.caseStudy),
  questions:source.questions.map(q=>({prompt:pick(q.prompt),choices:q.choices.map(pick),explanation:pick(q.explanation)}))
 };
}

export function studyWorkbookChapters(locale: StudyLocale): WorkbookChapter[] {
 return locale === "en" ? studyChapters : courseModules.map(m=>localizedStudyLesson(locale,m.id)!);
}
