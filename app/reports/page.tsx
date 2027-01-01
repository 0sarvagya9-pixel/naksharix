import { CompareReports } from "@/components/report-reading-guide";
import {requestPublicCopy} from "@/lib/localization/request-public-copy";
import type { Metadata } from "next";
import { PublicReadingGuide } from "@/components/public-reading-guide";
import Link from "next/link";
import { seo } from "@/lib/seo";
import { env } from "@/lib/env";
import { ReportsContent } from "@/components/reports-content";
import { EditorialServiceBanner } from "@/components/home/editorial-service-banner";
import { getPublishedManualReportOffers } from "@/lib/reports/manual-offerings";
import {availablePackageOffers} from "@/lib/digital-packages/ledger";

export const metadata: Metadata = seo({
  title: "Premium Astrology Reports | Kundli, Match Making, Numerology & Career Reports",
  description: "Compare premium reports for Kundli, chart matching, numerology, Lo Shu and planetary transits. Check each report’s scope and availability before ordering.",
  path: "/reports",
  keywords: ["Premium Astrology Reports", "Kundli Report", "Match Making Report", "Numerology Report", "Lo Shu Report"]
});

export const dynamic="force-dynamic";
export default async function ReportsPage() {
  const {tx}=await requestPublicCopy();
  const [manualOfferings,packages]=await Promise.all([getPublishedManualReportOffers(),availablePackageOffers()]);
  return <><EditorialServiceBanner eyebrow={tx("HOME / ASTROLOGY REPORTS")}
    headline={tx("Premium Astrology Reports")}
    caption={tx("Explore available traditional chart, matching and numerology report topics. Availability and any applicable pricing are shown in the report workflow.")}
    image="/naksharix/editorial-reports.svg" imageAlt={tx("Illustrated birth-chart report")}
    link="/kundli" linkLabel={tx("Begin with a free Kundli")} />
    <p className="mx-auto max-w-6xl px-5 py-4 text-sm text-[#573d48]">
      {tx("Before choosing a personalized horoscope report,")} <Link href="/blog/personalized-astrology-report-delivery-guide" className="font-semibold underline underline-offset-4">{tx("read how birth details, PDF generation and secure delivery work")}</Link>.
    </p>
    {packages.length?<div className="mx-auto max-w-6xl px-5 py-4 text-sm"><Link href="/digital-packages" className="font-semibold underline">{tx("Explore report packages, business-name reports and digital workbooks")}</Link></div>:null}
    <p className="mx-auto max-w-6xl px-5 py-3 text-sm text-[#573d48]">
      <Link href="/reports/premium-kundli" className="font-semibold underline underline-offset-4">{tx("View the Premium Kundli report")}</Link>{" "}
      {tx("to compare its individual birth-chart coverage with the free Kundli calculator.")}
    </p>
    <CompareReports ids={["premium-kundli","couple-kundli","yearly-horoscope-report"]}>
      <h2 className="text-xl font-bold">Which report fits your question?</h2>
      <p className="mt-2">Start with a <Link href="/kundli" className="underline">free birth chart</Link> for one person or <Link href="/matchmaking" className="underline">free matching</Link> for two. For a personal timeline, compare the year ahead with the <Link className="underline" href="/yearly-horoscope">free sign guide</Link>.</p>
    </CompareReports>
    <ReportsContent manualOfferings={manualOfferings} automaticDelivery={env.AUTO_REPORT_DELIVERY_ENABLED==="true"}/>
    <p className="mx-auto max-w-6xl px-5 py-3 text-sm text-[#573d48]" lang="en">
      <Link className="font-semibold underline underline-offset-4" href="/pricing">Compare free tools and paid services</Link>
    </p>
    <PublicReadingGuide topic="reports" />
    <section className="mx-auto max-w-6xl px-5 pb-8 text-sm text-[#573d48]" aria-label={tx("Educational collaboration")}><p>{tx("Publish useful wedding or astrology education?")} <Link href="/partnerships" className="font-semibold underline underline-offset-4">{tx("Explore an optional editorial collaboration")}</Link>.</p></section></>;
}
