import { EditorialServiceBanner } from "@/components/home/editorial-service-banner";
import type { Metadata } from "next";
import { seo } from "@/lib/seo";
import { NumerologyContent } from "@/components/numerology-content";
import { RelevantReportDiscovery } from "@/components/relevant-report-discovery";
import { PublicReadingGuide } from "@/components/public-reading-guide";

export const metadata: Metadata = seo({
  title: "Numerology Reading | Life Path, Name Number and Lo Shu",
  description: "Explore a free numerology reading using your recorded birth date and name. Compare Life Path, Name Number and Lo Shu methods before choosing an optional report.",
  path: "/numerology",
  keywords: ["Numerology", "Life Path Number", "Destiny Number", "Name Numerology"]
});

export default function NumerologyPage() {
  return <><EditorialServiceBanner eyebrow="NUMEROLOGY"
    headline="Explore the language of numbers"
    caption="Discover traditional number symbolism and use the calculators with clear assumptions."
    image="/naksharix/editorial-reports.svg" imageAlt="Original illustrated numerology and chart report"
    link="/free-calculators/destiny-number-calculator" linkLabel="Try a free number calculator" /><NumerologyContent /><PublicReadingGuide topic="numerology" /><RelevantReportDiscovery topic="numerology" /></>;
}
