import { TarotServiceHeader, TarotSpreadGuide } from "@/components/tarot-spread-guide";
import type { Metadata } from "next";
import { PublicReadingGuide } from "@/components/public-reading-guide";
import { seo } from "@/lib/seo";
import { TarotPageContent } from "@/components/tarot-page-content";
import { RelevantReportDiscovery } from "@/components/relevant-report-discovery";

export const metadata: Metadata = seo({
  title: "Free Online Tarot Reading | Three-Card, Love & Career",
  description: "Choose a Past, Present and Future, Love Clarity, or Career Path spread. Draw three cards from the Major Arcana and read a reflection for your question.",
  path: "/tarot",
  keywords: ["three-card tarot reading", "love tarot spread", "career tarot spread", "Major Arcana"]
});

export default function TarotPage() {
  return (
    <>
      <TarotServiceHeader />
      <TarotPageContent />
      <TarotSpreadGuide />
      <RelevantReportDiscovery topic="tarot" /><PublicReadingGuide topic="tarot" />
    </>
  );
}
