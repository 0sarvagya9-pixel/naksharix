import { EditorialServiceBanner } from "@/components/home/editorial-service-banner";
import type { Metadata } from "next";
import { seo } from "@/lib/seo";
import { MatchmakingContent } from "@/components/matchmaking-content";
import { RelevantReportDiscovery } from "@/components/relevant-report-discovery";

export const metadata: Metadata = seo({
  title: "Guna Milan Calculator | Kundli Matching Score out of 36",
  description: "Enter two people's birth dates, times and places to calculate their Gun Milan score out of 36. See the eight Ashtakoota factors and the separate Manglik assessment.",
  path: "/matchmaking",
  keywords: ["Kundli Matching", "Gun Milan", "Marriage Compatibility", "Manglik Matching"]
});

export default function MatchmakingPage() {
  return <><EditorialServiceBanner eyebrow="KUNDLI MATCHING"
  headline="Compare two birth charts with the Guna Milan calculator"
  caption="Read the eight Ashtakoota scores together. Manglik is assessed separately from the 36-point total."
  image="/naksharix/editorial-kundli.svg" imageAlt="Original Vedic birth-chart geometry illustration"
  link="/kundli-matching" linkLabel="How the 36-point score works" /><MatchmakingContent /><RelevantReportDiscovery topic="matching" /></>;
}
