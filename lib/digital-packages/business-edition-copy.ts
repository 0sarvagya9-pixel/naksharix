import type { RegionalBusinessLocale } from "./business-editions";
import type { documentCopy } from "./package-document-copy";

type BusinessText = Pick<ReturnType<typeof documentCopy>,
  "library" | "footer" | "business" | "convention" | "mappings" | "summary" | "pythagorean" | "chaldean" |
  "legend" | "same" | "different" | "checklist" | "test" | "registry">;

type BusinessEdition = BusinessText & {
  meanings: readonly [string, string, string, string, string, string, string, string, string]
};

// Full nonproduction document editions. Roman candidate spellings and mapping letters are input data.
export const businessEditionCopy = {
  bn: {
    library: "NAKSHARIX  /  ডিজিটাল গ্রন্থাগার", footer: "www.naksharix.com | আত্মপর্যালোচনার পাঠ",
    business: "ব্যবসার নামের সংখ্যাতত্ত্ব", convention: "ফাঁক, বিরামচিহ্ন এবং বড় বা ছোট হাতের অক্ষরে যোগফল বদলায় না। প্রতিটি যোগফলের অঙ্কগুলি যোগ করে এক অঙ্কে নামানো হয়। এখানেও ১১, ২২ ও ৩৩-এর জন্য একই নিয়ম প্রযোজ্য।",
    mappings: "পিথাগোরীয় পদ্ধতিতে A থেকে Z পর্যন্ত অক্ষরগুলির মান ১ থেকে ৯ পর্যন্ত ঘুরে ঘুরে আসে। নিচে ক্যালডীয় পদ্ধতির অক্ষরগুচ্ছ দেওয়া হয়েছে। দুই পদ্ধতির ব্যাখ্যাই প্রতীকী।",
    summary: "প্রস্তাবিত নামগুলির তুলনা", pythagorean: "পিথাগোরীয়", chaldean: "ক্যালডীয়",
    legend: "প্রতি জোড়ায় প্রথমে অক্ষরগুলির মানের যোগফল এবং তার পরে এক অঙ্কে নামানো মানটি দেখানো হয়েছে।",
    same: "এই বানানের জন্য দুই পদ্ধতিতেই একই প্রতীকী ভাব পাওয়া যায়।",
    different: "এই বানানের জন্য দুই পদ্ধতিতে আলাদা ভাব পাওয়া যায়। আপনার ব্যবসার নাম দিয়ে যে বার্তা দিতে চান, তার সঙ্গে কোন বর্ণনাটি বেশি মানায় ভেবে দেখুন।",
    checklist: "নাম বাছাইয়ের আগে যা যাচাই করবেন", test: "প্রতিটি নাম জোরে বলুন। গ্রাহকদের নামটি লিখতে বলুন এবং জিজ্ঞেস করুন, নাম শুনে কী ধরনের ব্যবসার কথা মনে হয়।",
    registry: "নাম বাছাইয়ের আগে প্রাসঙ্গিক ট্রেডমার্ক ও কোম্পানির নিবন্ধন তালিকা, ডোমেনের প্রাপ্যতা এবং স্থানীয় অর্থ যাচাই করুন। এই প্রতিবেদনে নামের প্রাপ্যতা যাচাই বা আয়ের পূর্বাভাস দেওয়া হয় না।",
    meanings: ["নেতৃত্ব, উদ্যোগ ও নিজের পথ বেছে নেওয়া।", "সহযোগিতা, সংবেদনশীলতা ও আবেগ বোঝার ক্ষমতা।", "আত্মপ্রকাশ, সৃজনশীলতা ও প্রাণবন্ত যোগাযোগ।", "কাঠামো, শৃঙ্খলা ও বাস্তব কাজে স্থিরতা।", "স্বাধীনতা, চলনশীলতা, শিক্ষা ও মানিয়ে নেওয়ার ক্ষমতা।", "যত্ন, দায়িত্ব, সৌন্দর্য ও পারিবারিক সম্প্রীতি।", "গবেষণা, অন্তর্দৃষ্টি, নির্জনতা ও আত্মজ্ঞান।", "ক্ষমতা, ব্যবস্থাপনা, অর্থব্যবস্থা ও সম্পদের শৃঙ্খলাপূর্ণ ব্যবহার।", "সহমর্মিতা, কাজ সম্পূর্ণ করা, প্রজ্ঞা ও বিস্তৃত দৃষ্টিভঙ্গি।"]
  },
  mr: {
    library: "NAKSHARIX  /  डिजिटल ग्रंथालय", footer: "www.naksharix.com | चिंतनासाठी अभ्याससाहित्य",
    business: "व्यवसायाच्या नावाचे अंकशास्त्र", convention: "मोकळी जागा, विरामचिन्हे आणि इंग्रजीतील मोठी किंवा लहान अक्षरे यांमुळे बेरीज बदलत नाही. प्रत्येक बेरजेतील अंकांची बेरीज एक अंक उरेपर्यंत केली जाते. येथे ११, २२ आणि ३३ यांनाही हाच नियम लागू होतो.",
    mappings: "पायथागोरियन पद्धतीत A ते Z या अक्षरांना १ ते ९ ही मूल्ये क्रमाने पुन्हा पुन्हा दिली जातात. खाली कॅल्डियन पद्धतीतील अक्षरांचे गट दिले आहेत. दोन्ही पद्धतींतील अर्थ प्रतीकात्मक आहेत.",
    summary: "सुचवलेल्या नावांची तुलना", pythagorean: "पायथागोरियन", chaldean: "कॅल्डियन",
    legend: "प्रत्येक जोडीतील पहिली संख्या म्हणजे अक्षरांच्या मूल्यांची बेरीज. दुसरी म्हणजे बेरजेवरून मिळालेला एक अंकी क्रमांक.",
    same: "या स्पेलिंगसाठी दोन्ही पद्धतींतून एकच प्रतीकात्मक अर्थ मिळतो.",
    different: "या स्पेलिंगसाठी दोन्ही पद्धतींतून वेगवेगळे अर्थ मिळतात. तुम्हाला तुमच्या ब्रँडमधून कोणता संदेश द्यायचा आहे आणि त्याला कोणते वर्णन जुळते ते पाहा.",
    checklist: "नाव निवडण्यापूर्वी तपासायच्या गोष्टी", test: "प्रत्येक नाव मोठ्याने वाचा. ग्राहकांना ऐकलेले नाव लिहायला सांगा आणि त्यावरून कोणत्या प्रकारच्या व्यवसायाची कल्पना येते ते विचारा.",
    registry: "नाव निवडण्यापूर्वी संबंधित ट्रेडमार्क व कंपनी नोंदणी, डोमेनची उपलब्धता आणि नावाचे स्थानिक अर्थ तपासा. हा अहवाल नाव उपलब्ध असल्याची खात्री देत नाही किंवा उत्पन्नाचा अंदाज वर्तवत नाही.",
    meanings: ["नेतृत्व, पुढाकार आणि स्वतःची दिशा ठरवणे.", "सहकार्य, संवेदनशीलता आणि भावनिक जाण.", "अभिव्यक्ती, सर्जनशीलता आणि आनंददायी संवाद.", "रचना, शिस्त आणि व्यवहारातील स्थैर्य.", "स्वातंत्र्य, गतिशीलता, शिकणे आणि परिस्थितीशी जुळवून घेणे.", "काळजी, जबाबदारी, सौंदर्य आणि कुटुंबातील सुसंवाद.", "संशोधन, अंतःप्रेरणा, एकांत आणि आत्मज्ञान.", "सामर्थ्य, व्यवस्थापन, अर्थकारण आणि संसाधनांच्या वापरातील शिस्त.", "सहवेदना, कार्यपूर्ती, शहाणपण आणि व्यापक दृष्टिकोन."]
  },
  fr: {
    library: "NAKSHARIX  /  BIBLIOTHÈQUE NUMÉRIQUE", footer: "www.naksharix.com | Pistes de réflexion",
    business: "Numérologie du nom d’entreprise", convention: "Les espaces, la ponctuation et les majuscules ne changent pas la somme. On additionne les chiffres de chaque résultat jusqu’à obtenir un seul chiffre. La même règle s’applique ici à 11, 22 et 33.",
    mappings: "Dans la méthode pythagoricienne, les valeurs de 1 à 9 se répètent pour les lettres de A à Z. Les groupes de la méthode chaldéenne figurent ci-dessous. Ces deux méthodes proposent des interprétations symboliques.",
    summary: "Comparaison des noms proposés", pythagorean: "Pythagoricienne", chaldean: "Chaldéenne",
    legend: "Chaque paire indique la somme des valeurs des lettres, puis le chiffre obtenu par réduction.",
    same: "Pour cette orthographe, les deux méthodes aboutissent au même thème symbolique.",
    different: "Pour cette orthographe, les deux méthodes évoquent des thèmes différents. Voyez lequel correspond au message que vous voulez transmettre avec votre marque.",
    checklist: "Vérifications avant de choisir un nom", test: "Lisez chaque nom à voix haute. Demandez à des clients de l’épeler et de décrire l’activité qu’il leur évoque.",
    registry: "Avant de choisir, consultez les registres des marques et des sociétés concernés. Vérifiez la disponibilité du nom de domaine et le sens du nom dans les langues locales. Ce rapport ne vérifie pas la disponibilité du nom et ne prévoit aucun revenu.",
    meanings: ["Direction, initiative et autonomie.", "Coopération, sensibilité et intelligence émotionnelle.", "Expression, créativité et plaisir de communiquer.", "Structure, discipline et stabilité concrète.", "Liberté, mouvement, apprentissage et capacité d’adaptation.", "Attention aux autres, responsabilité, beauté et harmonie familiale.", "Recherche, intuition, solitude et sagesse intérieure.", "Pouvoir, gestion, finances et rigueur dans l’usage des ressources.", "Compassion, aboutissement, sagesse et vision d’ensemble."]
  },
  es: {
    library: "NAKSHARIX  /  BIBLIOTECA DIGITAL", footer: "www.naksharix.com | Material de reflexión",
    business: "Numerología del nombre comercial", convention: "Los espacios, los signos de puntuación y las mayúsculas no afectan a la suma. Se suman las cifras de cada resultado hasta obtener un solo dígito. Aquí se aplica la misma regla a 11, 22 y 33.",
    mappings: "En el método pitagórico, los valores del 1 al 9 se repiten para las letras de la A a la Z. A continuación aparecen los grupos del método caldeo. Ambos métodos ofrecen interpretaciones simbólicas.",
    summary: "Comparación de los nombres propuestos", pythagorean: "Pitagórico", chaldean: "Caldeo",
    legend: "Cada par muestra la suma de los valores de las letras y, después, el dígito obtenido al reducirla.",
    same: "Para esta grafía, los dos métodos apuntan al mismo tema simbólico.",
    different: "Para esta grafía, los métodos sugieren temas diferentes. Considere qué descripción se ajusta al mensaje que desea transmitir con su marca.",
    checklist: "Qué comprobar antes de elegir un nombre", test: "Lea cada nombre en voz alta. Pida a posibles clientes que lo deletreen y describan qué tipo de negocio les sugiere.",
    registry: "Antes de elegir, consulte los registros de marcas y sociedades pertinentes. Compruebe la disponibilidad del dominio y los significados locales. Este informe no verifica la disponibilidad del nombre ni pronostica ingresos.",
    meanings: ["Liderazgo, iniciativa y autonomía.", "Cooperación, sensibilidad e inteligencia emocional.", "Expresión, creatividad y alegría al comunicarse.", "Estructura, disciplina y estabilidad práctica.", "Libertad, movimiento, aprendizaje y capacidad de adaptación.", "Cuidado, responsabilidad, belleza y armonía familiar.", "Investigación, intuición, soledad y sabiduría interior.", "Poder, gestión, finanzas y disciplina en el uso de los recursos.", "Compasión, culminación, sabiduría y amplitud de miras."]
  }
} as const satisfies Record<RegionalBusinessLocale, BusinessEdition>;
