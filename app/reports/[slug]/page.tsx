import { ReportReadingGuide } from "@/components/report-reading-guide";
import {getBengaliSample} from "@/lib/reports/bengali-sample";
import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { CheckCircle2, ClipboardList, FileText, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { RazorpayCheckoutButton } from "@/components/razorpay-checkout-button";
import { Section } from "@/components/section";
import { contactHref } from "@/lib/contact-cta";
import { getManualReport, manualReports } from "@/lib/manual-catalogue";
import { normalizeLocale } from "@/lib/i18n";
import { getManualReportCheckout } from "@/lib/reports/checkout-catalogue";
import { getPublishedManualReportOffers } from "@/lib/reports/manual-offerings";
import { seo } from "@/lib/seo";
import { ProductShareActions } from "@/components/shop/product-share-actions";
import { canonicalSeoOrigin } from "@/lib/seo-origin";
import { env } from "@/lib/env";
import { autoReportDeliveryMessage } from "@/lib/reports/automatic-report-input";
import { automaticReportPublicPreview } from "@/lib/reports/public-preview";
import {publicReportRequiredDetails,publicReportSampleAvailable,reportSurfaceCopy} from "@/lib/reports/public-intake";
import { autoReportSlugSet } from "@/lib/reports/automatic-report-input";
import { getActiveAstrologyProviderName } from "@/lib/astrology/provider";


type Params = Promise<{ slug: string }>;
export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return manualReports.map((report) => ({ slug: report.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const report = getManualReport(slug);
  if (!report) return {};
  const checkout = getManualReportCheckout(report.slug);
  const locale=normalizeLocale((await cookies()).get("naksharix-language")?.value);
  const preview = checkout ? automaticReportPublicPreview(report.slug, locale) : null;
  const feeLabel=locale==="hi"?"एक बार का शुल्क":locale==="hinglish"?"Ek baar ki fee":"One-time fee";
  return seo({
    title: `${report.name[locale]} | ${checkout ? checkout.price : "Report enquiry"}`,
    description: preview && checkout ? `${preview.summary} ${feeLabel} ${checkout.price}.` : report.description[locale],
    path: `/reports/${report.slug}`,
    keywords: [report.name[locale], "Naksharix"]
  });
}

export default async function ReportDetailPage({ params }: { params: Params }) {
  const { slug } = await params;
  const report = getManualReport(slug);
  if (!report) notFound();

  const locale = normalizeLocale((await cookies()).get("naksharix-language")?.value);
  const labels = detailLabels(locale),surface=reportSurfaceCopy[locale];
  const checkout = getManualReportCheckout(report.slug);
  const automaticDelivery=Boolean(checkout)&&env.AUTO_REPORT_DELIVERY_ENABLED==="true";
  const bengaliSampleAvailable=Boolean(await getBengaliSample(report.slug));
  const publicPreview = checkout ? automaticReportPublicPreview(report.slug, locale) : null;
  const hasSample = autoReportSlugSet.has(report.slug) && publicReportSampleAvailable(report.slug, getActiveAstrologyProviderName());
  const samplePath = `/reports/${report.slug}/sample${locale === "en" ? "" : "/" + locale}`;
  const publicReportUrl = new URL(`/reports/${report.slug}`, canonicalSeoOrigin(env.NEXT_PUBLIC_APP_URL)).toString();
  const ownerApprovedManualFee=!checkout?(await getPublishedManualReportOffers())[report.slug]:undefined;
  const manualFee=ownerApprovedManualFee?new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(ownerApprovedManualFee.pricePaise/100):null;
  const requestHref = `/report-request/new?plan=PREMIUM&reportSlug=${encodeURIComponent(report.slug)}`;
  const adminBypassHref = `${requestHref}&mode=admin`;
  const checkoutSuccessHref = `${requestHref}&orderId={paymentId}`;

  return (
    <div className="inner-page-shell star-field pb-28 lg:pb-0">
      <Section>
        <div className="inner-section grid gap-8 rounded-3xl border border-[#263957] p-6 md:p-8 lg:grid-cols-[1fr_0.52fr]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em] nx-accent-copy">{report.category}</p>
            <h1 className="mt-3 font-cinzel text-4xl font-black nx-accent-copy sm:text-5xl">{report.name[locale]}</h1>
            <p className="mt-4 max-w-3xl text-lg leading-8 nx-muted-copy">{publicPreview?.summary ?? report.description[locale]}</p>
            {checkout && <p className="mt-4 text-sm leading-6 nx-muted-copy">
              {locale === "hi" ? "ऑर्डर के लिए साइन इन करें। भुगतान से पहले विवरण और एक बार का शुल्क जाँचें।" : locale === "hinglish" ? "Order ke liye sign in karein. Payment se pehle details aur one-time fee check karein." : "Sign in to order. Review your details and the one-time fee before payment."}
            </p>}
            <div id="report-purchase" tabIndex={-1} className="mt-7 flex scroll-mt-28 flex-wrap gap-3">
              {hasSample && <Button asChild variant="outline">
                <a data-report-sample href={samplePath} target="_blank" rel="noopener noreferrer">{surface.sample} ({surface.sampleLanguage})</a>
              </Button>}
              {checkout ? (
                <div className="w-full min-w-0 sm:w-auto sm:min-w-56">
                  <RazorpayCheckoutButton
                    payload={{ purpose: checkout.purpose, reportId: checkout.reportId }}
                    label={`${labels.payAndContinue} ${checkout.price}`}
                    successHref={checkoutSuccessHref}
                    adminBypassHref={adminBypassHref}
                  />
                </div>
              ) : (
                <Button asChild className="bg-[#009b72] text-white hover:bg-[#008766]">
                  <Link href={requestHref}><ClipboardList className="h-4 w-4" />{manualFee ? labels.request+" · "+manualFee : labels.request}</Link>
                </Button>
              )}
              <Button variant="outline" asChild><Link href="/contact">{labels.contactSupport}</Link></Button>
            </div>
          </div>
          <Card className="inner-card h-fit">
            <CardContent className="p-6">
              <FileText className="h-6 w-6 nx-positive-copy" />
              <p className="mt-4 text-sm nx-muted-copy">{labels.price}</p>
              <p className="mt-2 font-cinzel text-3xl font-black nx-accent-copy">{checkout?.price ?? manualFee ?? labels.manualReview}</p>
              <p className="mt-4 text-sm leading-6 nx-muted-copy">{automaticDelivery?autoReportDeliveryMessage(locale):checkout ? labels.paidNote : ownerApprovedManualFee ? "We will confirm the service details and fee before collecting payment." : labels.manualNote}</p>
            </CardContent>
          </Card>
        </div>

        {checkout && <ReportReadingGuide slug={report.slug} locale={locale} />}
        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          <InfoSection title={labels.included} items={publicPreview?.features ?? report.includes[locale]} />
          <InfoSection title={labels.whoShouldRequest} items={publicPreview?[publicPreview.audience]:report.who[locale]} />
          <InfoSection title={labels.requiredDetails} items={checkout?publicReportRequiredDetails(report.slug,locale):report.required[locale]} />
          <InfoSection title={labels.languageOptions} items={labels.languages} />
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
          <Card className="inner-card">
            <CardContent className="p-6">
              <Sparkles className="h-6 w-6 nx-accent-copy" />
              <h2 className="mt-4 font-cinzel text-2xl font-bold nx-accent-copy">{labels.samplePreview}</h2>
              <p className="mt-3 text-sm leading-6 nx-muted-copy">{checkout?surface.sampleDescription:report.preview[locale]}</p>
              {autoReportSlugSet.has(report.slug)&&publicReportSampleAvailable(report.slug,getActiveAstrologyProviderName())?<div className="mt-4 space-y-2"><Button asChild variant="outline"><Link data-report-sample href={`/reports/${report.slug}/sample${locale==="en"?"":"/"+locale}`} target="_blank" rel="noopener noreferrer">{surface.sample} ({surface.sampleLanguage})</Link></Button><p className="text-xs nx-muted-copy">{surface.sampleNote}</p></div>:null}
              {bengaliSampleAvailable?<Button asChild variant="outline" className="mt-2"><Link data-report-sample href={`/reports/${report.slug}/sample/bn`} lang="bn" target="_blank" rel="noopener noreferrer">বাংলা খসড়ার নমুনা (PDF)</Link></Button>:null}
            </CardContent>
          </Card>
          <Card className="inner-card">
            <CardContent className="p-6">
              <ShieldCheck className="h-6 w-6 nx-positive-copy" />
              <h2 className="mt-4 font-cinzel text-2xl font-bold nx-accent-copy">{labels.deliveryProcess}</h2>
              <ol className="mt-4 grid gap-3 text-sm nx-copy">
                {(automaticDelivery?[...labels.paidSteps.slice(0,3),autoReportDeliveryMessage(locale),surface.track]:checkout ? labels.paidSteps : labels.manualSteps).map((step, index) => (
                  <li key={step} className="rounded-lg border border-[#263957] nx-subtle-surface p-3"><span className="mr-2 nx-accent-copy">{index + 1}.</span>{step}</li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        <Card className="inner-card mt-10">
          <CardContent className="p-6">
            <h2 className="font-cinzel text-2xl font-bold nx-accent-copy">{labels.disclaimer}</h2>
            <p className="mt-3 text-sm leading-6 nx-muted-copy">{labels.disclaimerCopy}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {checkout ? (
                <div className="w-full min-w-0 sm:w-auto sm:min-w-56">
                  <RazorpayCheckoutButton
                    payload={{ purpose: checkout.purpose, reportId: checkout.reportId }}
                    label={`${labels.payAndContinue} ${checkout.price}`}
                    successHref={checkoutSuccessHref}
                    adminBypassHref={adminBypassHref}
                  />
                </div>
              ) : (
                <Button asChild className="bg-[#009b72] text-white hover:bg-[#008766]">
                  <Link href={requestHref}><ClipboardList className="h-4 w-4" />{manualFee ? labels.request+" · "+manualFee : labels.request}</Link>
                </Button>
              )}
              <Button variant="outline" asChild><a href={contactHref()}>{labels.emailSupport}</a></Button>
            </div>
          </CardContent>
        </Card>
        <aside className="mt-10 rounded-2xl border border-[#ddc19b] nx-surface-panel p-5 nx-copy" aria-label={surface.guidance}>
          <h2 className="font-cinzel text-xl font-bold">{surface.buying}</h2>
          <p className="mt-2 text-sm leading-7">{surface.buyingDescription}</p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
            <Link href="/blog/personalized-astrology-report-delivery-guide" className="underline underline-offset-4">{surface.deliveryGuide}</Link>
            <Link href="/refund-policy" className="underline underline-offset-4">{surface.refund}</Link>
            <Link href="/reports" className="underline underline-offset-4">{surface.compare}</Link>
          </div>
          <ProductShareActions name={report.name[locale]} productUrl={publicReportUrl} kind="report" />
        </aside>
      </Section>
      {checkout?<div data-report-mobile-action className="sticky bottom-0 z-20 border-t border-[#e4cbaa] nx-surface-panel px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] nx-copy lg:hidden"><div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3"><div className="min-w-0"><p className="text-xs">{locale==="hi"?"एक बार का शुल्क":locale==="hinglish"?"One-time fee":"One-time fee"}</p><p className="font-bold">{checkout.price}</p></div><Button asChild className="h-auto min-h-10 max-w-full whitespace-normal py-2 text-center"><a href="#report-purchase">{locale==="hi"?"विवरण और खरीद":locale==="hinglish"?"Details aur purchase":"Review & continue"}</a></Button></div></div>:null}
    </div>
  );
}

function InfoSection({ title, items }: { title: string; items: string[] }) {
  return (
    <Card className="inner-card">
      <CardContent className="p-6">
        <h2 className="font-cinzel text-2xl font-bold nx-accent-copy">{title}</h2>
        <ul className="mt-4 grid gap-3 text-sm nx-copy">
          {items.map((item) => <li key={item} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 nx-positive-copy" />{item}</li>)}
        </ul>
      </CardContent>
    </Card>
  );
}

function detailLabels(locale: "en" | "hi" | "hinglish") {
  if (locale === "hi") {
    return {
      request: "Review request submit करें",
      payAndContinue: "विवरण जाँचें",
      contactSupport: "सपोर्ट से संपर्क करें",
      emailSupport: "ईमेल सपोर्ट",
      price: "Report fee",
      manualReview: "Manual review",
      paidNote: "पहले जन्म विवरण सुरक्षित फ़ॉर्म में जाँचें। पुष्टि के बाद ही सूचीबद्ध शुल्क का भुगतान करें।",
      manualNote: "इस specialist report के लिए payment claim नहीं किया जाता। Request DB में pending review के रूप में save होगी।",
      included: "क्या शामिल है",
      whoShouldRequest: "किसे request करनी चाहिए",
      requiredDetails: "आवश्यक विवरण",
      languageOptions: "भाषा विकल्प",
      languages: ["English", "Hindi", "Hinglish"],
      samplePreview: "Report format",
      deliveryProcess: "Delivery process",
      paidSteps: ["सटीक जन्म विवरण सुरक्षित फ़ॉर्म में भरें और जाँचें", "जाँच सफल होने पर सूचीबद्ध शुल्क का सुरक्षित भुगतान करें", "सर्वर भुगतान की पुष्टि और हस्ताक्षर की जाँच करेगा", "भुगतान के बाद अनुरोध समीक्षा में जाएगा", "वास्तविक PDF तैयार होने पर ही डाउनलोड उपलब्ध होगा"],
      manualSteps: ["Secure form में accurate birth details submit करें", "Request pending review status के साथ save होगी", "Admin scope और fee confirm करेगा", "कोई unsupported payment या delivery confirmation नहीं दिखाई जाएगी", "Download केवल actual generated PDF पर दिखेगा"],
      disclaimer: "अस्वीकरण",
      disclaimerCopy: "ज्योतिष रिपोर्ट चिंतनात्मक मार्गदर्शन के साधन हैं। ये परिणामों की गारंटी नहीं देतीं और चिकित्सा, कानूनी, वित्तीय या पेशेवर सलाह का विकल्प नहीं हैं।"
    };
  }

  if (locale === "hinglish") {
    return {
      request: "Submit Review Request",
      payAndContinue: "Validate details",
      contactSupport: "Contact Support",
      emailSupport: "Email Support",
      price: "Report fee",
      manualReview: "Manual review",
      paidNote: "Pehle secure form mein birth details validate karein. Validation ke baad hi listed fee ka payment karein.",
      manualNote: "Is specialist report ke liye payment claim nahi hota. Request DB me pending review ke roop me save hogi.",
      included: "What is included",
      whoShouldRequest: "Who should request this report",
      requiredDetails: "Required details",
      languageOptions: "Language options",
      languages: ["English", "Hindi", "Hinglish"],
      samplePreview: "Report format",
      deliveryProcess: "Delivery process",
      paidSteps: ["Accurate birth details secure form mein fill aur validate karein", "Validation ke baad listed fee ka secure payment karein", "Server payment capture aur signature verify karega", "Paid request review queue mein jayegi", "Download sirf actual generated PDF par dikhega"],
      manualSteps: ["Secure form me accurate birth details submit karein", "Request pending review status ke saath save hogi", "Admin scope aur fee confirm karega", "Koi unsupported payment ya delivery confirmation nahi dikhaya jayega", "Download sirf actual generated PDF par dikhega"],
      disclaimer: "Disclaimer",
      disclaimerCopy: "Astrology reports reflective guidance tools hain. Ye guaranteed outcomes nahi deti aur medical, legal, financial ya professional advice ka replacement nahi hain."
    };
  }

  return {
    request: "Submit Review Request",
    payAndContinue: "Validate details",
    contactSupport: "Contact Support",
    emailSupport: "Email Support",
    price: "Report fee",
    manualReview: "Manual review",
    paidNote: "Validate your birth details first. Pay the listed fee only after validation succeeds.",
    manualNote: "Send your request and our team will confirm the next steps.",
    included: "What is included",
    whoShouldRequest: "Who should request this report",
    requiredDetails: "Required details",
    languageOptions: "Language options",
    languages: ["English", "Hindi", "Hinglish"],
    samplePreview: "Report format",
    deliveryProcess: "Delivery process",
    paidSteps: ["Enter and validate accurate birth details through the secure form", "After validation, pay the listed fee through secure Razorpay checkout", "The server verifies the payment capture and signature", "The request enters review with paid status", "Download appears only when an actual generated PDF exists"],
    manualSteps: ["Submit accurate birth details through the secure form", "The request is saved with pending-review status", "An administrator confirms scope and fee", "No unsupported payment or delivery confirmation is displayed", "Download appears only when an actual generated PDF exists"],
    disclaimer: "Disclaimer",
    disclaimerCopy: "Astrology reports are reflective guidance tools. They do not guarantee outcomes and should not replace medical, legal, financial, or professional advice."
  };
}
