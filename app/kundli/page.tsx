import { requestPublicCopy } from "@/lib/localization/request-public-copy";
import { EditorialServiceBanner } from "@/components/home/editorial-service-banner";
import { KundliForm } from "@/components/kundli-form";
import { KundliChartPreview } from "@/components/kundli/kundli-chart-preview";
import { RelevantReportDiscovery } from "@/components/relevant-report-discovery";
import { Section } from "@/components/section";
import Link from "next/link";
import type { Metadata } from "next";
import { seo } from "@/lib/seo";

export const metadata: Metadata = seo({
  title: "Free Kundli Online | Janam Kundali & Vedic Birth Chart",
  description: "Generate your Janam Kundali for free. To calculate a Kundli by date of birth, enter the local birth time and birthplace as well. Explore Lagna, planetary positions and Dasha.",
  path: "/kundli",
  keywords: ["Kundli", "Kundli Generator", "Birth Chart", "Manglik Analysis", "Dasha"]
});

export default async function KundliPage() {
  const {tx}=await requestPublicCopy();
  return (
    <div className="inner-page-shell star-field">
      <EditorialServiceBanner eyebrow={tx("HOME / BIRTH CHART")} headline={tx("Free Kundli Generator")} caption={tx("Generate your Janam Kundali free of charge. If you choose a separate report, check what it includes and any price shown before ordering.")} image="/naksharix/editorial-kundli.svg" imageAlt={tx("Original Vedic birth-chart grid illustration")} link="#birth-chart-form" linkLabel={tx("Create your free Kundli")} />
      <Section first>
        <h1 className="nx-gallery-kundli-inner-title font-cinzel text-3xl font-black text-[#14233a]">{tx("Kundli Generator")}</h1>
        <p className="nx-gallery-kundli-help mt-3 max-w-3xl text-sm leading-6">{tx("Enter your birth date, exact time and birthplace to explore a traditional Vedic birth chart. The calculations and interpretations depend on the supplied details and method.")}</p>
        <p className="nx-gallery-kundli-help mt-3 max-w-3xl text-sm leading-6">{tx("New to Lagna, Rashi, Nakshatra or Dasha?")} <Link href="/learn/kundli-explained" className="underline underline-offset-4">{tx("Read the free Kundli explanation")}</Link> {tx("before interpreting a chart.")}</p>
        <p className="mt-2 max-w-3xl text-sm leading-6">
          {tx("Without a reliable birth time, the ascendant and houses may be uncertain. Do not guess the time.")}
          {" "}<Link href="/hi/free-kundli" hrefLang="hi" lang="hi" className="font-semibold underline">हिंदी में कुंडली बनाएं</Link>
        </p>
        <div id="birth-chart-form" className="nx-gallery-kundli-grid mt-8 scroll-mt-28">
          <div className="nx-gallery-kundli-form"><KundliForm /></div>
          <KundliChartPreview
            eyebrow={tx("Traditional North Indian template")}
            title={tx("Your Kundli, at a glance")}
          />
        </div>
      </Section>
      <RelevantReportDiscovery topic="kundli" />
    </div>
  );
}
