import type {Locale} from "@/lib/i18n";
const messages={
 consentRequired:["Accept AI processing consent before sending your question.","अपना प्रश्न भेजने से पहले AI प्रक्रिया की सहमति दें।","Question bhejne se pehle AI processing consent dein."],
 signedOut:["Sign in again before using paid AI credits. Your question has been kept in the message box.","सशुल्क AI क्रेडिट उपयोग करने से पहले फिर प्रवेश करें। आपका प्रश्न संदेश बॉक्स में सुरक्षित है।","Paid AI credits use karne se pehle phir sign in karein. Aapka question message box mein rakha hai."],
 empty:["No usable paid credits are available. Review your balance and payment history before choosing a paid answer.","उपयोग योग्य सशुल्क क्रेडिट उपलब्ध नहीं हैं। सशुल्क उत्तर चुनने से पहले शेष और भुगतान इतिहास देखें।","Usable paid credits available nahi hain. Paid answer chunne se pehle balance aur payment history dekhein."],
 account:["Paid AI answers require a verified customer account. Check your account before trying again.","सशुल्क AI उत्तर के लिए सत्यापित ग्राहक खाता आवश्यक है। फिर प्रयास करने से पहले अपना खाता जाँचें।","Paid AI answers ke liye verified customer account zaroori hai. Retry se pehle apna account check karein."],
 conflict:["The previous request or credit reservation needs review. Check your balance before sending another request.","पिछले अनुरोध या सुरक्षित रखे क्रेडिट की समीक्षा आवश्यक है। दूसरा अनुरोध भेजने से पहले शेष जाँचें।","Pichhli request ya credit reservation ko review chahiye. Doosri request bhejne se pehle balance check karein."],
 invalid:["Check the question and processing consent. Shorten the conversation or start a new chat if the context is too long.","प्रश्न और प्रक्रिया की सहमति जाँचें। संदर्भ बहुत लंबा हो तो बातचीत छोटी करें या नई बातचीत शुरू करें।","Question aur processing consent check karein. Context bahut lamba ho toh conversation chhoti karein ya nayi chat shuru karein."],
 limited:["The request limit has been reached. Wait before trying again; no automatic retry or change to paid mode will occur.","अनुरोध सीमा पूरी हो गई है। फिर प्रयास करने से पहले प्रतीक्षा करें; अपने-आप दोबारा अनुरोध या सशुल्क मोड में बदलाव नहीं होगा।","Request limit poori ho gayi hai. Retry se pehle rukein; automatic retry ya paid mode mein switch nahi hoga."],
 unavailable:["AI guidance is temporarily unavailable. Your question is kept in the message box; try later or use the Kundli and consultation links.","AI मार्गदर्शन फिलहाल उपलब्ध नहीं है। आपका प्रश्न संदेश बॉक्स में रखा है; बाद में प्रयास करें या कुंडली और परामर्श की कड़ियाँ देखें।","AI guidance abhi available nahi hai. Question message box mein rakha hai; baad mein try karein ya Kundli aur consultation links dekhein."],
 unconfirmed:["A complete answer could not be confirmed. Your question is kept in the message box. Nothing will be sent again automatically.","पूरे उत्तर की पुष्टि नहीं हो सकी। आपका प्रश्न संदेश बॉक्स में रखा है। अपने-आप दोबारा कुछ नहीं भेजा जाएगा।","Complete answer confirm nahi hua. Aapka question message box mein rakha hai. Kuch bhi automatically dobara nahi bheja jayega."],
 paidReview:["Check your refreshed credit balance and payment history before choosing another paid answer; this screen cannot confirm whether the interrupted request used a credit.","दूसरा सशुल्क उत्तर चुनने से पहले ताज़ा क्रेडिट शेष और भुगतान इतिहास देखें; यह स्क्रीन पुष्टि नहीं कर सकती कि बीच में रुके अनुरोध में क्रेडिट लगा या नहीं।","Doosra paid answer chunne se pehle refreshed balance aur payment history dekhein; yeh screen confirm nahi kar sakti ki interrupted request mein credit use hua ya nahi."],
 consentAccepted:["AI processing consent accepted","AI प्रक्रिया की सहमति दी गई है","AI processing consent di gayi hai"],
 consentNeeded:["Privacy consent required before sending","भेजने से पहले गोपनीयता की सहमति आवश्यक है","Bhejne se pehle privacy consent zaroori hai"],
 signIn:["Sign in","प्रवेश करें","Sign in karein"],
 history:["Review payment history","भुगतान इतिहास देखें","Payment history dekhein"]
} as const;
// Authored, preview-only free-chat status copy; no independent review claimed.
const previewFreeNoticeSource={
  "consentRequired": "Accept AI processing consent before sending your question.",
  "invalid": "Check the question and processing consent. Shorten the conversation or start a new chat if the context is too long.",
  "limited": "The request limit has been reached. Wait before trying again; no automatic retry or change to paid mode will occur.",
  "unavailable": "AI guidance is temporarily unavailable. Your question is kept in the message box; try later or use the Kundli and consultation links.",
  "unconfirmed": "A complete answer could not be confirmed. Your question is kept in the message box. Nothing will be sent again automatically.",
  "consentAccepted": "AI processing consent accepted",
  "consentNeeded": "Privacy consent required before sending"
} as const;
const previewFreeNotices={
  "es": {
    "consentRequired": "Acepta el consentimiento para el procesamiento de AI antes de enviar tu pregunta.",
    "invalid": "Comprueba la pregunta y el consentimiento de procesamiento. Acorta la conversación o inicia un nuevo chat si el contexto es demasiado largo.",
    "limited": "Se ha alcanzado el límite de solicitudes. Espera antes de volver a intentarlo; no habrá reintentos automáticos ni cambios al modo de pago.",
    "unavailable": "La orientación de AI no está disponible temporalmente. Tu pregunta se conserva en el cuadro de mensajes; inténtalo más tarde o usa los enlaces de Kundli y consulta.",
    "unconfirmed": "No se pudo confirmar una respuesta completa. Tu pregunta se conserva en el cuadro de mensajes. No se volverá a enviar nada automáticamente.",
    "consentAccepted": "Consentimiento para el procesamiento de AI aceptado",
    "consentNeeded": "Se requiere consentimiento de privacidad antes del envío"
  },
  "fr": {
    "consentRequired": "Acceptez le consentement au traitement par AI avant d’envoyer votre question.",
    "invalid": "Vérifiez la question et le consentement au traitement. Raccourcissez la conversation ou commencez une nouvelle discussion si le contexte est trop long.",
    "limited": "La limite de requêtes est atteinte. Attendez avant de réessayer ; aucun nouvel essai automatique ni passage au mode payant n’aura lieu.",
    "unavailable": "L’orientation par AI est temporairement indisponible. Votre question reste dans la zone de message ; réessayez plus tard ou utilisez les liens Kundli et consultation.",
    "unconfirmed": "Une réponse complète n’a pas pu être confirmée. Votre question reste dans la zone de message. Rien ne sera renvoyé automatiquement.",
    "consentAccepted": "Consentement au traitement par AI accepté",
    "consentNeeded": "Consentement à la confidentialité requis avant l’envoi"
  },
  "ar": {
    "consentRequired": "وافق على معالجة AI قبل إرسال سؤالك.",
    "invalid": "تحقق من السؤال والموافقة على المعالجة. اختصر المحادثة أو ابدأ محادثة جديدة إذا كان السياق طويلًا جدًا.",
    "limited": "تم بلوغ حد الطلبات. انتظر قبل المحاولة مرة أخرى؛ لن تتم إعادة المحاولة تلقائيًا أو الانتقال إلى الوضع المدفوع.",
    "unavailable": "إرشاد AI غير متاح مؤقتًا. سيبقى سؤالك في مربع الرسالة؛ حاول لاحقًا أو استخدم روابط الكوندلي والاستشارة.",
    "unconfirmed": "تعذر تأكيد اكتمال الرد. سيبقى سؤالك في مربع الرسالة. لن يُعاد إرسال أي شيء تلقائيًا.",
    "consentAccepted": "تم قبول الموافقة على معالجة AI",
    "consentNeeded": "الموافقة على الخصوصية مطلوبة قبل الإرسال"
  },
  "ta": {
    "consentRequired": "கேள்வியை அனுப்புவதற்கு முன் AI செயலாக்கத்திற்கான ஒப்புதலை வழங்கவும்.",
    "invalid": "கேள்வியையும் செயலாக்க ஒப்புதலையும் சரிபார்க்கவும். சூழல் மிக நீளமாக இருந்தால் உரையாடலைச் சுருக்கவும் அல்லது புதிய உரையாடலைத் தொடங்கவும்.",
    "limited": "கோரிக்கை வரம்பு எட்டப்பட்டுள்ளது. மீண்டும் முயலுவதற்கு முன் காத்திருக்கவும்; தானாக மீண்டும் முயற்சிக்கவோ கட்டண முறைக்கு மாறவோ மாட்டோம்.",
    "unavailable": "AI வழிகாட்டல் தற்காலிகமாகக் கிடைக்கவில்லை. உங்கள் கேள்வி செய்திப் பெட்டியில் உள்ளது; பின்னர் முயலவும் அல்லது ஜாதகம் மற்றும் ஆலோசனை இணைப்புகளைப் பயன்படுத்தவும்.",
    "unconfirmed": "முழுமையான பதிலை உறுதிசெய்ய முடியவில்லை. உங்கள் கேள்வி செய்திப் பெட்டியில் உள்ளது. எதுவும் தானாக மீண்டும் அனுப்பப்படாது.",
    "consentAccepted": "AI செயலாக்க ஒப்புதல் பெறப்பட்டது",
    "consentNeeded": "அனுப்புவதற்கு முன் தனியுரிமை ஒப்புதல் தேவை"
  }
} as const;
export function aiChatCustomerCopy(locale:Locale){const index=locale==="hi"?1:locale==="hinglish"?2:0;return Object.fromEntries(Object.entries(messages).map(([key,values])=>[key,values[index]])) as {[K in keyof typeof messages]:string};}
export type AiChatNotice={kind:"consentRequired"|"signedOut"|"empty"|"account"|"conflict"|"invalid"|"limited"|"unavailable"|"unconfirmed";paid:boolean};
export function aiChatFailure(status:number,paid:boolean):AiChatNotice{const kinds:Partial<Record<number,AiChatNotice["kind"]>>={401:"signedOut",402:"empty",403:"account",409:"conflict",422:"invalid",429:"limited",503:"unavailable"};return {kind:kinds[status]??"unconfirmed",paid};}
type FreeNoticeKey = keyof typeof previewFreeNoticeSource;
export type RegionalChatNotices = Readonly<Partial<Record<FreeNoticeKey, readonly [string, string]>>>;

function freeNotice(key: FreeNoticeKey, code?: string, enabled = false, regional?: RegionalChatNotices) {
 if (!enabled || !code || previewFreeNoticeSource[key] !== messages[key][0]) return;
 const pair = regional?.[key];
 if (pair && pair[0] === messages[key][0] && pair[1].trim() && pair[1] !== pair[0]) return pair[1];
 if (Object.hasOwn(previewFreeNotices, code)) return previewFreeNotices[code as keyof typeof previewFreeNotices][key];
}

export function aiChatConsentStatus(accepted:boolean, paid:boolean, locale:Locale, code?:string, enabled=false,
                                    regional?:RegionalChatNotices) {
 const key = accepted ? "consentAccepted" : "consentNeeded";
 const draft = !paid ? freeNotice(key,code,enabled,regional) : undefined;
 return { text: draft ?? aiChatCustomerCopy(locale)[key], lang: draft ? code : locale === "hinglish" ? "hi-Latn" : locale };
}

export function aiChatNoticeMessage(notice:AiChatNotice,locale:Locale,code?:string,enabled=false,regional?:RegionalChatNotices) {
 const copy=aiChatCustomerCopy(locale);
 const draft=!notice.paid && Object.hasOwn(previewFreeNoticeSource,notice.kind)
   ? freeNotice(notice.kind as FreeNoticeKey,code,enabled,regional) : undefined;
 const released=copy[notice.kind]+(notice.paid&&["conflict","limited","unavailable","unconfirmed"].includes(notice.kind)?" "+copy.paidReview:"");
 return {text:draft ?? released,lang:draft ? code : locale==="hinglish" ? "hi-Latn" : locale};
}

export function aiChatNoticeText(notice:AiChatNotice,locale:Locale,code?:string,enabled=false,regional?:RegionalChatNotices) {
 return aiChatNoticeMessage(notice,locale,code,enabled,regional).text;
}
