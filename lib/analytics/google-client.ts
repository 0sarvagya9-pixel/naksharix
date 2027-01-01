"use client";
import { secureFetch } from "@/lib/security/csrf";
import { publicAnalyticsRoute, type AggregateEventName } from "@/lib/analytics/public-routes";
import { classifySource, campaignCode, creativeCodes, googleConsentKey, googleSessionKey, googleSources, googleMedia, type GoogleSession } from "@/lib/analytics/google-contract";

export function googleAnalyticsSession(): GoogleSession | undefined {
  if (typeof window === "undefined") return;
  const privacy = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (navigator.doNotTrack === "1" || privacy.globalPrivacyControl) return;
  try {
    if (localStorage.getItem(googleConsentKey) !== "granted") return;
    const now = Date.now();
    const old = JSON.parse(sessionStorage.getItem(googleSessionKey) || "null") as (GoogleSession & {last:number}) | null;
    const params = new URLSearchParams(location.search);
    const inbound = classifySource(params.get("utm_source") || "", document.referrer);
    const creative = publicAnalyticsRoute(location.pathname) ? campaignCode(params, inbound.source) : undefined;
    let session: GoogleSession;
    if (old && (!creative || (creative === old.creative && inbound.source === old.source)) && Number.isFinite(old.last) && now >= old.last && now - old.last < 30 * 60 * 1000 &&
        /^\d{1,10}\.\d{10}$/.test(old.client_id) && Number.isSafeInteger(old.session_id) && googleSources.includes(old.source) && googleMedia.includes(old.medium)) {
      session = {client_id:old.client_id,session_id:old.session_id,source:old.source,medium:old.medium,
        ...(old.creative && creativeCodes.includes(old.creative) ? {creative:old.creative} : {})};
    } else {
      const random = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
      const seconds = Math.floor(now / 1000);
      session = {client_id:random+"."+seconds,session_id:seconds,...inbound,...(creative ? {creative} : {})};
    }
    sessionStorage.setItem(googleSessionKey,JSON.stringify({...session,last:now}));
    return session;
  } catch { return; }
}
export function trackGooglePublicEvent(event: AggregateEventName) {
  if (typeof window === "undefined" || !publicAnalyticsRoute(location.pathname)) return;
  const session = googleAnalyticsSession();
  if (!session) return;
  void (async()=>{
    const signal=AbortSignal.timeout(5000);
    await secureFetch("/api/analytics/google",{method:"POST",silent:true,signal,
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({consent:true,event,path:location.pathname,session})});
  })().catch(()=>{});
}
