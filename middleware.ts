import { NextRequest, NextResponse } from "next/server";
import { kundliGuideLanguages, isIndexableKundliGuideLanguage } from "@/lib/kundli-guide-routes";
import { languagePreviewEnabled } from "@/lib/localization/preview-availability";

import { publicBrandBinding } from "@/lib/business-integrations/white-label/host-binding";

const protectedPrefixes = ["/ai-membership","/expert-services","/learn/paid-course","/digital-packages","/business-workspace","/dashboard", "/admin", "/astrologer", "/profile", "/my-readings", "/saved-reports"];
const authJsCookieNames = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
  "next-auth.session-token",
  "__Secure-next-auth.session-token"
];
const csrfCookieName = "naksharix_csrf";
const csrfHeaderName = "x-csrf-token";
const csrfExemptApiPrefixes = [
  "/api/payments/razorpay/webhook",
  "/api/numerology",
  "/api/auth/callback/",
  "/api/auth/signin",
  "/api/auth/signout",
  "/api/auth/session",
  "/api/auth/csrf",
  "/api/auth/providers",
  "/api/auth/error",
  "/api/auth/verify-request",
  "/api/mobile/auth/start",
  "/api/mobile/auth/poll",
  "/api/mobile/auth/logout",
  "/api/mobile/account"
];

function getLegacyAuthCookieName() {
  return process.env.NODE_ENV === "production" ? "__Host-naksharix_session" : "naksharix_session";
}

function isProtectedPath(pathname: string) {
  return protectedPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function hasAuthCookie(request: NextRequest) {
  if (request.cookies.get(getLegacyAuthCookieName())?.value) return true;
  return authJsCookieNames.some((name) => Boolean(request.cookies.get(name)?.value));
}

function requiresCsrf(request: NextRequest) {
  if (!request.nextUrl.pathname.startsWith("/api/")) return false;
  if (["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase())) return false;
  // Exact server-to-server endpoint; its own bearer-key validation is mandatory.
  if(request.nextUrl.pathname==="/api/partner/v1/calculate"&&request.method==="POST")return false;
  // Exact public publisher endpoint: short-lived signed grant, exact origin, no cookies.
  if(request.nextUrl.pathname==="/api/partner/v1/widget"&&request.method==="POST")return false;
  return !csrfExemptApiPrefixes.some((prefix) => request.nextUrl.pathname === prefix || request.nextUrl.pathname.startsWith(prefix));
}

function hasValidCsrf(request: NextRequest) {
  const cookieToken = request.cookies.get(csrfCookieName)?.value ?? "";
  const headerToken = request.headers.get(csrfHeaderName) ?? "";
  if (!cookieToken || !headerToken || cookieToken.length !== headerToken.length) return false;
  let mismatch = 0;
  for (let index = 0; index < cookieToken.length; index += 1) {
    mismatch |= cookieToken.charCodeAt(index) ^ headerToken.charCodeAt(index);
  }
  return mismatch === 0;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/api/partner-site" || pathname === "/api/partner-site/") {
    return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  }
  const binding = publicBrandBinding(request.headers.get("host"));
  if (binding) {
    if (pathname !== "/" || !binding.profileId || !["GET", "HEAD"].includes(request.method)) {
      return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
    }
    // The app's relative beforeFiles rewrite consumes this server-set header.
    return NextResponse.next({ request: { headers: new Headers({ "x-naksharix-public-site": binding.hostname }) } });
  }
  if (pathname === "/" && request.headers.has("x-naksharix-public-site")) {
    const headers = new Headers(request.headers);
    headers.delete("x-naksharix-public-site");
    return NextResponse.next({ request: { headers } });
  }

  // Reject ambiguous public GET query parameters before Next's route parser
  // collapses them. Preserve the separately qualified calculation consumer.
  if (request.method === "GET" && (pathname === "/api/mobile/horoscope" || pathname === "/api/mobile/horoscope/")) {
    const keys = [...request.nextUrl.searchParams.keys()];
    if (new Set(keys).size !== keys.length) {
      return NextResponse.json({ error: "Select a valid zodiac sign and period." }, {
        status: 422, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
      });
    }
  }

  // These Hindi editorial article routes currently exist only in the regional preview.
  if (/^\/hi\/blog\/[^/]+\/?$/.test(pathname) && !languagePreviewEnabled()) {
    return new NextResponse(
      '<!doctype html><html lang="hi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>लेख उपलब्ध नहीं है | Naksharix</title><main><h1>लेख उपलब्ध नहीं है</h1><p><a href="/hi">हिंदी मुख्य पृष्ठ</a></p><p lang="en"><a href="/blog">Read the English articles</a></p></main></html>',
      { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
    );
  }

  // A streamed App Router 404 may otherwise send the homepage shell with HTTP 200.
  const guideLocale = /^\/([^/]+)\/learn\/kundli-explained\/?$/.exec(pathname)?.[1];
  if (guideLocale && (guideLocale === "en" || !kundliGuideLanguages.some(code => code === guideLocale) ||
      (!isIndexableKundliGuideLanguage(guideLocale) && !languagePreviewEnabled()))) {
    return new NextResponse(
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found | Naksharix</title><main><h1>Page not found</h1><p><a href="/learn/kundli-explained">Read the English Kundli guide</a></p><p lang="hi"><a href="/hi/learn/kundli-explained">कुंडली को समझें</a></p></main></html>',
      { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
    );
  }

  // A legacy public application URL must never render the private portal layout.
  // All professional account creation uses the existing verified signup flow.
  if (pathname === "/astrologer/onboarding" || pathname === "/astrologer/onboarding/") {
    const applicationUrl = new URL("/signup", request.url);
    applicationUrl.searchParams.set("role", "professional");
    applicationUrl.searchParams.set("redirectTo", "/astrologer/profile");
    return NextResponse.redirect(applicationUrl, 307);
  }

  if (requiresCsrf(request) && !hasValidCsrf(request)) {
    return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }

  if (!isProtectedPath(pathname)) {
    const languageMatch = pathname.match(/^\/(hi|mr|bn|es|fr)(?:\/|$)/);
    if (languageMatch) {
      const requestHeaders = new Headers(request.headers);
      requestHeaders.set("x-naksharix-route-locale", languageMatch[1]);
      return NextResponse.next({ request: { headers: requestHeaders } });
    }
    return NextResponse.next();
  }

  if (!hasAuthCookie(request)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/api/:path*",
    "/ai-membership/:path*",
    "/expert-services/:path*",
    "/learn/paid-course/:path*",
    "/digital-packages/:path*",
    "/business-workspace/:path*",
    "/dashboard/:path*",
    "/admin/:path*",
    "/astrologer/:path*",
    "/profile/:path*",
    "/my-readings/:path*",
    "/saved-reports/:path*",
    "/:language/learn/kundli-explained",
    "/hi/:path*",
    "/mr/:path*",
    "/bn/:path*",
    "/es/:path*",
    "/fr/:path*",
    { source: "/:path*", has: [{ type: "host", value: "(?!(?:www\\.)?naksharix\\.com$).+" }] }
  ]
};
