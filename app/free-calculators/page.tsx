import { requestPublicCopy } from "@/lib/localization/request-public-copy";
import { EditorialServiceBanner } from "@/components/home/editorial-service-banner";
import type { Metadata } from "next";
import { FreeCalculatorsContent } from "@/components/free-calculators-content";
import { seo } from "@/lib/seo";

export const metadata: Metadata = seo({
  title: "Free Astrology Calculators: Kundli & Numerology",
  description: "Choose from free calculators for a Kundli, birth-chart matching, numerology and the Lo Shu grid. Each tool explains its inputs and how to read the result.",
  path: "/free-calculators",
  keywords: ["Free Astrology Calculators", "Kundli Calculator", "Numerology Calculator", "Lo Shu Grid", "Match Making"]
});

export default async function FreeCalculatorsPage() {
  const {tx}=await requestPublicCopy();
  return <><EditorialServiceBanner eyebrow={tx("FREE ASTROLOGY TOOLS")}
  headline={tx("Explore charts, signs and numbers")}
  caption={tx("Find the right free tool for your question. Results are educational and their assumptions are explained within each calculator.")}
  image="/naksharix/editorial-kundli.svg" imageAlt={tx("Illustration of a traditional birth-chart")}
  link="/kundli" linkLabel={tx("Start with a free Kundli")} /><FreeCalculatorsContent /></>;
}
