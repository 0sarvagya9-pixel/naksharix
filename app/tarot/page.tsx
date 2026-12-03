import { EditorialServiceBanner } from "@/components/home/editorial-service-banner";
import Link from "next/link";
import type { Metadata } from "next";
import { PublicReadingGuide } from "@/components/public-reading-guide";
import { seo } from "@/lib/seo";
import { tarotDeck } from "@/lib/astrology/constants";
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
      <EditorialServiceBanner
        eyebrow="TAROT EXPLORATION"
        headline="A symbolic path to reflection"
        caption="Explore traditional card symbolism and thoughtful questions. This is not a verified prediction or professional advice."
        image="/naksharix/editorial-tarot.svg"
        imageAlt="Original decorative tarot card illustration"
        link="/learn"
        linkLabel="Explore the learning library"
      />
      <TarotPageContent />
      <section aria-labelledby="tarot-spread-guide" lang="en" className="mx-auto mb-12 max-w-6xl px-4 sm:px-6">
        <div className="rounded-3xl border border-[#e7cda3] nx-surface-panel p-5 nx-copy sm:p-8">
          <h2 id="tarot-spread-guide" className="font-cinzel text-2xl font-bold nx-accent-copy">How to read a three-card tarot spread</h2>
          <p className="mt-4 max-w-4xl leading-7 nx-muted-copy">
            Choose a spread, enter one question, and use Shuffle, Draw Cards, then Reveal. Each card appears in a position tied to your question. Use the reading to consider one practical next step.
          </p>
          <dl className="mt-5 grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="font-semibold">Past / Present / Future</dt>
              <dd className="mt-2 text-sm leading-6 nx-muted-copy">Consider what shaped the situation, what is happening now, and which possibility you can prepare for.</dd>
            </div>
            <div>
              <dt className="font-semibold">Love Clarity</dt>
              <dd className="mt-2 text-sm leading-6 nx-muted-copy">Heart, Block, and Guidance can help you name what you feel, identify a concern, and think of a conversation to have.</dd>
            </div>
            <div>
              <dt className="font-semibold">Career Path</dt>
              <dd className="mt-2 text-sm leading-6 nx-muted-copy">Current, Challenge, and Next Step can help you describe a work decision and choose one action you can take.</dd>
            </div>
          </dl>
          <h3 className="mt-6 border-t border-[#e7cda3]/70 pt-4 font-semibold">Which tarot cards can I draw?</h3>
          <p className="mt-2 max-w-4xl text-sm leading-7 nx-muted-copy">
            This reader draws from the {tarotDeck.length} Major Arcana cards. Each draw can show a card as upright or reversed.
          </p>
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer font-semibold nx-accent-copy">See all {tarotDeck.length} cards in this reader</summary>
            <ul className="mt-3 grid list-disc gap-x-6 gap-y-1 ps-5 sm:grid-cols-2 md:grid-cols-3">
              {tarotDeck.map((card) => <li key={card}>{card}</li>)}
            </ul>
          </details>
          <Link href="/blog/tarot-reflection" className="mt-6 inline-block text-sm font-semibold nx-accent-copy underline">
            Tarot questions for reflection
          </Link>
        </div>
      </section>
      <RelevantReportDiscovery topic="tarot" /><PublicReadingGuide topic="tarot" />
    </>
  );
}
