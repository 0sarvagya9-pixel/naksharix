import type { Locale } from "@/lib/i18n";
import { selectCopy, type LocalizedCopy } from "@/lib/i18n-copy";

const words = {
  overview: ["Overview", "सारांश", "Overview"],
  consultations: ["Consultations", "परामर्श", "Consultations"],
  workspace: ["Workspace", "कार्यस्थल", "Workspace"],
  earnings: ["Earnings", "आय", "Earnings"],
  dashboard: ["Dashboard", "डैशबोर्ड", "Dashboard"],
  todayBookings: ["Today’s bookings", "आज की बुकिंग", "Aaj ki bookings"],
  upcomingBookings: ["Upcoming bookings", "आगामी बुकिंग", "Aane wali bookings"],
  pendingRequests: ["Pending requests", "लंबित अनुरोध", "Pending requests"],
  completedSessions: ["Completed sessions", "पूरे हुए सत्र", "Poore hue sessions"],
  availability: ["Availability", "उपलब्धता", "Availability"],
  writtenServices: ["Written services and reviews", "लिखित सेवाएँ और समीक्षा", "Written services aur reviews"],
  reportDrafts: ["Report drafts", "रिपोर्ट के प्रारूप", "Report drafts"],
  reviews: ["Reviews", "समीक्षाएँ", "Reviews"],
  myProfile: ["My profile", "मेरी प्रोफ़ाइल", "Meri profile"],
  earningsOverview: ["Earnings overview", "आय का सारांश", "Earnings overview"],
  payoutRequests: ["Payout requests", "आय भुगतान के अनुरोध", "Payout requests"],
  practitionerWorkspace: ["Astrologer Workspace", "ज्योतिषी कार्यस्थल", "Astrologer workspace"],
  portalSubtitle: ["Naksharix professional portal", "Naksharix पेशेवर पोर्टल", "Naksharix professional portal"],
  openNavigation: ["Open astrologer navigation", "ज्योतिषी नेविगेशन खोलें", "Astrologer navigation kholein"],
  closeNavigation: ["Close astrologer navigation", "ज्योतिषी नेविगेशन बंद करें", "Astrologer navigation band karein"],
  closeBackdrop: ["Close navigation", "नेविगेशन बंद करें", "Navigation band karein"],
  sidebarLabel: ["Astrologer portal sidebar", "ज्योतिषी पोर्टल की पार्श्व सूची", "Astrologer portal sidebar"],
  portalTitle: ["Astrologer Portal", "ज्योतिषी पोर्टल", "Astrologer portal"],
  professionalPortal: ["Professional Portal", "पेशेवर पोर्टल", "Professional portal"],
  practiceSummary: ["Your practice at a glance", "आपके कार्य का संक्षिप्त विवरण", "Aapki practice ek nazar mein"],
  sectionsLabel: ["Astrologer workspace sections", "ज्योतिषी कार्यस्थल के अनुभाग", "Astrologer workspace sections"],
  support: ["Support", "सहायता", "Support"],
  backWebsite: ["Back to website", "वेबसाइट पर लौटें", "Website par lautein"],
  loadingDashboard: ["Loading dashboard…", "डैशबोर्ड लोड हो रहा है…", "Dashboard load ho raha hai…"],
  consultantPortal: ["Consultant Portal", "परामर्शदाता पोर्टल", "Consultant portal"],
  consultationHold: ["Consultation Is On Hold", "परामर्श सेवा अभी रुकी है", "Consultation abhi hold par hai"],
  consultationHoldCopy: ["The consultation marketplace is not active in this phase. Profile and booking workflows will be completed in a later release.", "इस चरण में परामर्श मार्केटप्लेस सक्रिय नहीं है। प्रोफ़ाइल और बुकिंग की प्रक्रियाएँ आगामी संस्करण में पूरी होंगी।", "Is phase mein consultation marketplace active nahi hai. Profile aur booking workflows aage ke release mein complete honge."],
  dashboardEyebrow: ["Naksharix Dashboard", "नक्षरिक्स डैशबोर्ड", "Naksharix dashboard"],
  accountWorkspace: ["Your Account Workspace", "आपके खाते का कार्यस्थल", "Aapke account ka workspace"],
  dashboardIntro: ["Use available Naksharix tools and review your saved account activity. Services that are not yet available are marked separately.", "उपलब्ध नक्षरिक्स टूल इस्तेमाल करें और अपने खाते की सहेजी गई गतिविधि देखें। अभी उपलब्ध न होने वाली सेवाएँ अलग चिह्नित हैं।", "Available Naksharix tools use karein aur apne account ki saved activity dekhein. Jo services abhi available nahi hain, unhein alag mark kiya gaya hai."],
  kundli: ["Generate Kundli", "कुंडली बनाएँ", "Kundli banayein"],
  kundliCopy: ["Create a free Kundli using complete birth details.", "पूरे जन्म विवरण से निःशुल्क कुंडली बनाएँ।", "Poore birth details se free Kundli banayein."],
  numerology: ["Use Numerology", "अंक ज्योतिष देखें", "Numerology dekhein"],
  numerologyCopy: ["Explore deterministic numerology and Lo Shu tools.", "निश्चित अंक गणना और लो शू टूल देखें।", "Deterministic numerology aur Lo Shu tools dekhein."],
  reports: ["Browse Reports", "रिपोर्ट देखें", "Reports dekhein"],
  reportsCopy: ["Submit report requests for review without payment at the request stage.", "अनुरोध के चरण में भुगतान किए बिना समीक्षा के लिए रिपोर्ट अनुरोध जमा करें।", "Request stage par payment kiye bina review ke liye report request submit karein."],
  viewReports: ["View Reports", "रिपोर्ट देखें", "Reports dekhein"],
  panchang: ["Today Panchang", "आज का पंचांग", "Aaj ka Panchang"],
  panchangCopy: ["Open calculated Panchang with location and timezone notes.", "स्थान और समय क्षेत्र की जानकारी के साथ गणना किया हुआ पंचांग देखें।", "Location aur time zone notes ke saath calculated Panchang dekhein."],
  transits: ["Transit Snapshot", "गोचर का संक्षिप्त विवरण", "Transit snapshot"],
  transitsCopy: ["View calculated current Gochar positions without prediction claims.", "भविष्यवाणी के दावों के बिना वर्तमान गोचर की गणना की हुई स्थितियाँ देखें।", "Prediction claims ke bina current Gochar ki calculated positions dekhein."],
  calculators: ["Free Calculators", "निःशुल्क कैलकुलेटर", "Free calculators"],
  calculatorsCopy: ["Open the available astrology and numerology calculators.", "उपलब्ध ज्योतिष और अंक ज्योतिष कैलकुलेटर खोलें।", "Available astrology aur numerology calculators kholein."],
  writtenGuidance: ["Written Guidance", "लिखित मार्गदर्शन", "Written guidance"],
  writtenGuidanceCopy: ["Submit a written question for staff review and track it privately.", "स्टाफ़ समीक्षा के लिए लिखित प्रश्न भेजें और उसकी स्थिति निजी रूप से देखें।", "Staff review ke liye written question bhejein aur uska status privately dekhein."],
  pujaInfo: ["Puja Information", "पूजा की जानकारी", "Puja information"],
  pujaInfoCopy: ["Ask about traditional puja practices without purchasing a booking.", "बुकिंग खरीदे बिना पारंपरिक पूजा विधियों के बारे में पूछें।", "Booking khareede bina traditional puja practices ke baare mein poochhein."],
  learning: ["Free Learning", "निःशुल्क सीखें", "Free learning"],
  learningCopy: ["Study introductory Vedic astrology concepts with the available tools.", "उपलब्ध टूल के साथ वैदिक ज्योतिष की शुरुआती अवधारणाएँ सीखें।", "Available tools ke saath Vedic astrology ke introductory concepts seekhein."],
  supportCentre: ["Support Centre", "सहायता केंद्र", "Support centre"],
  savedHistory: ["Saved Kundli History", "सहेजी गई कुंडलियों का इतिहास", "Saved Kundli history"],
  latestReportRequests: ["Latest requests", "नए अनुरोध", "Nayi requests"],
  olderReportRequests: ["Older requests", "पुराने अनुरोध", "Purani requests"],
  savedHistoryCopy: ["View your saved generated Kundli records. If none are saved, the history remains empty.", "अपनी बनाई और सहेजी गई कुंडलियाँ देखें। कोई रिकॉर्ड सहेजा न हो तो इतिहास खाली रहता है।", "Apni generated aur saved Kundli records dekhein. Koi record saved nahi ho toh history khaali rehti hai."],
  reportRequests: ["Report Requests", "रिपोर्ट अनुरोध", "Report requests"],
  reportRequestsCopy: ["Your saved report requests and their review status are available in your profile history.", "आपके सहेजे रिपोर्ट अनुरोध और उनकी समीक्षा स्थिति प्रोफ़ाइल इतिहास में उपलब्ध हैं।", "Saved report requests aur unka review status profile history mein available hain."],
  premiumPdfs: ["Premium PDF Reports", "प्रीमियम PDF रिपोर्ट", "Premium PDF reports"],
  premiumPdfsCopy: ["Report requests follow the administrator review workflow. Downloads appear only when a PDF file is stored.", "रिपोर्ट अनुरोध प्रशासक की समीक्षा प्रक्रिया से गुजरते हैं। PDF फ़ाइल सहेजे जाने पर ही डाउनलोड दिखाई देता है।", "Report requests administrator review workflow follow karti hain. PDF file store hone par hi download dikhta hai."],
  open: ["Open", "खोलें", "Kholein"],
  futureModules: ["Future Modules", "आगामी सेवाएँ", "Aane wali services"],
  shop: ["Shop", "दुकान", "Shop"],
  consultationMarketplace: ["Consultation marketplace", "परामर्श मार्केटप्लेस", "Consultation marketplace"],
  transitPredictions: ["Transit predictions", "गोचर पूर्वानुमान", "Transit predictions"],
  comingSoon: ["Coming Soon", "जल्द उपलब्ध", "Jald available"],
  trustNotes: ["Trust Notes", "भरोसे से जुड़ी जानकारी", "Trust notes"],
  guidanceBoundary: ["Guidance on Naksharix is for reflection and spiritual insight, not guaranteed outcomes.", "नक्षरिक्स का मार्गदर्शन आत्मचिंतन और आध्यात्मिक समझ के लिए है; निश्चित परिणामों की गारंटी नहीं है।", "Naksharix guidance reflection aur spiritual understanding ke liye hai; guaranteed results nahi hain."],
  historyBoundary: ["History and downloads reflect your saved account records.", "इतिहास और डाउनलोड आपके खाते के सहेजे रिकॉर्ड पर आधारित हैं।", "History aur downloads aapke saved account records par based hain."],
  profileTitle: ["My Profile", "मेरी प्रोफ़ाइल", "Meri profile"],
  name: ["Name", "नाम", "Naam"],
  email: ["Email", "ईमेल", "Email"],
  role: ["Role", "भूमिका", "Role"],
  status: ["Status", "स्थिति", "Status"],
  active: ["Active", "सक्रिय", "Active"],
  aiMembership: ["AI membership and cancellation", "AI सदस्यता और रद्द करने के विकल्प", "AI membership aur cancellation"],
  expertRequests: ["Expert service requests and human reviews", "विशेषज्ञ सेवा अनुरोध और मानवीय समीक्षा", "Expert service requests aur human reviews"],
  businessWorkspace: ["Business integration workspace", "व्यावसायिक एकीकरण कार्यस्थल", "Business integration workspace"],
  packageOrders: ["Digital package orders", "डिजिटल पैकेज के आदेश", "Digital package orders"],
  ordersRequests: ["My Orders / My Report Requests", "मेरे आदेश / मेरे रिपोर्ट अनुरोध", "Mere orders / meri report requests"],
  delivery: ["Delivery", "डिलीवरी", "Delivery"],
  emailAccepted: ["Report email accepted by delivery provider.", "ईमेल सेवा ने रिपोर्ट संदेश स्वीकार किया।", "Email provider ne report message accept kiya."],
  autoProcessing: ["Automatic report processing. Open the request for status and retry.", "रिपोर्ट की स्वचालित प्रक्रिया जारी है। स्थिति और दोबारा प्रयास के लिए अनुरोध खोलें।", "Automatic report processing. Status aur retry ke liye request kholein."],
  manualProcessing: ["Report review workflow. Download appears after a PDF file is stored.", "रिपोर्ट समीक्षा प्रक्रिया में है। PDF फ़ाइल सहेजने के बाद डाउनलोड दिखाई देता है।", "Report review workflow. PDF file store hone ke baad download dikhta hai."],
  view: ["View", "देखें", "Dekhein"],
  downloadPdf: ["Download PDF", "PDF डाउनलोड करें", "PDF download karein"],
  noRequests: ["No report requests yet.", "अभी कोई रिपोर्ट अनुरोध नहीं है।", "Abhi koi report request nahi hai."],
  savedFromSession: ["Saved from a generated Kundli session.", "बनाई गई कुंडली के सत्र से सहेजा गया।", "Generated Kundli session se save hua."],
  noSavedKundli: ["No saved Kundli reports yet.", "अभी कोई कुंडली रिपोर्ट सहेजी नहीं गई है।", "Abhi koi Kundli report saved nahi hai."],
  premiumReport: ["Premium Report", "प्रीमियम रिपोर्ट", "Premium report"],
  vipReport: ["VIP Report", "VIP रिपोर्ट", "VIP report"],
  report: ["Report", "रिपोर्ट", "Report"],
  unknownStatus: ["Status unconfirmed", "स्थिति अपुष्ट", "Status unconfirmed"],
  unknownRole: ["Account role unconfirmed", "खाते की भूमिका अपुष्ट", "Account role unconfirmed"],
  unknownDate: ["Date unavailable", "तिथि उपलब्ध नहीं", "Date unavailable"],
  account: ["Account", "खाता", "Account"],
  myAccount: ["My Account", "मेरा खाता", "Mera account"],
  accountMenu: ["Account menu for", "इसका खाता मेन्यू:", "Account menu:"],
  accountNavigation: ["Account navigation", "खाते का नेविगेशन", "Account navigation"],
  astrologerDashboard: ["Astrologer Dashboard", "ज्योतिषी डैशबोर्ड", "Astrologer dashboard"],
  openAstrologerDashboard: ["Open astrologer dashboard", "ज्योतिषी डैशबोर्ड खोलें", "Astrologer dashboard kholein"],
  professionalProfile: ["Professional Profile", "पेशेवर प्रोफ़ाइल", "Professional profile"],
  adminName: ["Naksharix Admin", "नक्षरिक्स प्रशासक", "Naksharix admin"],
  adminMode: ["Admin mode", "प्रशासक मोड", "Admin mode"],
  userName: ["Naksharix User", "Naksharix उपयोगकर्ता", "Naksharix user"],
  becomeAstrologer: ["Become Astrologer", "ज्योतिषी के रूप में आवेदन करें", "Astrologer ke liye apply karein"],
  preparingProfile: ["Preparing profile...", "प्रोफ़ाइल तैयार हो रही है…", "Profile taiyaar ho rahi hai…"],
  onboardingFailed: ["Unable to start astrologer onboarding.", "ज्योतिषी आवेदन प्रक्रिया शुरू नहीं हो सकी।", "Astrologer onboarding shuru nahi ho saki."],
  onboardingSignIn: ["Sign in again before applying.", "आवेदन से पहले फिर साइन इन करें।", "Apply karne se pehle phir sign in karein."],
  onboardingForbidden: ["This action is available for personal user accounts only.", "यह कार्रवाई केवल व्यक्तिगत उपयोगकर्ता खातों के लिए उपलब्ध है।", "Yeh action sirf personal user accounts ke liye available hai."],
  onboardingConflict: ["Check your verified account and refresh before trying again.", "अपना सत्यापित खाता जाँचें और फिर प्रयास करने से पहले पेज ताज़ा करें।", "Verified account check karein aur retry se pehle page refresh karein."],
  onboardingInvalid: ["Check your account details before applying again.", "फिर आवेदन करने से पहले खाते की जानकारी जाँचें।", "Dobara apply karne se pehle account details check karein."]
} satisfies Record<string, LocalizedCopy>;

export type AccountWorkspaceMessage = keyof typeof words;
export const accountWorkspaceCopy = (locale: Locale) => selectCopy(words, locale);

const roles = {
  USER: ["User", "उपयोगकर्ता", "User"], ASTROLOGER: ["Astrologer", "ज्योतिषी", "Astrologer"],
  CONSULTANT: ["Consultant", "परामर्शदाता", "Consultant"], MODERATOR: ["Moderator", "मॉडरेटर", "Moderator"],
  ADMIN: ["Admin", "प्रशासक", "Admin"], SUPER_ADMIN: ["Super admin", "मुख्य प्रशासक", "Super admin"]
} satisfies Record<string, LocalizedCopy>;
const reportStatuses = {
  RECEIVED: ["Received", "प्राप्त हुआ", "Received"], PENDING_REVIEW: ["Pending review", "समीक्षा लंबित", "Review pending"],
  PAYMENT_PENDING: ["Payment pending", "भुगतान लंबित", "Payment pending"], PAID: ["Paid", "भुगतान प्राप्त", "Payment received"],
  IN_PROGRESS: ["In progress", "प्रक्रिया जारी", "Process jaari"], NEEDS_INFO: ["More information needed", "और जानकारी चाहिए", "Aur information chahiye"],
  READY_FOR_GENERATION: ["Ready for generation", "रिपोर्ट बनाने के लिए तैयार", "Generation ke liye ready"],
  GENERATED: ["Generated", "रिपोर्ट बन गई", "Report generate hui"], READY_FOR_DELIVERY: ["Ready for delivery", "डिलीवरी के लिए तैयार", "Delivery ke liye ready"],
  SENT: ["Send recorded", "भेजना दर्ज है", "Send recorded"], DELIVERED: ["Delivery recorded", "डिलीवरी दर्ज है", "Delivery recorded"],
  CANCELLED: ["Cancelled", "रद्द", "Cancelled"]
} satisfies Record<string, LocalizedCopy>;

export function accountRoleLabel(value: string, locale: Locale) {
  return Object.hasOwn(roles, value) ? selectCopy(roles, locale)[value as keyof typeof roles] : accountWorkspaceCopy(locale).unknownRole;
}
export function accountReportStatusLabel(value: string, locale: Locale) {
  return Object.hasOwn(reportStatuses, value) ? selectCopy(reportStatuses, locale)[value as keyof typeof reportStatuses] : accountWorkspaceCopy(locale).unknownStatus;
}
export function accountPlanLabel(value: string, locale: Locale) {
  const copy = accountWorkspaceCopy(locale);
  return value === "PREMIUM" ? copy.premiumReport : value === "VIP" ? copy.vipReport : copy.report;
}
export function accountDate(value: Date, locale: Locale) {
  if (!Number.isFinite(value.getTime())) return accountWorkspaceCopy(locale).unknownDate;
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata"
  }).format(value) + " IST";
}
export function onboardingFailureMessage(status: number): AccountWorkspaceMessage {
  if (status === 401) return "onboardingSignIn";
  if (status === 403) return "onboardingForbidden";
  if (status === 409) return "onboardingConflict";
  if (status === 400 || status === 422) return "onboardingInvalid";
  return "onboardingFailed";
}
