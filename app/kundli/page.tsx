import { requestPublicCopy } from "@/lib/localization/request-public-copy";
import { EditorialServiceBanner } from "@/components/home/editorial-service-banner";
import { KundliForm } from "@/components/kundli-form";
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
      <EditorialServiceBanner eyebrow={tx("HOME / BIRTH CHART")} headline={tx("Free Kundli Generator")} caption={tx("Generate your Janam Kundali free of charge. If you choose a separate report, check what it includes and any price shown before ordering.")} image="/naksharix/editorial-kundli.svg" imageAlt={tx("Original Vedic birth-chart grid illustration")} link="/panchang" linkLabel={tx("Explore the Panchang")} />
      <Section first>
        <h1 className="nx-gallery-kundli-inner-title font-cinzel text-3xl font-black text-[#14233a]">{tx("Kundli Generator")}</h1>
        <p className="nx-gallery-kundli-help sr-only">{tx("Enter your birth date, exact time and birthplace to explore a traditional Vedic birth chart. The calculations and interpretations depend on the supplied details and method.")}</p>
        <p className="nx-gallery-kundli-help sr-only">{tx("New to Lagna, Rashi, Nakshatra or Dasha?")} <Link href="/learn/kundli-explained" className="underline underline-offset-4">{tx("Read the free Kundli explanation")}</Link> {tx("before interpreting a chart.")}</p>
        <div className="nx-gallery-kundli-grid mt-8">
          <div className="nx-gallery-kundli-form"><KundliForm /></div>
          <aside className="nx-gallery-kundli-preview" aria-label={tx("Traditional chart preview before calculation")}>
            <p className="nx-gallery-kundli-eyebrow">{tx("Traditional chart preview")}</p>
            <h2>{tx("Your Kundli, at a glance")}</h2>
            <div className="nx-gallery-chart-placeholder">
              <svg viewBox="0 0 320 320" role="img" aria-label={tx("Decorative diamond-grid Vedic chart placeholder, not a calculated result")}>
                <rect x="12" y="12" width="296" height="296" rx="3" fill="#fffbf2" stroke="#bd9754" strokeWidth="2" />
                <path d="M160 12 L308 160 L160 308 L12 160 Z M12 12 L308 308 M308 12 L12 308"
                  fill="none" stroke="#b88a58" strokeWidth="1.7" />
                <text x="160" y="174" textAnchor="middle" fill="#be9b59" fontSize="29" fontWeight="700">ॐ</text>
              </svg>
              <p>{tx("Birth chart appears after you submit your actual details")}</p>
            </div>
            <div className="nx-gallery-kundli-mini">
              <div><strong>↗</strong><small>{tx("Ascendant")}</small></div>
              <div><strong>☼</strong><small>{tx("Planets")}</small></div>
              <div><strong>▧</strong><small>{tx("Houses")}</small></div>
            </div>
          </aside>
        </div>
      </Section>
      <RelevantReportDiscovery topic="kundli" />
    </div>
  );
}
