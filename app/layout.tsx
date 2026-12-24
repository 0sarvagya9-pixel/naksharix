import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { Cinzel, Cinzel_Decorative, Inter, Poppins } from "next/font/google";
import "@/app/globals.css";
import "@/app/accessibility-overrides.css";
import "@/app/editorial-home.css";
import "@/app/reference-redesign.css";
import "@/app/premium-ux-20261027.css";
import "@/app/royal-vedic-heritage.css";
import "@/app/home-reference-fidelity.css";
import "@/app/approved-gallery-theme.css";
import "@/app/approved-gallery-inner.css";
import "@/app/site-notifications.css";
import "@/app/royal-zodiac-horoscope.css";
import "@/app/cosmic-visual-experience.css";
import { env, validateProductionEnv } from "@/lib/env";
import { MainNav } from "@/components/main-nav";
import { Footer } from "@/components/footer";
import { AnalyticsPreferences } from "@/components/analytics-preferences";
import { googleAnalyticsEnabled } from "@/lib/analytics/google";
import { PwaRegister } from "@/components/pwa-register";
import { SchemaMarkup } from "@/components/schema-markup";
import { LanguageProvider } from "@/components/language-provider";
import { SiteNotificationCenter } from "@/components/ui/site-notification-center";
import { AskAiAstroWidget } from "@/components/ask-ai-astro-widget";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";
import { canonicalSeoOrigin } from "@/lib/seo-origin";
import { resolveRegionalLanguage, existingLocale } from "@/lib/global-languages.mjs";
import { languagePreviewEnabled, corePreviewCodes, resolveCoreLanguagePreview } from "@/lib/localization/preview";
import { requiredMessages } from "@/lib/i18n";
import { createPublicCopy, selectPublicCopyPacks } from "@/lib/localization/public-copy";
import { buildPreviewUiDictionary } from "@/lib/preview-ui-dictionary";
import { buildReviewedCheckoutCopy } from "@/lib/preview-checkout-copy";
import { initialFestivalFragmentGuard } from "@/lib/navigation/initial-festival-fragment.mjs";

if (process.env.VERCEL_ENV === "production") validateProductionEnv();

const cinzel = Cinzel({ subsets: ["latin"], variable: "--font-cinzel", display: "swap" });
const cinzelDecorative = Cinzel_Decorative({ subsets: ["latin"], weight: ["400", "700", "900"], variable: "--font-cinzel-decorative", display: "swap", preload: false });
const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-poppins", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  ...seo({
    title: "Naksharix - Vedic Astrology Tools, Reports and Consultations",
    description: "Use Naksharix for Kundli, Panchang, horoscope, numerology, tarot, saved digital reports, verified premium access, and astrologer consultation booking.",
    path: "/",
    keywords: ["Vedic Astrology", "Daily Horoscope", "Kundli Matching", "Astrology Consultations"]
  }),
  // Never inherit the homepage canonical on child routes without their own metadata.
  alternates: {},
  metadataBase: new URL(canonicalSeoOrigin(env.NEXT_PUBLIC_APP_URL)),
  title: {
    default: "Naksharix - Vedic Astrology Tools, Reports and Consultations",
    template: `%s | ${env.NEXT_PUBLIC_APP_NAME}`
  },
  applicationName: "Naksharix",
  authors: [{ name: "Naksharix" }],
  creator: "Naksharix",
  publisher: "Naksharix",
  manifest: "/manifest.json",
  // Use the approved header brand mark, not the retired generic moon icon.
  icons: { icon: [{ url: "/brand-icon-v1.png", sizes: "96x96", type: "image/png" }], apple: "/icons/icon-192.svg" },
  verification: env.GOOGLE_SITE_VERIFICATION ? { google: env.GOOGLE_SITE_VERIFICATION } : undefined
};

export const viewport: Viewport = {
  themeColor: "#fff8ee",
  width: "device-width",
  initialScale: 1
};

import { AppBackgroundScene } from "@/components/background/app-background-scene";
import { CosmicExperienceEnhancer } from "@/components/visual/cosmic-experience-enhancer";
import { PremiumGlassShell } from "@/components/layout/premium-glass-shell";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [cookieStore, requestHeaders] = await Promise.all([cookies(), headers()]);
  // Dedicated published routes win over location and saved preferences. Country and
  // region are only hints from the hosting platform; never infer a birth location.
  const requestedLanguage = requestHeaders.get("x-naksharix-route-locale");
  const routeLanguage = ["hi", "mr", "bn", "es", "fr"].includes(requestedLanguage ?? "") ? requestedLanguage! : undefined;
  const recommendation = resolveRegionalLanguage({
    route: routeLanguage,
    saved: cookieStore.get("naksharix-language")?.value,
    acceptLanguage: requestHeaders.get("accept-language"),
    country: requestHeaders.get("x-vercel-ip-country"),
    region: requestHeaders.get("x-vercel-ip-country-region"),
  });
  const documentLanguage = routeLanguage ?? "en";
  const routeLocale = routeLanguage ? existingLocale(routeLanguage) : undefined;
  const initialLocale = recommendation.active;
  const previewEnabled=languagePreviewEnabled();
  const previewPreference=cookieStore.get("naksharix-preview-language")?.value;
  const {preview,manual:previewManualPreference}=resolveCoreLanguagePreview({enabled:previewEnabled,dedicated:Boolean(routeLanguage),savedPreview:previewPreference,suggested:recommendation.suggested,hasPreference:recommendation.hasPreference});
  const previewForClient=preview?{...preview,reviewedCheckoutCopy:buildReviewedCheckoutCopy(preview,previewEnabled&&!routeLanguage)}:undefined;
  const previewRequiredMessage = preview ? createPublicCopy(initialLocale, preview, previewEnabled).tx(requiredMessages.en) : undefined;
  const mayBeSignedIn = [
    "__Host-naksharix_session", "naksharix_session",
    "authjs.session-token", "__Secure-authjs.session-token",
    "next-auth.session-token", "__Secure-next-auth.session-token",
  ].some(name => Boolean(cookieStore.get(name)?.value));
  // The editorial English page contains English source text even when parts of
  // the shell use a legacy translated dictionary. Do not mislabel its content.
  const htmlLang = documentLanguage;

  return (
    <html lang={htmlLang} suppressHydrationWarning>
      <head><script id="initial-festival-fragment" dangerouslySetInnerHTML={{ __html: initialFestivalFragmentGuard }} /></head>
      <body className={cn("naksh-page-bg font-sans", cinzel.variable, cinzelDecorative.variable, poppins.variable, inter.variable)}>
        <a href="#main-content" className="sr-only fixed left-4 top-4 z-[9999] rounded-lg bg-white px-4 py-3 font-semibold text-[#72273a] shadow-lg focus:not-sr-only focus:outline focus:outline-2 focus:outline-offset-2">Skip to main content</a>
        <LanguageProvider initialLocale={initialLocale} routeLocale={routeLocale} documentLanguage={documentLanguage} recommendation={recommendation} mayBeSignedIn={mayBeSignedIn} previewEnabled={previewEnabled&&!routeLanguage} previewCodes={previewEnabled&&!routeLanguage?corePreviewCodes():[]} preview={previewForClient} previewManualPreference={previewManualPreference} previewDictionary={buildPreviewUiDictionary(preview,previewEnabled&&!routeLanguage)} previewRequiredMessage={previewRequiredMessage} publicCopyPacks={selectPublicCopyPacks(preview,previewEnabled&&!routeLanguage)}>
          <AppBackgroundScene />
          <CosmicExperienceEnhancer />
          <PremiumGlassShell>
            <MainNav />
            <main id="main-content" tabIndex={-1} className="flex-grow">
              {children}
            </main>
            <Footer />
            <AnalyticsPreferences googleEnabled={googleAnalyticsEnabled()} />
          </PremiumGlassShell>
          <SiteNotificationCenter />
          <AskAiAstroWidget />
          <PwaRegister />
        </LanguageProvider>
        <SchemaMarkup />
      </body>
    </html>
  );
}
