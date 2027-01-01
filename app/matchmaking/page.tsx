import { EditorialServiceBanner } from "@/components/home/editorial-service-banner";
import type { Metadata } from "next";
import { PublicReadingGuide } from "@/components/public-reading-guide";
import { seo } from "@/lib/seo";
import { MatchmakingContent } from "@/components/matchmaking-content";
import { RelevantReportDiscovery } from "@/components/relevant-report-discovery";

export const metadata: Metadata = seo({
  title: "Guna Milan Calculator | Kundli Matching Score out of 36",
  description: "For Kundli Milan, enter both partners' birth dates, times and places. See their Gun Milan score out of 36, the eight Ashtakoota factors and the Manglik assessment.",
  path: "/matchmaking",
  keywords: ["Kundli Matching", "Gun Milan", "Marriage Compatibility", "Manglik Matching"]
});

export default function MatchmakingPage() {
  return <><EditorialServiceBanner eyebrow="KUNDLI MATCHING"
  headline="Compare two birth charts with the Guna Milan calculator"
  caption="Janmakshar matching compares two birth charts. The Guna match combines eight Ashtakoota scores for a total of up to 36 points. Manglik is assessed separately."
  image="/naksharix/editorial-kundli.svg" imageAlt="Original Vedic birth-chart geometry illustration"
  link="/kundli-matching" linkLabel="How the 36-point score works" /><MatchmakingContent />
  <section className="mx-auto max-w-5xl px-5 py-6">
    <h2 className="text-xl font-semibold">How to read a Kundali matching score</h2>
    <p className="mt-2 leading-7">In Kundli matching for marriage, compare the eight individual scores before interpreting the total. Two pairs can have the same total with different factor scores. Discuss the result alongside your own priorities and decisions.</p>
    <p className="mt-3 leading-7">For example, a Guna Milan score of 24/36 is a point total. It cannot tell you the probability of a successful marriage. Only enter another person’s details with their permission.</p>
    <div className="mt-3 flex flex-wrap gap-4 font-semibold underline underline-offset-4">
      <a href="/hi/kundli-milan" lang="hi" hrefLang="hi">हिंदी में मिलान करें</a>
      <a href="/guides/guna-milan-hi.pdf" lang="hi" download>36 गुणों की हिंदी गाइड (PDF)</a>
    </div>
  </section><RelevantReportDiscovery topic="matching" /><PublicReadingGuide topic="matching" /></>;
}
