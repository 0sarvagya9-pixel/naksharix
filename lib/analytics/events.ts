import { secureFetch } from "@/lib/security/csrf";
import { trackGooglePublicEvent } from "@/lib/analytics/google-client";
import { analyticsConsentKey, firstPartyEventNames, acceptsFirstPartyEvent, publicAnalyticsRoute, type AggregateEventName, type FirstPartyEventName } from "@/lib/analytics/public-routes";
export type AnalyticsEventName = AggregateEventName;
type AnalyticsMetadata = Record<string,string|number|boolean|undefined>;
/** No arbitrary metadata, query strings, identities or birth data leave the browser. */
export function trackNaksharixEvent(eventName:AnalyticsEventName,_metadata:AnalyticsMetadata={}) {
  void _metadata; // Callers may pass legacy metadata. Never forward it.
  trackFirstPartyEvent(eventName);
  trackGooglePublicEvent(eventName);
}
export function trackFirstPartyEvent(eventName:FirstPartyEventName) {
  if(typeof window==='undefined'||!firstPartyEventNames.includes(eventName))return;
  const privacy=navigator as Navigator & {globalPrivacyControl?:boolean};
  if(navigator.doNotTrack==='1'||privacy.globalPrivacyControl)return;
  try {if(localStorage.getItem(analyticsConsentKey)!=='granted')return;}catch{return;}
  const path=publicAnalyticsRoute(window.location.pathname);if(!path||!acceptsFirstPartyEvent(eventName,path))return;
  // Use the original public pathname only for server normalization; never search/hash or referrer.
  void secureFetch('/api/analytics/aggregate',{method:'POST',silent:true,headers:{'Content-Type':'application/json'},
    signal:AbortSignal.timeout(6000),body:JSON.stringify({consent:true,event:eventName,path:window.location.pathname})}).catch(()=>{});
}
