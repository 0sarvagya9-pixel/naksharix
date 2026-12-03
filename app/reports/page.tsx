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
  description: "Explore detailed astrology reports including Kundli, match making, numerology, Lo Shu, career, wealth, love, Sade Sati, Manglik, and transit reports from Naksharix.",
  path: "/reports",
  keywords: ["Premium Astrology Reports", "Kundli Report", "Match Making Report", "Numerology Report", "Lo Shu Report"]
});

export const dynamic="force-dynamic";
export default async function ReportsPage() {
  const [manualOfferings,packages]=await Promise.all([getPublishedManualReportOffers(),availablePackageOffers()]);
  return <><EditorialServiceBanner eyebrow="HOME / ASTROLOGY REPORTS"
    headline="Premium Astrology Reports"
    caption="Explore available traditional chart, matching and numerology report topics. Availability and any applicable pricing are shown in the report workflow."
    image="/naksharix/editorial-reports.svg" imageAlt="Illustrated birth-chart report"
    link="/kundli" linkLabel="Begin with a free Kundli" />
    <div className="mx-auto max-w-6xl px-5 py-4 text-sm text-[#573d48]">
      Before choosing a personalized report, <Link href="/blog/personalized-astrology-report-delivery-guide" className="font-semibold underline underline-offset-4">read how birth details, PDF generation and secure delivery work</Link>.
    </div>
    {packages.length?<div className="mx-auto max-w-6xl px-5 py-4 text-sm"><Link href="/digital-packages" className="font-semibold underline">Explore report packages, business-name reports and digital workbooks</Link></div>:null}
    <ReportsContent manualOfferings={manualOfferings} automaticDelivery={env.AUTO_REPORT_DELIVERY_ENABLED==="true"}/><PublicReadingGuide topic="reports" />
    <section className="mx-auto max-w-6xl px-5 pb-8 text-sm text-[#573d48]" aria-label="Educational collaboration"><p>Publish useful wedding or astrology education? <Link href="/partnerships" className="font-semibold underline underline-offset-4">Explore an optional editorial collaboration</Link>.</p></section></>;
}
