/** Independent runtime/React checks for the finite customer-source bindings. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { captureCustomerSources, focusedSourceFunctions, focusedCaseBindings } from "./localization-customer-source.mjs";
import { authoredSourceModule, SourceSlot } from "./localization-static-source.mjs";
import { matchingTemplateCases, coreCopyFunctions } from "./localization-result-source.mjs";

const require = createRequire(import.meta.url), ts = require("typescript");
const React = require("react"), { renderToStaticMarkup } = require("react-dom/server");
const { parse } = require("next/dist/compiled/node-html-parser");
const read = file => fs.readFileSync(file, "utf8");
const hash = value => createHash("sha256").update(value).digest("hex");
const editions = ["en", "hi", "hinglish"], checks = [];
let runtimeValues = 0, renderedConsumers = 0, currentLocale = "en";
const check = (name, run) => { try { run(); checks.push(name); } catch (error) { error.message = name + ": " + error.message; throw error; } };
function collect(overrides = {}) {
  const units = [], seeds = [];
  const evidence = captureCustomerSources(file => overrides[file] ?? read(file),
    (id, source, sourceRef) => units.push({ id, source, sourceRef }),
    (locale, id, text) => seeds.push({ locale, id, text }));
  return { units, seeds, evidence };
}
const actual = collect(), byId = new Map(actual.units.map(row => [row.id, row]));
const seeds = new Map(actual.seeds.map(row => [row.locale + ":" + row.id, row.text]));
const strings = value => typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
const sorted = rows => rows.map(row => JSON.stringify(row)).sort();
const english = new Set(actual.units.map(row => row.source));
function expectTable(prefix, values) {
  const rows = actual.units.filter(row => row.id === prefix || row.id.startsWith(prefix + "."));
  for (const locale of Object.keys(values)) {
    const captured = rows.map(row => locale === "en" ? row.source : seeds.get(locale + ":" + row.id));
    assert.deepEqual(sorted(captured), sorted(strings(values[locale])), prefix + " / " + locale);
    runtimeValues += captured.length;
  }
}

// Runtime evaluation is test-only. Imports cannot read data, make requests or
// manufacture copy: UI wrappers preserve children, other unbound calls throw.
const forbidden = () => { throw Error("No runtime I/O in authored-source QA"); };
const nullIcon = () => null;
const box = ({ children }) => React.createElement("div", null, children);
const link = props => React.createElement("a", props);
const exportsFor = {
  "components/focused-calculator-content.tsx": [...focusedSourceFunctions, "ReportCta", "AstroResultView", "NumberResultView", "MatchResultView", "signLords", "nakshatraLord"],
  "components/free-calculators-content.tsx": ["calculators", "filters", "calculatorLabels", "CalculatorCard"],
  "components/seo/internal-links.tsx": ["links"],
  "components/kundli/current-pratyantar.tsx": ["labels"],
  "components/kundli/lunar-boundary-notice.tsx": ["messages"],
  "app/free-calculators/guna-milan-calculator/page.tsx": ["kootas"],
  "app/free-calculators/dasha-calculator/page.tsx": ["periods"],
  "lib/numerology/index.ts": ["numberProfiles"],
  "lib/matching/kundli-matching.ts": ["copy", "translateNadi", "translateSign", "NAKSHATRA_REFS", "SIGNS"],
  "lib/astrology/core-calculations.ts": coreCopyFunctions,
};
const cache = new Map();
function evaluate(source, file, overrides = {}, navigator) {
  const mod = { exports: {} };
  const code = ts.transpileModule(source, { fileName: file, compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText;
  new Function("module", "exports", "require", "navigator", code)(mod, mod.exports, specifier => {
    if (Object.hasOwn(overrides, specifier)) return overrides[specifier];
    if (specifier === "react" || specifier === "react/jsx-runtime") return require(specifier);
    if (specifier === "next/link") return { default: link };
    if (specifier === "lucide-react") return new Proxy({}, { get: () => nullIcon });
    if (specifier === "@/components/language-provider") return { useLanguage: () => ({ locale: currentLocale, apiLocale: currentLocale }) };
    if (specifier === "@/components/ui/button") return { Button: box };
    if (specifier === "@/components/ui/card") return { Card: box, CardContent: box };
    if (specifier === "@/components/ui/input") return { Input: props => React.createElement("input", props) };
    if (specifier === "@/components/section") return { Section: box };
    if (specifier === "@/components/location-autocomplete") return { LocationAutocomplete: ({ label, placeholder }) => React.createElement("label", null, label, React.createElement("input", { placeholder })) };
    if (specifier === "@/components/reveal-details-fragment") return { RevealDetailsFragment: nullIcon };
    if (specifier === "@/lib/utils") return { cn: (...values) => values.filter(Boolean).join(" ") };
    if (specifier === "@/lib/seo") return { seo: values => values };
    if (specifier === "@/lib/search/answer-anchor") return { answerAnchor: value => value.toLowerCase().replaceAll(" ", "-") };
    if (specifier === "@/lib/kundli-education") return { kundliGuidePath: locale => "/guide/" + locale };
    if (specifier === "@/lib/kundli/chart-mapping") return { translatePlanet: value => value };
    if (specifier === "@/lib/astrology/own-engine/time" || specifier === "./time") return { normalizeDegrees: value => ((value % 360) + 360) % 360 };
    if (specifier === "@/lib/security/csrf") return { secureFetch: forbidden };
    if (specifier === "@/lib/numerology") return { calculateNumerologyReport: forbidden };
    if (specifier === "@/lib/astrology/calculation-contract") return { MATCHING_METHOD_ID: "source-test", bindCalculationContract: forbidden };
    if (specifier === "./transit/sade-sati") return { currentSadeSati: forbidden };
    if (specifier === "@/lib/astrology/premium-engine/dasha") return { calculateVimshottariDasha: forbidden };
    if (file === "lib/numerology/index.ts" && ["./calendar", "./name", "./input"].includes(specifier)) return runtime("lib/numerology/" + specifier.slice(2) + ".ts");
    const files = ["lib/shop/storefront-copy.ts", "lib/numerology/name.ts", "lib/numerology/input.ts", "lib/focused-calculators.ts",
      "lib/astrology/yoga-reference.ts", "lib/matching/ashtakoota-reference.ts", "lib/puja/educational-reference.ts", "lib/astrology/drekkana-reference.ts",
      "lib/astrology/lunar-nodes-reference.ts", "lib/astrology/own-engine/panchang-lunar.ts", "lib/astrology/own-engine/nakshatra.ts",
      "components/kundli/current-pratyantar.tsx", "components/kundli/lunar-boundary-notice.tsx", "components/focused-calculator-content.tsx", "lib/kundli-guide-routes.ts", "lib/astrology/strength/traditional-patterns.ts"];
    const dependency = files.find(candidate => specifier === "@/" + candidate.replace(/\.tsx?$/, ""));
    if (dependency) return runtime(dependency);
    if (specifier === "./nakshatra") return runtime("lib/astrology/own-engine/nakshatra.ts");
    throw Error("Unexpected customer-source QA import: " + file + " -> " + specifier);
  }, navigator);
  return mod.exports;
}
function runtime(file) {
  if (!cache.has(file)) cache.set(file, evaluate(read(file) + (exportsFor[file]?.length ? "\nexport {" + exportsFor[file].join(",") + "};" : ""), file));
  return cache.get(file);
}
function dom(Component, props) {
  renderedConsumers++;
  return parse(renderToStaticMarkup(React.createElement(Component, props)));
}

check("source-only evidence and unique identities", () => {
  assert.equal(byId.size, actual.units.length);
  assert.equal(actual.evidence.sourceOnly, true);
  assert.equal(actual.evidence.nativeApproval, false);
  assert.equal(actual.evidence.releaseAuthorized, false);
  for (const row of actual.evidence.records) assert.equal(row.sourceSha256, hash(byId.get(row.id).source.trim()));
});
const focusedFile = "components/focused-calculator-content.tsx", focused = runtime(focusedFile);
check("all 16 actual focused page data branches and three editions", () => {
  assert.equal(Object.keys(focused.pageDetails("en")).length, 16);
  expectTable("customer.focused.page", Object.fromEntries(editions.map(locale => [locale, focused.pageDetails(locale)])));
  const base = locale => {
    const result = { ...focused.copy(locale, "dasha") };
    for (const field of Object.keys(focused.pageDetails(locale).dasha)) delete result[field];
    return result;
  };
  expectTable("customer.focused.base", Object.fromEntries(editions.map(locale => [locale, base(locale)])));
  // The capture omits only result keys with no component property consumer.
  const used = [...byId.keys()].filter(id => id.startsWith("customer.focused.result.")).map(id => id.slice("customer.focused.result.".length));
  for (const locale of editions) expectTable("customer.focused.result", { [locale]: Object.fromEntries(used.map(key => [key, focused.resultCopy(locale)[key]])) });
});
check("actual guidance, verdict, score thresholds, error and template outputs", () => {
  for (const topic of ["dasha", "nakshatra", "moon", "lagna", "manglik", "match", "nadi", "bhakoot", "marriage"]) {
    expectTable("customer.focused.guidance." + topic, Object.fromEntries(editions.map(locale => [locale, focused.guidance(locale, topic)])));
  }
  const templates = { personalityTheme: ["{value}"], missingMeaning: ["{n}"], repeatedMeaning: ["{n}"] };
  for (const fn of ["verdict", "nadiStatus", "suitability"]) {
    for (const params of focusedCaseBindings[fn]) {
      const prefix = "customer.focused." + fn + ".case-" + hash(JSON.stringify(params)).slice(0, 12);
      expectTable(prefix, Object.fromEntries(editions.map(locale => [locale, focused[fn](Object.values(params)[0], locale)])));
    }
  }
  for (const [fn, args] of Object.entries(templates)) expectTable("customer.focused." + fn, Object.fromEntries(editions.map(locale => [locale, focused[fn](...args, locale)])));
  expectTable("customer.focused.sentence", Object.fromEntries(editions.map(locale => [locale, focused.sentence(locale, "{topic}")])));
  for (const fn of ["numberGuidance", "matchingUnavailable", "locationMessage"]) expectTable("customer.focused." + fn, Object.fromEntries(editions.map(locale => [locale, focused[fn](locale)])));
  const library = runtime("lib/focused-calculators.ts");
  for (const fn of ["localizedError", "calculationFailed"]) expectTable("customer.focused." + fn, Object.fromEntries(editions.map(locale => [locale, library[fn](locale)])));
  for (const score of [null, 0, 17, 18, 23, 24, 27, 28, 36]) assert.ok(english.has(focused.suitability(score, "en")));
});
check("real focused form and CTA renderings across every calculator and locale", () => {
  for (const locale of editions) for (const kind of Object.keys(focused.pageDetails(locale))) {
    currentLocale = locale;
    const page = dom(focused.FocusedCalculatorContent, { kind }), copy = focused.copy(locale, kind);
    for (const value of [copy.title, copy.subtitle, copy.disclaimer, copy.requiredCopy]) assert.ok(page.text.includes(value), kind + ": " + value);
    const cta = dom(focused.ReportCta, { kind, locale });
    for (const row of actual.units.filter(row => row.id.startsWith("customer.focused.reportCta."))) {
      const value = locale === "en" ? row.source : seeds.get(locale + ":" + row.id);
      assert.ok(cta.text.includes(value));
    }
    const href = cta.querySelector("a").getAttribute("href"); assert.ok(href.startsWith("/reports/"));
  }
});
check("every captured result label appears in actual focused result branches", () => {
  const factors = ["varna", "vashya", "tara", "yoni", "grahaMaitri", "gana", "bhakoot", "nadi"].map((name, index) => ({ name, kootKey: name, available: true, score: index + 1, maxScore: index + 1, brideValue: "Sample", groomValue: "Sample", explanation: "Fixture explanation", details: { distance: 7 } }));
  for (const locale of editions) {
    let text = "";
    for (const kind of ["dasha", "nakshatra", "moon-sign", "lagna", "manglik", "yoga"]) {
      text += dom(focused.AstroResultView, { kind, locale, result: {} }).text;
      if (kind === "yoga") text += dom(focused.AstroResultView, { kind, locale, result: { yogaAnalysis: { detected: [{ name: "Sample yoga", interpretation: "Sample interpretation", basis: "Sample basis", caveat: "Sample caveat" }] } } }).text;
      if (kind === "manglik") text += dom(focused.AstroResultView, { kind, locale, result: { doshaAnalysis: { manglik: { present: true } } } }).text;
    }
    const number = { targetNumber: "SAMPLE01", rawTotal: 10, reducedNumber: 1, verdict: "supportive", moolank: { value: 1 }, bhagyank: 2, naamank: 3, supportiveNumbers: [1, 2], nameNumber: { value: 1, meaning: "Sample meaning", guidance: "Sample guidance", strengths: [] }, lifePath: { value: 1, meaning: "Sample meaning", guidance: "Sample guidance", strengths: [], growthAreas: [] }, personality: { value: 1 }, loShuGrid: [{ number: 1, count: 2 }] };
    for (const kind of ["mobile", "vehicle", "name-number", "destiny", "personality", "lo-shu"]) text += dom(focused.NumberResultView, { kind, locale, result: kind === "mobile" || kind === "vehicle" ? { ...number, moolank: 1 } : number }).text;
    text += dom(focused.NumberResultView, { kind: "name-number", locale, result: { ...number, nameNumber: null } }).text;
    text += dom(focused.NumberResultView, { kind: "personality", locale, result: { ...number, personality: null } }).text;
    const matching = { gunaMilan: { ashtakoot: factors, totalScore: 36, percentage: 100 }, manglikComparison: { available: true, compatible: true } };
    for (const kind of ["guna-milan", "nadi-dosha", "bhakoot", "marriage-suitability"]) text += dom(focused.MatchResultView, { kind, locale, result: matching }).text;
    for (const row of actual.units.filter(row => row.id.startsWith("customer.focused.result."))) assert.ok(text.includes(locale === "en" ? row.source : seeds.get(locale + ":" + row.id)), row.id);
  }
});
check("actual directory cards, visible groups and all filter labels in three editions", () => {
  const directory = runtime("components/free-calculators-content.tsx");
  assert.equal(directory.calculators.length, 20);
  for (const row of directory.calculators) {
    for (const field of ["title", "copy", "required"]) expectTable("customer.directory.card." + row.id + "." + field, row[field]);
    expectTable("customer.directory.card." + row.id + ".engine", { en: row.engine });
    for (const locale of editions) {
      const card = dom(directory.CalculatorCard, { item: row, locale, labels: directory.calculatorLabels(locale) });
      for (const value of [row.title[locale], row.copy[locale], row.required[locale], row.engine]) assert.ok(card.text.includes(value));
    }
  }
  for (const locale of editions) {
    const labels = directory.calculatorLabels(locale);
    labels.filters = Object.fromEntries(directory.filters.map(name => [name, labels.filters[name]]));
    labels.groups = Object.fromEntries(["kundli", "numerology", "matching", "tarot"].map(name => [name, labels.groups[name]]));
    expectTable("customer.directory.labels", { [locale]: labels });
    currentLocale = locale;
    const page = dom(directory.FreeCalculatorsContent);
    for (const label of [...Object.values(labels.groups), ...Object.values(labels.filters)]) assert.ok(page.text.includes(label));
  }
  assert.ok(!byId.has("customer.directory.labels.groups.horoscope"));
});
check("all imported reference and local factor data equals real runtime exports", () => {
  for (const [prefix, file, name, fields] of [
    ["yoga", "lib/astrology/yoga-reference.ts", "yogaReference", ["heading", "answer"]],
    ["ashtakoota", "lib/matching/ashtakoota-reference.ts", "ashtakootaReference", ["heading", "answer"]],
    ["puja", "lib/puja/educational-reference.ts", "pujaEducationalReferences", ["heading", "answer", "paragraphs"]],
  ]) {
    const rows = runtime(file)[name];
    expectTable("customer.reference." + prefix, { en: rows.flatMap(row => [...fields.flatMap(field => strings(row[field])), ...(row.sources ?? []).map(source => source.label)]) });
  }
  const drekkana = runtime("lib/astrology/drekkana-reference.ts").drekkanaReference;
  expectTable("customer.reference.drekkana", { en: [drekkana.heading, drekkana.answer, ...drekkana.paragraphs, ...drekkana.example.flatMap(row => [row.interval, row.sign, row.relationship]), ...drekkana.sources.map(row => row.label)] });
  expectTable("customer.reference.lunarNode", { en: Object.values(runtime("lib/astrology/lunar-nodes-reference.ts").lunarNodeReferences).flatMap(row => [row.heading, row.answer]) });
  expectTable("customer.reference.guna", { en: runtime("app/free-calculators/guna-milan-calculator/page.tsx").kootas.flatMap(([name, , explanation]) => [name, explanation]) });
  expectTable("customer.reference.dasha", { en: runtime("app/free-calculators/dasha-calculator/page.tsx").periods.map(([name]) => name) });
  const lunar = runtime("lib/astrology/own-engine/panchang-lunar.ts");
  const karanas = [...new Set(Array.from({ length: 60 }, (_, index) => lunar.karanaFromElongation(index * 6 + 3)))];
  expectTable("customer.reference.panchang", { en: [...new Set(lunar.tithis), ...lunar.yogas, ...karanas] });
});
check("real reference component text exposes every captured data leaf", () => {
  for (const [file, name, prefixes] of [
    ["components/seo/chart-rule-reference.tsx", "YogaRuleReference", ["yoga"]],
    ["components/seo/chart-rule-reference.tsx", "AshtakootaReference", ["ashtakoota"]],
    ["components/seo/drekkana-reference.tsx", "DrekkanaReference", ["drekkana"]],
    ["components/seo/puja-reference.tsx", "PujaEducationalReference", ["puja"]],
    ["components/seo/lunar-nodes-reference.tsx", "LunarNodesReference", ["lunarNode"]],
    ["components/seo/panchang-cycle-reference.tsx", "PanchangCycleReference", ["panchang"]],
  ]) {
    const page = dom(runtime(file)[name]);
    for (const row of actual.units.filter(row => prefixes.some(prefix => row.id.startsWith("customer.reference." + prefix + ".")))) assert.ok(page.text.includes(row.source), row.id);
  }
});
check("actual shared notice branches, UTC labels and lunar boundary renderings", () => {
  const notice = runtime("lib/numerology/name.ts");
  for (const category of ["spelling", "vowels", "consonants"]) expectTable("customer.focused.nameNotice." + category, Object.fromEntries(editions.map(locale => [locale, notice.numerologyNameNotice(locale, category)])));
  const pratyantar = runtime("components/kundli/current-pratyantar.tsx"), boundary = runtime("components/kundli/lunar-boundary-notice.tsx");
  expectTable("customer.focused.pratyantar", pratyantar.labels); expectTable("customer.focused.lunarBoundary", boundary.messages);
  for (const locale of editions) {
    const period = { mahadashaLord: "Venus", antardashaLord: "Sun", lord: "Moon", startsAt: "2026-01-01T00:00:00Z", endsAt: "2026-01-02T00:00:00Z" };
    const page = dom(pratyantar.CurrentPratyantar, { period, language: locale });
    for (const label of pratyantar.labels[locale]) assert.ok(page.text.includes(label));
    for (const [longitude, key] of [[0, "nakshatra"], [10 / 3, "pada"]]) assert.equal(dom(boundary.LunarBoundaryNotice, { longitude, locale }).text, boundary.messages[locale][key]);
    assert.equal(dom(boundary.LunarBoundaryNotice, { longitude: 10 / 3, locale, dashaOnly: true }).text, "");
  }
});
check("actual numerology producer exposes all profile meanings, strengths, growth and guidance", () => {
  const profiles = runtime("lib/numerology/index.ts").numberProfiles;
  assert.equal(Object.keys(profiles.en).length, 12);
  expectTable("customer.result.numerology", profiles);
});
check("actual matching copy fields and both branches of its authored templates", () => {
  const matching = runtime("lib/matching/kundli-matching.ts"), dormant = new Set(["taraGood", "taraAverage", "taraConcern", "grahGood", "grahAverage", "grahConcern", "reportReadyTitle"]);
  for (const language of editions) {
    const copy = matching.copy(language), expected = [];
    for (const [name, value] of Object.entries(copy)) {
      if (dormant.has(name)) continue;
      if (typeof value !== "function") expected.push(value);
      else {
        assert.ok(matchingTemplateCases[name], name);
        for (const parameters of matchingTemplateCases[name]) expected.push(value(...Object.values(parameters).map(item => item instanceof SourceSlot ? "{" + item.name + "}" : item)));
      }
    }
    expectTable("customer.result.matching", { [language]: expected });
    expectTable("customer.result.matchingNadi", { [language]: [...new Set(matching.NAKSHATRA_REFS.map(row => row.nadi))].map(nadi => matching.translateNadi(nadi, language)) });
    expectTable("customer.result.matchingSign", { [language]: matching.SIGNS.map(sign => matching.translateSign(sign, language)) });
  }
});
check("real yoga evaluations and Manglik producer branches match captured copy", () => {
  const core = runtime("lib/astrology/core-calculations.ts");
  for (const locale of editions) {
    const yogas = core.detectBasicYogas([], "Aries", locale).evaluated;
    assert.equal(yogas.length, 8);
    for (const row of yogas) {
      const prefix = "customer.result.yoga." + encodeURIComponent(row.name).replaceAll(".", "%2E");
      for (const field of ["basis", "interpretation"]) expectTable(prefix + "." + field, { [locale]: row[field] });
      expectTable(prefix + ".name", { en: row.name });
      expectTable("customer.result.yoga.caveat", { en: row.caveat });
    }
    for (const count of [0, 1, 2, 3]) expectTable("customer.result.manglik.severity." + count, { [locale]: core.manglikSeverity(count, locale) });
    expectTable("customer.result.manglik.unavailable", { [locale]: core.notEnoughData(locale) });
    for (const hits of [0, 1]) expectTable("customer.result.manglik.summary." + hits, { [locale]: core.manglikSummary(locale, hits, "{lagna}", "{moon}", "{venus}") });
    expectTable("customer.result.manglik.missing", { [locale]: core.calculateDoshaAnalysis([], "Aries", "Aries", locale).manglik.summary });
  }
  expectTable("customer.result.focusedTerms.signLords", { en: [...new Set(Object.values(focused.signLords))] });
  expectTable("customer.result.focusedTerms.nakshatraLord.order", { en: [...new Set(runtime("lib/astrology/own-engine/nakshatra.ts").nakshatras.map(name => focused.nakshatraLord(name)))] });
});
check("own and Swiss analysis preserve actual numeric formatting in symbolic slots", () => {
  const ownFile = "lib/astrology/own-engine/index.ts", ownTree = ts.createSourceFile(ownFile, read(ownFile), ts.ScriptTarget.Latest, true);
  const fn = ownTree.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === "analysisText");
  const own = evaluate(fn.getText(ownTree) + "\nexport {analysisText};", ownFile);
  const swissFile = "lib/astrology/swiss-provider.ts", swissTree = ts.createSourceFile(swissFile, read(swissFile), ts.ScriptTarget.Latest, true), fields = [];
  function visit(node) { if (ts.isPropertyAssignment(node) && ["nakshatraAnalysis", "lagnaAnalysis"].includes(node.name.getText(swissTree))) fields.push(node.getText(swissTree)); ts.forEachChild(node, visit); }
  visit(swissTree);
  const swiss = evaluate("export function text(moonNakshatra,kundli){return {" + fields.join(",") + "};}", swissFile);
  for (const detail of [0, 1, 29.876]) {
    for (const locale of editions) for (const type of ["nakshatra", "lagna"]) {
      const row = byId.get("customer.result.analysis.own." + type), template = locale === "en" ? row.source : seeds.get(locale + ":" + row.id);
      assert.equal(template.replaceAll("{value}", "Sample").replaceAll("{detail}", String(detail)).replaceAll("{detailFixed2}", detail.toFixed(2)), own.analysisText(locale, type, "Sample", detail)); runtimeValues++;
    }
    const result = swiss.text({ name: "Sample", pada: detail }, { ascendant: { rashi: "Sample", degreeInSign: detail } });
    for (const field of Object.keys(result)) {
      const template = byId.get("customer.result.analysis.swiss." + field).source;
      assert.equal(template.replaceAll("{name}", "Sample").replaceAll("{pada}", String(detail)).replaceAll("{rashi}", "Sample").replaceAll("{degreeFixed2}", detail.toFixed(2)), result[field]); runtimeValues++;
    }
  }
});
check("actual calculator metadata across all route consumers", () => {
  const files = fs.readdirSync("app/free-calculators", { withFileTypes: true }).filter(row => row.isDirectory() && fs.existsSync("app/free-calculators/" + row.name + "/page.tsx"));
  assert.equal(files.length, 16);
  for (const row of files) {
    const file = "app/free-calculators/" + row.name + "/page.tsx", slug = row.name.replace(/-calculator$/, "");
    // Only the actual metadata declaration needs executing, so UI import trees
    // do not affect verification of the seo constructor arguments.
    const tree = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
    const statement = tree.statements.find(node => ts.isVariableStatement(node) && node.declarationList.declarations.some(declaration => declaration.name.getText(tree) === "metadata"));
    const metadata = evaluate('import {seo} from "@/lib/seo";\n' + statement.getText(tree), file).metadata;
    expectTable("customer.calculatorMetadata." + slug, { en: [metadata.title, metadata.description] });
  }
});
check("navigation labels retain authored Hindi and exact route destinations", () => {
  const navigation = runtime("components/seo/internal-links.tsx");
  for (const locale of ["en", "hi"]) {
    const page = dom(navigation.SeoInternalLinks, { locale });
    for (const row of navigation.links[locale]) assert.ok(page.querySelectorAll("a").some(anchor => anchor.getAttribute("href") === row.href && anchor.text === row.label));
    const captured = actual.units.filter(row => row.id.startsWith("customer.navigation.")).map(row => locale === "en" ? row.source : seeds.get(locale + ":" + row.id));
    for (const label of captured) assert.ok(page.text.includes(label));
  }
});
check("bilingual refund link keeps exact rendered words, href and language boundaries", () => {
  const file = "components/expert-customer-workspace.tsx", tree = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
  let node;
  function visit(part) { if (ts.isJsxElement(part) && part.openingElement.tagName.getText(tree) === "Link" && part.openingElement.attributes.properties.some(attribute => attribute.name?.getText(tree) === "href" && attribute.initializer?.text === "/refund-policy")) node = part; ts.forEachChild(part, visit); }
  visit(tree); assert.ok(node);
  const Probe = evaluate('import Link from "next/link"; export default function Probe(){return ' + node.getText(tree) + ';}', file).default;
  for (const locale of editions) {
    currentLocale = locale; const page = dom(Probe), anchor = page.querySelector("a");
    assert.equal(anchor.text, "Refund policy / धनवापसी नीति"); assert.equal(anchor.getAttribute("href"), "/refund-policy");
    assert.equal(anchor.querySelector('[lang="en"]').text, "Refund policy"); assert.equal(anchor.querySelector('[lang="hi"]').text, "धनवापसी नीति");
  }
  const record = actual.evidence.records.find(row => row.preservesBilingualDisplay);
  assert.equal(record.source.replace("{literal1}", record.literals.literal1.text), "Refund policy / धनवापसी नीति");
});
check("all guide wrapper labels and preview disclosure come from actual JSX", () => {
  const file = "components/seo/kundli-education-page.tsx", tree = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true), expressions = [];
  function visit(node) {
    if (ts.isJsxAttribute(node) && node.name.getText(tree) === "aria-label") expressions.push(node.initializer.expression.getText(tree));
    if (ts.isJsxElement(node) && ["p", "h2"].includes(node.openingElement.tagName.getText(tree))) {
      const expression = node.children.find(ts.isJsxExpression)?.expression;
      if (expression && ts.isConditionalExpression(expression)) expressions.push(expression.getText(tree));
      if (node.getText(tree).includes("Translation preview;")) expressions.push(JSON.stringify(node.children.map(child => ts.isJsxText(child) ? child.text : "").join("")));
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  const values = evaluate("export function labels(locale){return [" + expressions.join(",") + "];}", file);
  for (const locale of ["en", "hi"]) {
    const expected = values.labels(locale);
    for (const row of actual.units.filter(row => row.id.startsWith("customer.reference.kundli.") || row.source.startsWith("Translation preview;"))) {
      const text = locale === "en" ? row.source : seeds.get(locale + ":" + row.id) ?? row.source;
      assert.ok(expected.includes(text)); runtimeValues++;
    }
  }
});

// Exercise the actual clipboard success/failure handlers without a browser or
// external destination. The fixture navigator only records the chosen URL.
{
  const file = "components/shop/product-share-actions.tsx";
  for (const kind of ["product", "report"]) for (const locale of editions) {
    let feedback = "", clipboardValue, rejectClipboard = false;
    const navigator = { clipboard: { async writeText(value) { clipboardValue = value; if (rejectClipboard) throw Error("Fixture clipboard refusal"); } } };
    const sharing = evaluate(read(file), file, { react: { ...React, useState: initial => [initial, value => { feedback = value; }] } }, navigator);
    const element = sharing.ProductShareActions({ kind, locale, name: "{name}", productUrl: "{productUrl}" });
    const page = parse(renderToStaticMarkup(element)); renderedConsumers++;
    const shared = new URL(page.querySelector("a").getAttribute("href")).searchParams.get("text");
    let click;
    function visit(node) {
      if (!React.isValidElement(node)) return;
      if (node.type === "button") click = node.props.onClick;
      React.Children.forEach(node.props.children, visit);
    }
    visit(element); assert.equal(typeof click, "function");
    await click(); const success = feedback; assert.equal(clipboardValue, "{productUrl}");
    rejectClipboard = true; await click(); const failure = feedback;
    const observed = [page.text, shared, page.querySelector("a").getAttribute("aria-label"), success, failure];
    for (const row of actual.units.filter(row => row.id.startsWith("customer.share." + kind + "."))) {
      const value = locale === "en" ? row.source : seeds.get(locale + ":" + row.id);
      assert.ok(observed.some(text => text.includes(value)), "Actual share branch " + kind + "/" + locale + ": " + row.id); runtimeValues++;
    }
  }
  checks.push("actual product/report sharing text, accessibility and clipboard success/failure in three editions");
}

// Methods/functions in copy source are never executed by the collector.
check("finite interpreter refuses I/O, getters, cycles, prototypes and unknown branches", () => {
  for (const source of [
    'const copy = fetch("https://example.invalid/private");', 'const copy = (() => "text")();',
    'const copy = { get text(){ return "value" } };', 'const copy = { text: "one", text: "two" };',
    'const copy = {__proto__: {text: "value"}};', 'const copy = unknownCopy;', 'const copy = alias; const alias = copy;',
    'const copy = {text: "value"}.constructor;', 'const copy = "value".trim();',
  ]) assert.throws(() => authoredSourceModule("probe.ts", source).table("copy"));
  const unknown = authoredSourceModule("probe.ts", 'function label(value){return value ? "yes" : "no"}', ["label"]);
  assert.throws(() => unknown.call("label", { value: new SourceSlot("value") }));
  assert.throws(() => unknown.call("privateFunction", {}));
  const closure = authoredSourceModule("probe.ts", 'const copy = {label: (value) => `Value ${value}`};');
  assert.equal(closure.invoke(closure.table("copy").label, { value: new SourceSlot("value") }), "Value {value}");
  assert.throws(() => closure.invoke(closure.table("copy").label, {}), /parameters/);
  assert.throws(() => closure.invoke({}, { value: "test" }), /Unknown authored closure/);
  const numeric = authoredSourceModule("probe.ts", 'function label(detail){return `${Number(detail).toFixed(2)} degrees`}', ["label"]);
  assert.throws(() => numeric.call("label", { detail: new SourceSlot("detail") }));
  assert.equal(numeric.call("label", { detail: new SourceSlot("detail") }, { "Number(detail).toFixed(2)": new SourceSlot("fixed2") }), "{fixed2} degrees");
  assert.throws(() => numeric.call("label", { detail: new SourceSlot("detail") }, { "Number(detail).toFixed(3)": new SourceSlot("fixed3") }));
});
check("source movement and expression formatting preserve every new identity and seed", () => {
  const overrides = Object.fromEntries(actual.evidence.sourceFiles.map(file => [file, "\n// Harmless source movement.\n" + read(file)]));
  overrides["components/shop/product-share-actions.tsx"] = overrides["components/shop/product-share-actions.tsx"].replaceAll('isReport?', 'isReport /* source comment */ ?');
  assert.deepEqual(collect(overrides), actual);
});
check("one authored English edit updates exactly its bound source", () => {
  const source = read(focusedFile).replace("Use timing as planning guidance, not a guarantee.", "Use timing as a planning reference, not a guarantee.");
  const changed = collect({ [focusedFile]: source });
  assert.equal(changed.units.length, actual.units.length);
  const removed = actual.units.filter(row => !changed.units.some(other => JSON.stringify(other) === JSON.stringify(row)));
  const added = changed.units.filter(row => !actual.units.some(other => JSON.stringify(other) === JSON.stringify(row)));
  assert.equal(removed.length, 1); assert.equal(added.length, 1);
  assert.ok(removed[0].source.startsWith("Use timing"));
});
check("new private runtime literals never become source records", () => {
  const changed = collect({ [focusedFile]: read(focusedFile) + '\nconst privateRuntimeSample = "PRIVATE_CUSTOMER_SENTINEL";\n' });
  assert.deepEqual(changed, actual);
});
check("changed consumers, constructors and unbound source expressions fail closed", () => {
  const directory = "components/free-calculators-content.tsx", source = read(directory);
  assert.throws(() => collect({ [directory]: source.replace("{item.required[locale]}", "{item.privateText[locale]}") }), /consumer changed/);
  assert.throws(() => collect({ [directory]: source.replace('active("free-kundli"', 'privateCard("free-kundli"') }), /Unbound calculator/);
  assert.throws(() => collect({ [focusedFile]: read(focusedFile).replace('back: "Back to Free Calculators"', 'back: fetchPrivateCopy()') }), /Unsupported authored expression/);
  const refund = "components/expert-customer-workspace.tsx";
  assert.throws(() => collect({ [refund]: read(refund).replace('<span lang="hi">', '<span lang="en">') }), /consumer changed/);
});

const argument = name => { const index = process.argv.indexOf(name); return index < 0 ? undefined : process.argv[index + 1]; };
const baselinePath = argument("--baseline"), corpusPath = argument("--corpus");
let preservation;
if (baselinePath || corpusPath) check("all previous unit objects and authored seed objects remain exact", () => {
  assert.ok(baselinePath && corpusPath, "Use both --baseline and --corpus");
  const baseline = JSON.parse(read(baselinePath)), corpus = JSON.parse(read(corpusPath)), current = new Map(corpus.units.map(row => [row.id, row]));
  for (const row of baseline.units) assert.deepEqual(current.get(row.id), row);
  let count = 0;
  for (const [locale, rows] of Object.entries(baseline.seedTranslations)) for (const [id, row] of Object.entries(rows)) { assert.deepEqual(corpus.seedTranslations[locale]?.[id], row); count++; }
  assert.equal(corpus.units.length - baseline.units.length, actual.units.length);
  assert.deepEqual(corpus.extractionEvidence.customerSources, actual.evidence);
  preservation = { units: baseline.units.length, seeds: count, added: actual.units.length, corpusSha256: corpus.corpusSha256 };
});
const result = { pass: true, checks, newUnits: actual.units.length, runtimeValues, renderedConsumers, preservation,
  boundary: "Source extraction and authored-copy preservation only; no translation, native approval, release or external service qualification." };
const output = argument("--out"); if (output) { fs.mkdirSync(path.dirname(output), { recursive: true }); fs.writeFileSync(output, JSON.stringify(result, null, 2) + "\n"); }
console.log(JSON.stringify(result));
