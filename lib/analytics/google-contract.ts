export const googleConsentKey = "naksharix-google-analytics-consent-v1";
export const googleSessionKey = "naksharix-google-analytics-session-v1";
export const googleSources = ["direct","google","bing","youtube","instagram","facebook","pinterest","whatsapp","email","quora","referral"] as const;
export const googleMedia = ["none","organic","social","email","referral"] as const;
export const reportPurposes = ["KUNDLI_REPORT","YEARLY_REPORT","MATCH_REPORT"] as const;
export type GoogleSource = typeof googleSources[number];
export type GoogleMedium = typeof googleMedia[number];
// Only short first-party campaign codes may cross the consent boundary.
// Never send a query, full referrer, user-entered text or the actual utm_content.
export const creativeCodes = [
  "ig01","ig02","ig03","ig04","ig05","ig06","ig07","ig08","ig09",
  "yt01","yt02","yt03","pin01","pin02","em01","wa01","fb01"
] as const;
type Creative = typeof creativeCodes[number];
const placements: Record<string, readonly [GoogleSource, Creative]> = {
  lagna_story:["instagram","ig01"], career_story:["instagram","ig02"],
  year_hi_story:["instagram","ig03"], year_en_story:["instagram","ig04"],
  matching_story:["instagram","ig05"], lagna_demo:["instagram","ig06"],
  match_demo:["instagram","ig07"], career_sample:["instagram","ig08"],
  tarot_journal:["instagram","ig09"], time_demo:["youtube","yt01"],
  lo_shu:["youtube","yt02"], matching_hi:["youtube","yt03"],
  rashi_boundary:["pinterest","pin01"], shop_checks:["pinterest","pin02"],
  guide_delivery:["email","em01"], week_prompt:["whatsapp","wa01"],
  house_example:["facebook","fb01"]
};
export function campaignCode(params: URLSearchParams, source: GoogleSource): Creative | undefined {
  const key = params.get("utm_content");
  if (params.get("utm_campaign") !== "nx_organic" || !key || !Object.hasOwn(placements,key)) return;
  const [network, code] = placements[key];
  if (network === source && params.get("utm_source") === network) return code;
}
export type GoogleSession = { creative?: Creative; client_id: string; session_id: number; source: GoogleSource; medium: GoogleMedium };
export function classifySource(utm: string, referrer: string): {source: GoogleSource;medium: GoogleMedium} {
  const from = (value: string) => {
    const known = value.toLowerCase();
    if (known === "google" || known === "bing") return {source:known,medium:"organic"} as const;
    if (known === "youtube" || known === "instagram" || known === "facebook" || known === "pinterest" || known === "whatsapp" || known === "quora") return {source:known,medium:"social"} as const;
    if (known === "email") return {source:"email",medium:"email"} as const;
    return null;
  };
  const campaign = from(utm);
  if (campaign) return campaign;
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    if (host === "naksharix.com" || host.endsWith(".naksharix.com")) return {source:"direct",medium:"none"};
    for (const [domain, source] of [["google.com","google"],["google.co.in","google"],["bing.com","bing"],["youtube.com","youtube"],["youtu.be","youtube"],["instagram.com","instagram"],["facebook.com","facebook"],["fb.com","facebook"],["pinterest.com","pinterest"],["whatsapp.com","whatsapp"],["quora.com","quora"]] as const) {
      if (host === domain || host.endsWith("."+domain)) return from(source)!;
    }
    return {source:"referral",medium:"referral"};
  } catch { return {source:"direct",medium:"none"}; }
}
export function isLiveReportPurchase(payment: {status:string;provider:string;purpose:string;amount:unknown;currency:string;providerPaymentId?:string|null;metadata?:unknown}, liveRuntime: boolean): boolean {
  const meta = payment.metadata && typeof payment.metadata === "object" ? payment.metadata as Record<string,unknown> : {};
  const amount = Number(payment.amount);
  return liveRuntime && payment.status === "PAID" && payment.provider === "RAZORPAY" &&
    reportPurposes.some(p=>p===payment.purpose) && Boolean(payment.providerPaymentId) &&
    meta.analyticsLiveOrder === true && meta.gatewayStatus === "captured" &&
    Number.isFinite(amount) && amount > 0 && amount <= 10000000 && payment.currency === "INR";
}
function publicCampaign(session: GoogleSession) {
  return session.creative && creativeCodes.includes(session.creative)
    ? {campaign:"nx_organic", content:session.creative}
    : {};
}
export function publicEventParams(session:GoogleSession, route:string) {
  return {...publicCampaign(session),session_id:session.session_id,engagement_time_msec:1,source:session.source,medium:session.medium,
    page_location:"https://www.naksharix.com"+route.replace(":public-page","public-page"),page_title:"Naksharix public page"};
}
export function commerceParams(session:GoogleSession, value:number, transactionId?:string) {
  return {...publicCampaign(session),session_id:session.session_id,engagement_time_msec:1,source:session.source,medium:session.medium,
    page_location:"https://www.naksharix.com/reports",page_title:"Naksharix digital reports",currency:"INR",value,
    ...(transactionId?{transaction_id:transactionId}:{}),
    items:[{item_id:"digital-report",item_name:"Digital astrology report",item_category:"Digital report",price:value,quantity:1}]};
}
