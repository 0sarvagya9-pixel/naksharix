/** Authored producer copy reached by the focused calculator result views. */
import { createRequire } from "node:module";
import { AuthoredSourceFunction, SourceSlot } from "./localization-static-source.mjs";
const require = createRequire(import.meta.url), ts = require("typescript");
const editions = ["en", "hi", "hinglish"], focusedFile = "components/focused-calculator-content.tsx";
const slot = name => new SourceSlot(name);
const key = text => encodeURIComponent(text).replaceAll(".", "%2E");
export const matchingTemplateCases = {
  taraResult: [{ brideToGroom: slot("brideToGroom"), groomToBride: slot("groomToBride"), status: slot("status") }],
  grahRelation: [{ relation: slot("relation"), status: slot("status") }],
  bhakootResult: [{ distance: slot("distance"), reverse: slot("reverse"), note: slot("note") }],
  nadiResult: [true, false].map(same => ({ same, note: slot("note") })),
  manglikBasis: [{ houses: slot("houses") }],
  moonLine: [true, false].map(supportive => ({ a: slot("a"), b: slot("b"), supportive })),
  nakshatraLine: [true, false].map(same => ({ a: slot("a"), b: slot("b"), same })),
};
export const coreCopyFunctions = ["yoga", "basisSame", "basisKendra", "basisMahapurusha", "yogaText", "manglikSeverity", "noneSeverity", "notEnoughData", "manglikSummary"];

export function captureFocusedResultSources({ sourceModule, consumer, leaves, group, excluded }) {
  group("focused-numerology-result-profiles", () => {
    const file = "lib/numerology/index.ts", mod = sourceModule(file, ["profile"]);
    consumer(focusedFile, "[r.nameNumber.meaning, r.nameNumber.guidance, ...r.nameNumber.strengths]");
    consumer(focusedFile, "[r.lifePath.guidance, ...r.lifePath.strengths, ...r.lifePath.growthAreas]");
    consumer(file, "strengths: profile.strengths"); consumer(file, "guidance: profile.guidance");
    leaves("customer.result.numerology", file, "numberProfiles", mod.table("numberProfiles"));
  });
  group("focused-matching-result-copy", () => {
    const file = "lib/matching/kundli-matching.ts", mod = sourceModule(file, ["copy", "translateNadi", "translateSign"]);
    consumer(focusedFile, "result.practicalGuidance ?? guidance(locale, \"match\")");
    consumer(focusedFile, "result.strengths ?? []"); consumer(focusedFile, "result.concerns ?? []");
    consumer(focusedFile, "nadi?.explanation || matchingUnavailable(locale)");
    consumer(focusedFile, "bhakoot?.explanation || matchingUnavailable(locale)");
    consumer(file, "note: !available ? labels.notEnoughManglik : noStrongSignal ? labels.manglikNoStrongSignal : compatible ? labels.manglikBalanced : labels.manglikReview");
    const values = Object.fromEntries(editions.map(language => [language, mod.call("copy", { language })]));
    const used = new Set();
    function visit(node) {
      if (ts.isPropertyAccessExpression(node) && ((ts.isIdentifier(node.expression) && node.expression.text === "labels") ||
          (ts.isCallExpression(node.expression) && node.expression.expression.getText(mod.tree) === "copy"))) used.add(node.name.text);
      ts.forEachChild(node, visit);
    }
    visit(mod.tree);
    for (const name of Object.keys(values.en)) {
      if (!used.has(name)) { excluded.push({ file, context: "copy." + name, reason: "No actual property consumer in the matching producer" }); continue; }
      if (values.en[name] instanceof AuthoredSourceFunction) {
        if (!matchingTemplateCases[name]) throw Error("Unbound matching source template: " + name);
        for (const [index, parameters] of matchingTemplateCases[name].entries()) {
          leaves("customer.result.matching." + name + ".branch" + index, file, "copy." + name + ".branch" + index,
            Object.fromEntries(editions.map(language => [language, mod.invoke(values[language][name], parameters)])), [], { parameters: JSON.parse(JSON.stringify(parameters)) });
        }
      } else leaves("customer.result.matching." + name, file, "copy." + name, Object.fromEntries(editions.map(language => [language, values[language][name]])));
    }
    // The focused Nadi/Bhakoot views display these producer terms. Numerical
    // indices, lookup keys and unavailable remote records are not copy sources.
    const refs = mod.table("NAKSHATRA_REFS");
    for (const nadi of new Set(refs.map(row => row.nadi))) leaves("customer.result.matchingNadi." + key(nadi), file, "translateNadi." + nadi,
      Object.fromEntries(editions.map(language => [language, mod.call("translateNadi", { language, nadi })])));
    for (const sign of mod.table("SIGNS")) leaves("customer.result.matchingSign." + key(sign), file, "translateSign." + sign,
      Object.fromEntries(editions.map(language => [language, mod.call("translateSign", { language, sign })])));
  });
  group("focused-astrology-result-copy", () => {
    const file = "lib/astrology/core-calculations.ts", mod = sourceModule(file, coreCopyFunctions);
    consumer(focusedFile, "items={[yoga.interpretation, yoga.basis, yoga.caveat]}");
    consumer(focusedFile, 'result.doshaAnalysis?.manglik?.summary || sentence(locale, "manglik")');
    const fn = mod.functions.get("detectBasicYogas"), checks = fn.body.statements.filter(ts.isVariableStatement)
      .flatMap(statement => [...statement.declarationList.declarations]).find(node => node.name.getText(mod.tree) === "checks")?.initializer;
    if (!checks || !ts.isArrayLiteralExpression(checks)) throw Error("Yoga source constructor changed");
    for (const call of checks.elements) {
      if (!ts.isCallExpression(call) || call.expression.getText(mod.tree) !== "yoga" || call.arguments.length !== 4 || !ts.isStringLiteral(call.arguments[0])) throw Error("Unbound yoga constructor");
      const name = call.arguments[0].text, prefix = "customer.result.yoga." + key(name);
      leaves(prefix + ".name", file, "detectBasicYogas." + name + ".name", { en: name });
      for (const [index, field] of [[2, "basis"], [3, "interpretation"]]) leaves(prefix + "." + field, file, "detectBasicYogas." + name + "." + field,
        Object.fromEntries(editions.map(locale => [locale, mod.expression(call.arguments[index], { locale })])));
    }
    leaves("customer.result.yoga.caveat", file, "yoga.caveat", { en: mod.call("yoga", { name: "", detected: false, basis: "", interpretation: "" }).caveat });
    for (const count of [0, 1, 2, 3]) leaves("customer.result.manglik.severity." + count, file, "manglikSeverity." + count,
      Object.fromEntries(editions.map(locale => [locale, mod.call("manglikSeverity", { locale, count })])));
    leaves("customer.result.manglik.unavailable", file, "notEnoughData", Object.fromEntries(editions.map(locale => [locale, mod.call("notEnoughData", { locale })])));
    for (const hits of [0, 1]) leaves("customer.result.manglik.summary." + hits, file, "manglikSummary." + hits,
      Object.fromEntries(editions.map(locale => [locale, mod.call("manglikSummary", { locale, hits, lagna: slot("lagna"), moon: slot("moon"), venus: slot("venus") })])), [],
      { slots: { lagna: "house from Lagna, or literal '-' when unavailable", moon: "house from Moon, or literal '-' when unavailable", venus: "house from Venus, or literal '-' when unavailable" } });
    const dosha = mod.functions.get("calculateDoshaAnalysis"); let missing;
    function visit(node) {
      if (ts.isPropertyAssignment(node) && node.name.getText(mod.tree) === "summary" && ts.isConditionalExpression(node.initializer)) {
        if (missing) throw Error("Ambiguous missing Manglik source"); missing = node.initializer;
      }
      ts.forEachChild(node, visit);
    }
    visit(dosha); if (!missing) throw Error("Missing authored Manglik fallback");
    leaves("customer.result.manglik.missing", file, "calculateDoshaAnalysis.unavailable.summary", Object.fromEntries(editions.map(locale => [locale, mod.expression(missing, { locale })])));
    excluded.push({ file, context: "yoga.note, Manglik remedies, Chalit and Kaal Sarp notes", reason: "Not rendered by the focused calculator result views; no whole-engine source qualification is claimed" });
    const focused = sourceModule(focusedFile);
    for (const [table, terms] of [["signLords", Object.values(focused.table("signLords"))], ["nakshatraLord.order", focused.local("nakshatraLord", "order")]]) {
      for (const term of new Set(terms)) leaves("customer.result.focusedTerms." + table + "." + key(term), focusedFile, table + "." + term, { en: term });
    }
  });
  group("focused-provider-analysis-templates", () => {
    const file = "lib/astrology/own-engine/index.ts", mod = sourceModule(file, ["analysisText"]);
    consumer("app/api/focused-calculators/kundli/route.ts", "nakshatraAnalysis: enriched.nakshatraAnalysis");
    consumer("app/api/focused-calculators/kundli/route.ts", "lagnaAnalysis: enriched.lagnaAnalysis");
    consumer("lib/astrology/provider.ts", 'if (selected === "mock") { if (env.NODE_ENV === "production") throw new AstrologyProviderUnavailableError();');
    for (const type of ["nakshatra", "lagna"]) leaves("customer.result.analysis.own." + type, file, "analysisText." + type,
      Object.fromEntries(editions.map(language => [language, mod.call("analysisText", { language, type, value: slot("value"), detail: slot("detail") }, { "Number(detail).toFixed(2)": slot("detailFixed2") })])), [],
      { slots: type === "lagna" ? { value: "Lagna sign", detailFixed2: "Number(detail).toFixed(2)" } : { value: "Nakshatra name", detail: "Pada number" } });
    const swissFile = "lib/astrology/swiss-provider.ts", swiss = sourceModule(swissFile); let count = 0;
    function visit(node) {
      if (ts.isPropertyAssignment(node) && ["nakshatraAnalysis", "lagnaAnalysis"].includes(node.name.getText(swiss.tree))) {
        const field = node.name.getText(swiss.tree); count++;
        const source = swiss.expression(node.initializer, { moonNakshatra: { name: slot("name"), pada: slot("pada") }, kundli: { ascendant: { rashi: slot("rashi") } } }, undefined,
          { "kundli.ascendant.degreeInSign.toFixed(2)": slot("degreeFixed2") });
        leaves("customer.result.analysis.swiss." + field, swissFile, field, { en: source }, [], { slots: field === "lagnaAnalysis" ? { rashi: "Lagna sign", degreeFixed2: "kundli.ascendant.degreeInSign.toFixed(2)" } : { name: "Nakshatra name", pada: "Pada number" } });
      }
      ts.forEachChild(node, visit);
    }
    visit(swiss.tree); if (count !== 2) throw Error("Swiss focused analysis schema changed");
    excluded.push({ file: "lib/astrology/mock-provider.ts", context: "analysis templates", reason: "Development/mock-only provider is outside live authored-source qualification; external provider response records are not sampled" });
  });
}
