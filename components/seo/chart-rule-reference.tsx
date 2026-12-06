import Link from "next/link";
import { RevealDetailsFragment } from "@/components/reveal-details-fragment";
import { answerAnchor } from "@/lib/search/answer-anchor";
import { yogaReference } from "@/lib/astrology/yoga-reference";
import { ashtakootaReference } from "@/lib/matching/ashtakoota-reference";

export function YogaRuleReference() {
  return <section lang="en" aria-labelledby="yoga-rule-reference" className="mx-auto mb-12 max-w-6xl rounded-3xl border border-[#ddc7a9] bg-white/85 p-6 text-[#17181d] md:p-9">
    <RevealDetailsFragment idPrefix="answer-" />
    <h2 id="yoga-rule-reference" className="font-cinzel text-2xl font-bold">The eight basic Kundli Yoga checks</h2>
    <p className="mt-4 max-w-4xl leading-7 text-[#525866]">A Yoga is a named combination in an astrological chart. The explanations below describe the basic checks used by this calculator. Kendra means the first, fourth, seventh or tenth position from the stated reference. Enter complete birth details to evaluate your own chart.</p>
    <div className="mt-6 grid gap-5 md:grid-cols-2">{yogaReference.map(row => <section id={answerAnchor(row.heading)} tabIndex={-1} key={row.heading} className="scroll-mt-24 rounded-xl border border-[#ddc7a9] p-5 target:bg-amber-50">
      <h3 className="text-lg font-semibold">{row.heading}</h3><p className="mt-3 text-sm leading-7 text-[#525866]">{row.answer}</p>
    </section>)}</div>
    <p className="mt-5 text-sm leading-7 text-[#525866]">Missing chart inputs prevent a reliable evaluation. Read any detected pattern with complete chart data and the stated calculation settings. Finding one combination is not a complete interpretation; schools of astrology may apply additional conditions.</p>
    <Link href="/learn/kundli-explained" className="mt-4 inline-block font-semibold text-[#70283d] underline">Read the birth-chart basics</Link>
  </section>;
}

export function AshtakootaReference() {
  return <section lang="en" aria-labelledby="ashtakoota-reference" className="mx-auto mb-12 max-w-6xl rounded-3xl border border-[#ddc7a9] bg-white/85 p-6 text-[#17181d] md:p-9">
    <h2 id="ashtakoota-reference" className="font-cinzel text-2xl font-bold">The eight factors behind the 36-point score</h2>
    <p className="mt-4 max-w-4xl leading-7 text-[#525866]">Ashtakoota compares eight factors with maximum scores of 1 through 8. Together they total 36. The following explanations show what each factor uses and why the individual breakdown matters.</p>
    <div className="mt-6 grid gap-5 md:grid-cols-2">{ashtakootaReference.map(row => <section id={answerAnchor(row.heading)} tabIndex={-1} key={row.heading} className="scroll-mt-24 rounded-xl border border-[#ddc7a9] p-5 target:bg-amber-50">
      <h3 className="text-lg font-semibold">{row.heading}</h3><p className="mt-2 text-sm font-medium">Maximum: {row.maximum} {row.maximum === 1 ? "point" : "points"}</p><p className="mt-3 text-sm leading-7 text-[#525866]">{row.answer}</p>
    </section>)}</div>
    <p className="mt-5 text-sm leading-7 text-[#525866]">Manglik assessment is separate from these eight factors. A score is a traditional reference and cannot decide a relationship. Consent, communication, safety and shared expectations remain essential.</p>
    <Link href="/matchmaking" className="mt-4 inline-block font-semibold text-[#70283d] underline">Open the matching calculator</Link>
  </section>;
}
