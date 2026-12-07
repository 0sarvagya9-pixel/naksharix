/** Shared source-only projection of concepts added after the frozen ontology.
 * This exports no keywords, grants no language approval and never evaluates an
 * environment-dependent publication or provider gate. */
import assert from "node:assert/strict";
import {sourceSubjectFamilyConcepts} from "./seo-subject-family-concepts.mjs";

const phaseDefinitions = [
  ["new", "new-moon", "New Moon", "🌑"],
  ["waxingCrescent", "waxing-crescent", "Waxing Crescent", "🌒"],
  ["firstQuarter", "first-quarter", "First Quarter", "🌓"],
  ["waxingGibbous", "waxing-gibbous", "Waxing Gibbous", "🌔"],
  ["full", "full-moon", "Full Moon", "🌕"],
  ["waningGibbous", "waning-gibbous", "Waning Gibbous", "🌖"],
  ["lastQuarter", "last-quarter", "Last Quarter", "🌗"],
  ["waningCrescent", "waning-crescent", "Waning Crescent", "🌘"],
];

export function sourceReferenceConcepts({load, read}) {
  const phaseSource = "lib/seo-lunar-phases.ts";
  const phaseConsumer = "components/seo/seasonal-guides.tsx";
  const phaseAuthority = "https://science.nasa.gov/moon/moon-phases/";
  const {lunarPhaseGuide, lunarPhaseIds} = load(phaseSource);
  const {answerAnchor} = load("lib/search/answer-anchor.ts");
  assert.deepEqual([...lunarPhaseIds], phaseDefinitions.map(([phase]) => phase), "Lunar phase identities require review");
  assert.deepEqual(Object.keys(lunarPhaseGuide).sort(), [...lunarPhaseIds].sort(), "Unregistered lunar phase content");
  const consumer = read(phaseConsumer);
  assert(consumer.includes("lunarPhaseIds.map") && consumer.includes("lunarPhaseGuide[id][locale]")
    && consumer.includes("id={answerAnchor(heading)}") && consumer.includes(phaseAuthority), "Lunar source consumer changed");
  const concepts = phaseDefinitions.map(([phase, key, label, glyph], index) => {
    const anchors = Object.fromEntries(["en", "hi"].map(locale => {
      const copy = lunarPhaseGuide[phase][locale];
      assert(copy?.heading?.trim() && copy?.answer?.trim(), "Missing authored lunar reference");
      return [locale, {heading: copy.heading, id: answerAnchor(copy.heading),
        path: locale === "hi" ? "/hi/festival-calendar" : "/festival-calendar"}];
    }));
    return {
      id: "lunar-phase:" + key, kind: "lunar-phase", label, evidence: phaseSource,
      availability: "reference", targets: {}, parent: "page:festival-calendar",
      attributes: {topic: "lunar-phase:" + key, phase, label, glyph,
        codepoint: "U+" + glyph.codePointAt(0).toString(16).toUpperCase(), ordinal: index + 1,
        sourceURL: phaseAuthority, anchors,
        relationScope: "Physical lunar phase; no equivalence with a tithi or local observance date."},
      sourceDependencies: [phaseConsumer, "lib/search/answer-anchor.ts"],
      registryStatus: "active",
    };
  });

  const aiPage = "app/ai-astrologer/page.tsx", aiGate = "lib/ai/feature-status.ts";
  const page = read(aiPage), gate = read(aiGate);
  assert(page.includes('path: "/ai-astrologer"') && page.includes("AI Astrologer</h1>"), "AI page identity changed");
  assert(page.includes("if (!isAiAstrologerReady()) return <AiUnavailablePage />;")
    && page.includes("robots: { index: ready, follow: true }")
    && page.includes("const ready = isAiAstrologerReady();")
    && gate.includes("return isAiAstrologerEnabled() && isGeminiKeyConfigured();"), "AI publication gate requires review");
  concepts.push({
    id: "page:ai-astrologer", kind: "page", label: "Naksharix AI Astrologer", evidence: aiPage,
    // Preserve the accepted page-identity classification. It does not mean that
    // the current conditional page is indexable or the AI service is available.
    availability: "indexed_source", targets: {},
    attributes: {path: "/ai-astrologer", relationScope: "Existing public page identity; no claim about prediction validity.",
      publication: {status: "held", gateSource: aiGate, gate: "isAiAstrologerReady",
        indexability: "runtime_gated", guidance: "runtime_gated", environmentEvaluated: false}},
    sourceDependencies: [aiGate], registryStatus: "held",
  });
  return [...concepts, ...sourceSubjectFamilyConcepts({read})];
}
