/** Build an offline SEO ontology from this checkout's editorial and product sources. */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import htmlParser from "next/dist/compiled/node-html-parser/index.js";
import { inScopeLanguageRegistry } from "../../lib/global-languages.mjs";
import { addEngineConcepts, addEditorialCandidates } from "./inventory-research.mjs";
import { sourceReferenceConcepts } from "../knowledge/seo-reference-concepts.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const files = new Map();
const modules = new Map();
const topics = new Map();
const candidates = [];
const origin = "https://www.naksharix.com";
const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function source(file) {
  if (!files.has(file)) files.set(file, readFileSync(path.join(root, file), "utf8"));
  return files.get(file);
}

function data(file) {
  if (!file.startsWith("lib/") || path.posix.normalize(file) !== file) {
    throw new Error(`SEO inventory may only load repository data modules: ${file}`);
  }
  if (!modules.has(file)) {
    const compiledModule = { exports: {} };
    const compiled = ts.transpileModule(source(file), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
    }).outputText;
    const load = name => {
      if (!name.startsWith("@/lib/") && !name.startsWith(".")) {
        throw new Error(`Unexpected dependency in SEO data source ${file}: ${name}`);
      }
      const target = name.startsWith("@/") ? name.slice(2) : path.posix.join(path.posix.dirname(file), name);
      return data([target, target + ".ts", target + "/index.ts"].find(item => item.endsWith(".ts")
        && existsSync(path.join(root, item))) ?? target);
    };
    modules.set(file, compiledModule);
    new Function("require", "module", "exports", compiled)(load, compiledModule, compiledModule.exports);
  }
  return modules.get(file).exports;
}

function syntax(file) {
  return ts.createSourceFile(file, source(file), ts.ScriptTarget.Latest, true);
}

function findNode(node, predicate) {
  return predicate(node) ? node : ts.forEachChild(node, child => findNode(child, predicate));
}

function declared(file, name) {
  const node = findNode(syntax(file), item => ts.isVariableDeclaration(item)
    && ts.isIdentifier(item.name) && item.name.text === name);
  return node?.initializer && (ts.isAsExpression(node.initializer) ? node.initializer.expression : node.initializer);
}

function literalObjectRows(file, name, fields) {
  const node = declared(file, name);
  if (!node || !ts.isArrayLiteralExpression(node)) throw new Error(`Expected object array: ${file}#${name}`);
  return node.elements.map(element => {
    if (!ts.isObjectLiteralExpression(element)) throw new Error(`Expected an object in ${file}#${name}`);
    const pairs = element.properties.filter(property => ts.isPropertyAssignment(property)
      && fields.includes(property.name.getText())).map(property => {
      const value = property.initializer;
      if (ts.isArrayLiteralExpression(value) && value.elements.every(ts.isStringLiteral)) {
        return [property.name.getText(), value.elements.map(item => item.text)];
      }
      if (!ts.isStringLiteral(value)) throw new Error(`Expected a literal in ${file}#${name}.${property.name.getText()}`);
      return [property.name.getText(), value.text];
    });
    return Object.fromEntries(pairs);
  });
}

function visibleHeadings(file) {
  const headings = [];
  function visit(node) {
    if (ts.isJsxElement(node) && /^(?:h[1-3]|dt|summary)$/.test(node.openingElement.tagName.getText())) {
      const copy = node.children.map(child => {
        if (ts.isJsxText(child)) return { raw: child.text, rendered: htmlParser.parse(child.text).text };
        if (ts.isJsxExpression(child) && child.expression && ts.isStringLiteral(child.expression)) {
          return { raw: child.expression.text, rendered: child.expression.text };
        }
        return null;
      });
      if (copy.every(Boolean)) {
        const joined = field => copy.map(item => item[field]).join("").replace(/\s+/g, " ").trim();
        const phrase = joined("rendered"), original = joined("raw");
        if (phrase) headings.push({ phrase, sourceSpelling: phrase !== original ? original : undefined });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(syntax(file));
  return headings.filter(Boolean);
}

function literalArray(file, name) {
  const node = declared(file, name);
  if (!node || !ts.isArrayLiteralExpression(node) || !node.elements.every(ts.isStringLiteral)) {
    throw new Error(`Expected string array: ${file}#${name}`);
  }
  return node.elements.map(item => item.text);
}

function literalPageTitle(file) {
  const node = declared(file, "metadata");
  const object = node && (ts.isCallExpression(node) ? node.arguments[0] : node);
  if (!object || !ts.isObjectLiteralExpression(object)) return undefined;
  const title = object.properties.find(property => ts.isPropertyAssignment(property)
    && property.name.getText() === "title" && ts.isStringLiteral(property.initializer));
  return title?.initializer.text.replace(/\s+(?:[|–—]|-)\s+Naksharix$/i, "");
}

function addTopic(id, kind, label, evidence, { availability = "reference", targets = {}, parent, attributes } = {}) {
  if (topics.has(id) || typeof label !== "string" || !label.trim()) throw new Error(`Invalid SEO topic: ${id}`);
  const topic = { id, kind, label, evidence, availability, targets, ...(parent && { parent }), ...(attributes && { attributes }) };
  topics.set(id, topic);
  return topic;
}

function addCandidate(topic, locale, text, kind = "canonical", intent = "informational", evidence = topic.evidence, sourceSpelling) {
  if (typeof text === "string" && text.trim()) candidates.push({
    topic: topic.id, locale, text, kind, intent, evidence, ...(sourceSpelling && { sourceSpelling })
  });
}

function addNames(topic, names, intent) {
  // Existing fallback data often repeats the English value exactly.
  addCandidate(topic, "en", names.en, "canonical", intent);
  for (const locale of ["hi", "hinglish"]) {
    if (names[locale]?.normalize("NFKC").toLowerCase() !== names.en?.normalize("NFKC").toLowerCase()) {
      addCandidate(topic, locale, names[locale], "canonical", intent);
    }
  }
}

const seo = data("lib/seo-localization.ts");
const education = data("lib/kundli-education.ts");
const sitemapFile = "app/sitemap.ts";
const staticRoutes = new Set(literalArray(sitemapFile, "staticRoutes").map(route => route || "/"));
const seasonalFile = "lib/seo-seasonal.ts";
const seasonal = data(seasonalFile);
const seasonalCopyFile = "lib/seo-seasonal-copy.ts";
const { seasonalCopy } = data(seasonalCopyFile);
const growthFile = "lib/growth-pages.ts";
const { growthPages } = data(growthFile);
const siteSearchFile = "lib/search/public-catalogue.ts";
const { publicSearchTools, publicSearchGuides } = data(siteSearchFile);
const horoscopeFile = "lib/horoscope/constants.ts";
const { zodiacOptions, horoscopePageConfig } = data(horoscopeFile);

function localeTargets(route) {
  const alternates = seo.publishedSeoAlternates(route, origin);
  if (!alternates) return { en: route };
  return Object.fromEntries(Object.entries(alternates)
    .filter(([locale]) => locale !== "x-default")
    .map(([locale, value]) => [locale, new URL(value).pathname]));
}

const canonicalPairByTranslatedPath = new Set(seo.publishedSeoPairs.map(pair => pair.hi));
const passageFile = "lib/search/answer-passages.ts";
const { indexedPassages, renderedGrowthGuideKeys } = data(passageFile);
const { answerAnchor } = data("lib/search/answer-anchor.ts");
const renderedGrowth = new Set(renderedGrowthGuideKeys.map(key => growthPages[key].path));
const growthByPath = new Map(Object.values(growthPages).map(page => [page.path, page]));
const searchByPath = new Map(publicSearchTools.map(tool => [tool.href, tool]));
const horoscopeByPath = new Map(Object.values(horoscopePageConfig).map(page => [page.path, page]));
const seasonalByPath = new Map(Object.entries(seasonal.seasonalPaths).map(([key, routes]) => [routes.en, seasonalCopy[key]]));
const pageTopic = route => "page:" + (route === "/" ? "home" : route.slice(1).replaceAll("/", ":"));

for (const route of staticRoutes) {
  if (canonicalPairByTranslatedPath.has(route) || route.startsWith("/hi/")) continue;
  const file = `app${route === "/" ? "" : route}/page.tsx`;
  if (!existsSync(path.join(root, file))) throw new Error(`Sitemap source route missing a page: ${route}`);
  const growth = renderedGrowth.has(route) ? growthByPath.get(route) : undefined;
  const tool = searchByPath.get(route);
  const horoscope = horoscopeByPath.get(route);
  const copy = seasonalByPath.get(route);
  const title = copy?.en.title ?? horoscope?.titles.en ?? growth?.h1 ?? tool?.title.en ?? literalPageTitle(file);
  const evidence = copy ? seasonalCopyFile : horoscope ? horoscopeFile : growth ? growthFile : tool ? siteSearchFile : file;
  const kind = route.endsWith("-calculator") ? "calculator" : copy ? "seasonal-page" : "page";
  const topic = addTopic(pageTopic(route), kind, title ?? route, evidence, { availability: "indexed_source", targets: localeTargets(route) });
  addNames(topic, horoscope?.titles ?? tool?.title ?? { en: title });
  if (growth) for (const faq of growth.faqs) addCandidate(topic, "en", faq.question, "question", "informational");
  if (copy) for (const locale of ["en", "hi"]) {
    addCandidate(topic, locale, copy[locale].title);
    for (const [heading] of copy[locale].sections) {
      if (heading.endsWith("?")) addCandidate(topic, locale, heading, "question", "seasonal");
      else if (/(?:snan|ekadashi|purnima|amavasya|vivah|eclipse|स्नान|एकादशी|पूर्णिमा|अमावस्या|विवाह|ग्रहण)/iu.test(heading)) {
        addCandidate(topic, locale, heading, "intent_phrase", "seasonal");
      }
    }
  }
  const hindiTarget = topic.targets.hi;
  const hindiFile = hindiTarget && `app${hindiTarget}/page.tsx`;
  if (hindiFile && existsSync(path.join(root, hindiFile)) && !copy) {
    addCandidate(topic, "hi", literalPageTitle(hindiFile), "canonical", "informational", hindiFile);
  }
}

const educationFile = "lib/kundli-education.ts";
const guide = addTopic("guide:kundli-explained", "education", education.kundliEducation.en.title, educationFile,
  { availability: "indexed_source", targets: localeTargets(education.kundliGuidePath("en")) });
for (const locale of education.kundliGuideLanguages) {
  const copy = education.kundliEducation[locale];
  addCandidate(guide, locale, copy.title);
  for (const [heading] of copy.sections) {
    addCandidate(guide, locale, heading, heading.endsWith("?") ? "question" : "intent_phrase", "informational");
  }
  for (const [question] of copy.faq) addCandidate(guide, locale, question, "question");
}
addCandidate(guide, "en", "Vedic birth chart", "synonym");
addCandidate(guide, "en", "Janam Kundali", "alternate_spelling");
addCandidate(guide, "en", "Janmapatri", "synonym");

const catalogueFile = "lib/manual-catalogue.ts";
const { manualReports, shopProducts } = data(catalogueFile);
for (const report of manualReports) {
  const topic = addTopic(`report:${report.slug}`, "report", report.name.en, catalogueFile, {
    availability: "indexed_source", targets: { en: `/reports/${report.slug}` }, parent: "page:reports",
    attributes: { category: report.category }
  });
  addNames(topic, report.name, "commercial");
}
for (const product of shopProducts) {
  const active = product.status === "active";
  const topic = addTopic(`product:${product.slug}`, "product", product.name.en, catalogueFile, {
    availability: active ? "runtime_gated" : "held",
    parent: "page:shop",
    attributes: { category: product.category, sourceStatus: product.status, conditionalPath: `/shop/${product.slug}` }
  });
  addNames(topic, product.name, active ? "commercial" : "informational");
}
const blogFile = "lib/blog-content.ts";
const { blogPosts, blogCategories } = data(blogFile);
for (const entry of blogCategories) {
  addCandidate(addTopic(`blog-category:${entry.slug}`, "education-category", entry.name, blogFile, {
    availability: "indexed_source", targets: { en: `/blog/category/${entry.slug}` }, parent: "page:blog"
  }), "en", entry.name, "related");
}
for (const post of blogPosts) {
  const topic = addTopic(`article:${post.slug}`, "education", post.title, blogFile, {
    availability: "indexed_source", targets: { en: `/blog/${post.slug}` }, parent: "page:blog"
  });
  addCandidate(topic, "en", post.title);
  for (const { heading } of post.sections) {
    if (heading.endsWith("?")) addCandidate(topic, "en", heading, "question");
  }
}

const digitalFile = "lib/digital-packages/catalogue.ts";
for (const item of data(digitalFile).packageDefinitions) {
  const topic = addTopic(`digital-package:${item.key}`, "digital-package", item.title, digitalFile, {
    availability: "private", attributes: { productLanguage: item.language }
  });
  addCandidate(topic, "en", item.title);
}

for (const item of zodiacOptions) {
  const topic = addTopic(`rashi:${item.slug}`, "zodiac-sign", item.value, horoscopeFile, {
    availability: "indexed_source", targets: { en: `/horoscope/${item.slug}` }, parent: "page:zodiac"
  });
  addCandidate(topic, "en", item.value);
  addCandidate(topic, "hi", item.labels.hi);
  addCandidate(topic, "hinglish", item.labels.hinglish.split(" / ")[1], "transliteration");
  for (const [period, page] of Object.entries(horoscopePageConfig).filter(([, item]) => item.selectorType === "zodiac")) {
    addTopic(`horoscope:${period}:${item.slug}`, "horoscope-selector", `${item.value} — ${page.titles.en}`, horoscopeFile,
      { parent: topic.id, attributes: { period, toolPath: page.path } });
  }
}

const constantsFile = "lib/astrology/constants.ts";
const { planets, tarotDeck } = data(constantsFile);
const validationFile = "lib/validations/astrology.ts";
function enumOptions(schema, property) {
  const node = findNode(declared(validationFile, schema), item => ts.isPropertyAssignment(item)
    && item.name.getText() === property);
  const array = findNode(node, ts.isArrayLiteralExpression);
  if (!array.elements.every(ts.isStringLiteral)) throw new Error(`Unexpected SEO enum: ${schema}.${property}`);
  return array.elements.map(item => item.text);
}
const forecastPeriods = enumOptions("horoscopeRequestSchema", "period");
const forecastCategories = enumOptions("horoscopeRequestSchema", "category");
for (const sign of zodiacOptions) for (const period of forecastPeriods) for (const category of forecastCategories) {
  addTopic(`horoscope-selection:${sign.slug}:${period}:${category}`, "horoscope-category", `${sign.value} ${period} ${category}`,
    validationFile, { parent: `rashi:${sign.slug}`, attributes: { period, category } });
}
for (const spread of enumOptions("tarotSchema", "spread")) {
  addTopic(`tarot-spread:${spread}`, "tarot-spread", `${spread} Tarot spread`, validationFile, { parent: "page:tarot" });
}
const planetIds = new Map(planets.map(planet => [planet, `graha:${slug(planet)}`]));
const planetAliasFile = "app/free-calculators/dasha-calculator/page.tsx";
const aliases = new Map();
for (const row of declared(planetAliasFile, "periods").elements) {
  const match = row.elements[0].text.match(/^(.+) \(([^)]+)\)$/);
  if (match) aliases.set(match[1], match[2]);
}
for (const [planet, id] of planetIds) {
  const topic = addTopic(id, "graha", planet, constantsFile);
  addCandidate(topic, "en", planet);
  addCandidate(topic, "hinglish", aliases.get(planet), "transliteration", "informational", planetAliasFile);
}
for (const card of tarotDeck) {
  const topic = addTopic(`tarot-card:${slug(card)}`, "tarot-card", card, constantsFile, { parent: "page:tarot" });
  addCandidate(topic, "en", card);
}

const nakshatraFile = "lib/astrology/own-engine/nakshatra.ts";
const mansionDirectory = data("lib/nakshatra/directory.ts").nakshatraDirectory;
const mansionPage = source("app/nakshatra/[slug]/page.tsx");
if (!mansionPage.includes("index: false") || !mansionPage.includes("nakshatraDirectory.map")) {
  throw new Error("Review Nakshatra directory visibility before generating protected names");
}
for (const [index, name] of data(nakshatraFile).nakshatras.entries()) {
  const id = `nakshatra:${slug(name)}`;
  const guide = mansionDirectory[index];
  if (guide.name !== name || guide.slug !== slug(name)) throw new Error("Nakshatra directory differs from the engine");
  const topic = addTopic(id, "nakshatra", name, nakshatraFile, {
    parent: "page:nakshatra", attributes: { directoryPath: `/nakshatra/${guide.slug}`, ordinal: index + 1,
      hindi: guide.hindi, names: guide.aliases ?? [], robots: "noindex,follow" }
  });
  addCandidate(topic, "en", name);
  if (name === "Shatabhisha") {
    const guideFile = "components/seo/shatabhisha-guide.tsx";
    const heading = "The four Shatabhisha padas";
    if (!visibleHeadings(guideFile).some(item => item.phrase === heading)) throw new Error("Shatabhisha editorial passage is missing");
    topic.attributes = { ...topic.attributes, editorialIndexStatus: "noindex_pending_review", editorialSource: guideFile };
    addCandidate(topic, "en", heading, "intent_phrase", "informational", guideFile);
  }
  for (let pada = 1; pada <= 4; pada++) {
    addTopic(`${id}:pada-${pada}`, "nakshatra-pada", `${name} Pada ${pada}`, nakshatraFile,
      { parent: id, attributes: { pada } });
  }
}

const dashaFile = "lib/astrology/premium-engine/dasha.ts";
const { VIMSHOTTARI_SEQUENCE } = data(dashaFile);
const dashaRoot = addTopic("dasha:vimshottari", "dasha-system", "Vimshottari Dasha", dashaFile, {
  targets: { en: "/blog/vimshottari-dasha-timeline" }
});
addCandidate(dashaRoot, "en", "Vimshottari Dasha");
function periods(sequence, parent, lords = []) {
  const level = ["Mahadasha", "Antardasha", "Pratyantardasha"][lords.length];
  for (const { lord } of sequence) {
    const chain = [...lords, lord];
    const topic = addTopic(`dasha:${chain.map(slug).join(":")}`, slug(level),
      chain.map((graha, index) => `${graha} ${["Mahadasha", "Antardasha", "Pratyantardasha"][index]}`).join(" / "),
      dashaFile, { parent, attributes: { lords: chain.map(graha => planetIds.get(graha)) } });
    if (chain.length < 3) periods(sequence, topic.id, chain);
  }
}
periods(VIMSHOTTARI_SEQUENCE, dashaRoot.id);

const vargaFile = "lib/astrology/varga/engine.ts";
const vargaPartitionFile = "lib/astrology/varga/partition.ts";
const { CLASSICAL_VARGA_KEYS, classicalVargaCoordinates } = data(vargaPartitionFile);
for (const chart of data(vargaFile).VARGA_CHART_DEFINITIONS) {
  const topic = addTopic(`varga:${slug(chart.key)}`, "varga-chart", `${chart.key} — ${chart.label}`, vargaFile, {
    availability: chart.publicEnabled ? "reference" : "held",
    attributes: { formulaVerified: chart.formulaVerified, implementationStatus: chart.implementationStatus }
  });
  if (CLASSICAL_VARGA_KEYS.includes(chart.key)) for (const [planet, graha] of planetIds) {
    addTopic(`${topic.id}:${slug(planet)}`, "varga-placement", `${planet} placement in ${chart.key}`, vargaFile, {
      parent: topic.id, availability: topic.availability, attributes: { graha }
    });
  }
}

const houseFile = "lib/astrology/core-calculations.ts";
for (let house = 1; house <= 12; house++) {
  const id = `bhava:${house}`;
  addTopic(id, "house", `House ${house}`, houseFile, { parent: "guide:kundli-explained" });
  for (const [planet, graha] of planetIds) {
    addTopic(`placement:${slug(planet)}:house-${house}`, "planetary-placement", `${planet} in house ${house}`, houseFile,
      { parent: id, attributes: { graha } });
  }
}
const yogaFunction = findNode(syntax(houseFile), node => ts.isFunctionDeclaration(node) && node.name?.text === "detectBasicYogas");
for (const yoga of yogaFunction.body.statements.find(node => ts.isVariableStatement(node)
  && node.declarationList.declarations[0].name.getText() === "checks").declarationList.declarations[0].initializer.elements) {
  const label = yoga.arguments[0].text;
  addCandidate(addTopic(`kundli-yoga:${slug(label)}`, "kundli-yoga", label, houseFile), "en", label);
}
for (const planet of planets) {
  addTopic(`transit:${slug(planet)}`, "planetary-transit", `${planet} transit`, "lib/astrology/transit/engine.ts", {
    parent: "page:transits", availability: "held", attributes: { graha: planetIds.get(planet), event: "sign_ingress" }
  });
}
for (const [id, label, route] of [
  ["manglik", "Manglik Dosha", "/free-calculators/manglik-calculator"],
  ["kaal-sarp", "Kaal Sarp Dosha", null]
]) {
  const topic = addTopic(`dosha:${id}`, "dosha", label, houseFile, {
    targets: route ? { en: route } : {}, parent: "guide:kundli-explained"
  });
  addCandidate(topic, "en", label);
}
for (const [id, label, parent, first, second] of [
  ["sun-mercury", "Sun and Mercury conjunction", "budh-aditya-yoga", "Sun", "Mercury"],
  ["moon-mars", "Moon and Mars conjunction", "chandra-mangal-yoga", "Moon", "Mars"]
]) {
  addTopic(`conjunction:${id}`, "conjunction-reference", label, houseFile, {
    parent: `kundli-yoga:${parent}`, attributes: { grahas: [planetIds.get(first), planetIds.get(second)], supportedCondition: "same sign or house" }
  });
}

const matchingFile = "lib/growth-pages.ts";
for (const factor of ["Varna", "Vashya", "Tara", "Yoni", "Graha Maitri", "Gana", "Bhakoot", "Nadi"]) {
  const topic = addTopic(`ashtakoota:${slug(factor)}`, "compatibility-factor", factor, matchingFile,
    { parent: "page:kundli-matching" });
  addCandidate(topic, "en", `${factor} in Guna Milan`, "intent_phrase");
}

const lunarFieldsFile = "lib/astrology/own-engine/panchang-lunar.ts";
const panchangFile = existsSync(path.join(root, lunarFieldsFile)) ? lunarFieldsFile : "lib/astrology/own-engine/panchang.ts";
const tithis = literalArray(panchangFile, "tithis");
const panchangGroups = [
  ["tithi", [...new Set(tithis)]],
  ["panchang-yoga", literalArray(panchangFile, "yogas")],
  ["karana", [...literalArray(panchangFile, "repeatingKaranas"), "Kimstughna", "Shakuni", "Chatushpada", "Naga"]]
];
for (const [kind, values] of panchangGroups) for (const value of values) {
  addCandidate(addTopic(`${kind}:${slug(value)}`, kind, value, panchangFile, { parent: "page:panchang" }), "en", value);
}
for (const [index, name] of tithis.entries()) {
  const paksha = index < 15 ? "Shukla Paksha" : "Krishna Paksha";
  addTopic(`tithi:${slug(name)}:${slug(paksha)}`, "tithi-paksha", `${paksha} ${name}`, panchangFile,
    { parent: `tithi:${slug(name)}` });
}
const muhuratFile = "app/shubh-muhurat/page.tsx";
for (const label of literalArray(muhuratFile, "categories")) {
  addCandidate(addTopic(`muhurat:${slug(label)}`, "muhurat-category", label, muhuratFile, {
    parent: "page:shubh-muhurat"
  }), "en", label);
}

const pujaFile = "lib/puja/service-catalogue.ts";
const { pujaTopics, kumbhEvents, KUMBH_2027_SOURCE } = data(pujaFile);
for (const puja of pujaTopics) {
  const topic = addTopic(`puja:${puja.id}`, "puja-topic", puja.name, pujaFile, {
    availability: "runtime_gated", attributes: { category: puja.category }
  });
  addCandidate(topic, "en", puja.name);
}
for (const event of kumbhEvents) {
  addCandidate(addTopic(`kumbh:${event.id}`, "kumbh-event", event.eventTitle, pujaFile, {
    parent: "page:kumbh-mela-2027", attributes: { date: event.date, city: event.city, reference: KUMBH_2027_SOURCE }
  }), "en", event.eventTitle, "canonical", "seasonal");
}
const observanceFile = "lib/puja/observances.ts";
for (const event of data(observanceFile).pujaObservances) {
  const parent = `festival:${slug(event.name)}`;
  if (!topics.has(parent)) {
    const topic = addTopic(parent, "festival", event.name, observanceFile, { parent: "page:festival-calendar" });
    addCandidate(topic, "en", event.name, "canonical", "seasonal");
    addCandidate(topic, "hi", seasonal.festivalHindi[event.name], "canonical", "seasonal", seasonalFile);
  }
  addTopic(`observance:${event.id}`, "festival-observance", `${event.name} — ${event.date}`, observanceFile,
    { parent, attributes: { date: event.date, reference: event.sourceUrl } });
}
for (const eclipse of seasonal.indiaEclipseDates) {
  const topic = addTopic(`eclipse:${eclipse.date}`, "eclipse", eclipse.en, seasonalFile, {
    parent: "page:grahan-2027", attributes: { date: eclipse.date, reference: eclipse.source }
  });
  addCandidate(topic, "en", eclipse.en, "canonical", "seasonal");
  addCandidate(topic, "hi", eclipse.hi, "canonical", "seasonal");
}

const numerologyFile = "lib/numerology/index.ts";
for (let number = 1; number <= 9; number++) {
  addTopic(`numerology:${number}`, "numerology-number", `Numerology number ${number}`, numerologyFile, { parent: "page:numerology" });
}

const matchingEngineFile = "lib/matching/kundli-matching.ts";
const nakshatraRefs = literalObjectRows(matchingEngineFile, "NAKSHATRA_REFS", ["name", "hindi", "lord", "gana", "nadi", "yoni", "aliases"]);
addEngineConcepts({
  addTopic, addCandidate, topics, slug, zodiacOptions, planetIds, CLASSICAL_VARGA_KEYS, classicalVargaCoordinates,
  vargaPartitionFile, matchingEngineFile, nakshatraRefs, source, data, literalArray, staticRoutes
});
addEditorialCandidates({
  addTopic, addCandidate, topics, source, pageTopic, blogPosts, blogFile, visibleHeadings, staticRoutes,
  seasonal, seasonalFile, seasonalCopyFile, brandAnswers: data("lib/seo-brand.ts").brandAnswers
});

// Reconcile additive reference concepts without regenerating keyword phrases
// or treating source-page identity as permission to publish a held service.
for (const entry of sourceReferenceConcepts({ load: data, read: source })) {
  for (const dependency of entry.sourceDependencies) source(dependency);
  addTopic(entry.id, entry.kind, entry.label, entry.evidence, {
    availability: entry.availability, targets: entry.targets, parent: entry.parent,
    attributes: { ...entry.attributes, sourceDependencies: entry.sourceDependencies }
  });
}
source("scripts/knowledge/seo-reference-concepts.mjs");

// Only count phrases from a visible passage with a named destination and a direct site-search answer.
const articleTargets = new Map();
for (const entry of topics.values()) {
  if (entry.kind !== "education" && !entry.id.startsWith("page:")) continue;
  for (const [locale, route] of Object.entries(entry.targets)) articleTargets.set(locale + ":" + route, entry);
}
// A search alias can point to a document in another language by user intent.
// Keep the input language separate and leave the page's hreflang/canonical unaffected.
const guideAliases = [];
for (const guide of publicSearchGuides) {
  const pageLocale = guide.href.startsWith("/hi/") ? "hi" : "en";
  const topic = articleTargets.get(pageLocale + ":" + guide.href);
  if (!topic) throw new Error("Search guide has no canonical source target: " + guide.href);
  for (const term of guide.keywords) {
    const romanHindi = /^(?:(?:kundali|kundli) )?(?:guna|gun) milan$/i.test(term);
    const queryLocale = /\p{Script=Devanagari}/u.test(term) ? "hi" : romanHindi ? "hinglish" : "en";
    addCandidate(topic, queryLocale, term, "onsite_alias", "navigational", siteSearchFile);
    guideAliases.push({ topic: topic.id, locale: queryLocale, pageLocale, path: guide.href, text: term });
  }
}
const measuredNavigationFile = "lib/search/measured-navigation.ts";
const { measuredNavigation } = data(measuredNavigationFile);
for (const { text, locale, path: route, validFrom, validThrough } of measuredNavigation) {
  const pageLocale = route.startsWith("/hi/") ? "hi" : "en";
  const topic = articleTargets.get(pageLocale + ":" + route);
  if (!topic) throw new Error("Measured search destination missing: " + route);
  addCandidate(topic, locale, text, "onsite_alias", "navigational", measuredNavigationFile);
  guideAliases.push({ topic: topic.id, locale, pageLocale, path: route, text, ...(validFrom ? { validFrom, validThrough } : {}) });
}
const matchingIntentFile = "lib/search/matching-input-intents.ts";
if (existsSync(path.join(root, matchingIntentFile))) {
  const { matchingInputIntents } = data(matchingIntentFile);
  const guideSource = source("components/public-reading-guide.tsx");
  for (const { text, locale, path: route, heading, anchor } of matchingInputIntents) {
    const topic = articleTargets.get(locale + ":" + route);
    if (!topic || !guideSource.includes(JSON.stringify(heading)) || anchor !== answerAnchor(heading)) {
      throw new Error("Unresolved matching input intent for " + text);
    }
    addCandidate(topic, locale, text, "onsite_alias", "navigational", matchingIntentFile);
    guideAliases.push({ topic: topic.id, locale, pageLocale: locale, path: route, text, heading, anchor });
  }
}
const existingPhrases = new Set(candidates.map(row => JSON.stringify([row.topic, row.locale, row.text])));
const answerPlacements = [];
for (const row of indexedPassages) {
  const topic = articleTargets.get(row.locale + ":" + row.path);
  if (!topic || !row.answer.trim() || !row.heading.trim()) throw new Error("Invalid answer passage on " + row.path);
  const key = JSON.stringify([topic.id, row.locale, row.heading]);
  if (!existingPhrases.has(key)) {
    addCandidate(topic, row.locale, row.heading, row.heading.endsWith("?") ? "question" : "intent_phrase",
      "informational", row.source);
    existingPhrases.add(key);
  }
  answerPlacements.push({ topic: topic.id, locale: row.locale, path: row.path, text: row.heading,
    anchor: answerAnchor(row.heading), answerSha256: createHash("sha256").update(row.answer).digest("hex") });
}
for (const consumer of ["app/search/page.tsx", "app/blog/[slug]/page.tsx", "components/seo-growth-page.tsx",
  "components/seo/kundli-education-page.tsx", "components/seo/seasonal-guides.tsx"]) source(consumer);

for (const topic of topics.values()) {
  if (topic.parent && !topics.has(topic.parent)) throw new Error(`Unresolved SEO parent ${topic.parent} for ${topic.id}`);
  source(topic.evidence);
}
for (const candidate of candidates) source(candidate.evidence);
source("lib/global-languages.mjs");
source("scripts/seo/inventory.mjs");
source("scripts/seo/inventory-research.mjs");

const inventory = {
  version: 1,
  baselineCommit: execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(),
  locales: inScopeLanguageRegistry.map(({ code, name, direction }) => ({ code, name, direction })),
  sourceDigests: Object.fromEntries([...files].sort(([a], [b]) => a.localeCompare(b))
    .map(([file, value]) => [file, createHash("sha256").update(value).digest("hex")])),
  topics: [...topics.values()],
  candidates,
  answerPlacements,
  guideAliases
};
const output = process.argv[2];
if (!output) throw new Error("Usage: node scripts/seo/inventory.mjs OUTPUT.json");
writeFileSync(output, JSON.stringify(inventory));
console.log(JSON.stringify({ output, topics: topics.size, sourceCandidates: candidates.length, locales: inventory.locales.length }));
