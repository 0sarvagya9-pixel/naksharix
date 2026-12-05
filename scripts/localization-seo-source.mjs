import { createHash } from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const file = "lib/growth-pages.ts";
const directPages = ["free-kundli", "kundli-matching", "marriage-astrology", "career-astrology", "love-compatibility"];
const faqPages = ["daily-horoscope", "weekly-horoscope", "monthly-horoscope"];
const digest = value => createHash("sha256").update(value).digest("hex").slice(0, 16);
const unwrap = node => {
  while (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) node = node.expression;
  return node;
};

function properties(node, label) {
  node = unwrap(node);
  if (!ts.isObjectLiteralExpression(node)) throw Error("Expected SEO source object: " + label);
  const result = new Map();
  for (const property of node.properties) {
    if (!ts.isPropertyAssignment(property) || !(ts.isStringLiteral(property.name) || ts.isIdentifier(property.name))) throw Error("Nonliteral SEO source field: " + label);
    const key = property.name.text;
    if (result.has(key) || ["__proto__", "prototype", "constructor"].includes(key)) throw Error("Duplicate/unsafe SEO source field: " + label + "." + key);
    result.set(key, property.initializer);
  }
  return result;
}

function text(node, label) {
  if (!node || !(ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) || !node.text.trim()) throw Error("Nonliteral SEO source text: " + label);
  return node.text;
}

function array(node, label) {
  if (!node || !ts.isArrayLiteralExpression(node)) throw Error("Expected SEO source array: " + label);
  return node.elements;
}

// These are the actual consumers of this table. Horoscope titles and bodies
// come from a different module, so only their rendered FAQs are collected here.
// A source-copy handoff does not authorize a translated route or service.
export function captureSeoGrowthSources(read, add) {
  const source = read(file);
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  if (tree.parseDiagnostics.length) throw Error("Cannot parse SEO source table");
  const declarations = [];
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === "growthPages") declarations.push(node);
    ts.forEachChild(node, visit);
  }
  visit(tree);
  if (declarations.length !== 1) throw Error("Expected one growthPages source table");
  const pages = properties(declarations[0].initializer, "growthPages");
  const records = [], excluded = [], consumers = [];
  const emitted = new Set();
  function emit(page, field, value, role, context = {}) {
    if (/\p{Script=Devanagari}/u.test(value)) throw Error("Non-English text in English SEO source: " + page + "." + field);
    const id = "seo.growth." + page + "." + field;
    if (emitted.has(id)) throw Error("Duplicate SEO semantic source: " + id);
    emitted.add(id);
    const sourceRef = file + "#growthPages." + page + "." + field;
    add(id, value, sourceRef);
    records.push({ id, page, role, sourceRef, ...context });
  }
  for (const page of [...directPages, ...faqPages]) {
    if (!pages.has(page)) throw Error("Missing rendered growth page: " + page);
    const fields = properties(pages.get(page), page);
    const route = "app/" + page + "/page.tsx";
    const routeSource = read(route);
    const direct = directPages.includes(page);
    // Pin the declared route and its real table lookup, never an unused copy.
    const escaped = page.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (!new RegExp('growthPages\\["' + escaped + '"\\]').test(routeSource)
        || (direct ? !/<SeoGrowthPage\s+page=\{page\}/u.test(routeSource) : !new RegExp('questions=\\{growthPages\\["' + escaped + '"\\]\\.faqs\\}').test(routeSource))) throw Error("SEO source consumer changed: " + route);
    if (text(fields.get("path"), page + ".path") !== "/" + page || text(fields.get("slug"), page + ".slug") !== page) throw Error("SEO route identity changed: " + page);
    consumers.push({ page, path: "/" + page, file: route, fields: direct ? "guide-and-metadata" : "faqs-only" });
    if (direct) {
      for (const key of ["title", "description", "h1", "h2", "intro"]) emit(page, key, text(fields.get(key), page + "." + key), key);
      for (const item of array(fields.get("ctas"), page + ".ctas")) {
        const cta = properties(item, page + ".ctas"), href = text(cta.get("href"), page + ".cta.href"), label = text(cta.get("label"), page + ".cta.label");
        if (/^\/hi(?:\/|$)/u.test(href) && /\p{Script=Devanagari}/u.test(label)) {
          excluded.push({ page, role: "cta", href, reason: "Existing Hindi-language navigation label; not an English source unit." });
          continue;
        }
        emit(page, "cta." + digest(href) + ".label", label, "cta", { href });
      }
      if (fields.has("highlights")) for (const item of array(fields.get("highlights"), page + ".highlights")) {
        const value = text(item, page + ".highlight");
        emit(page, "highlight." + digest(value), value, "highlight");
      }
      if (fields.has("sections")) for (const item of array(fields.get("sections"), page + ".sections")) {
        const section = properties(item, page + ".section"), heading = text(section.get("heading"), page + ".heading"), key = "section." + digest(heading);
        emit(page, key + ".heading", heading, "section-heading");
        emit(page, key + ".body", text(section.get("body"), page + ".body"), "section-body");
      }
    }
    for (const item of array(fields.get("faqs"), page + ".faqs")) {
      if (ts.isSpreadElement(item)) {
        if (page !== "kundli-matching" || item.expression.getText(tree) !== "Object.values(matchingGuideQuestions)") throw Error("Unrecognized SEO FAQ spread: " + page);
        excluded.push({ page, role: "faqs", reason: "matchingGuideQuestions already has eight stable guide.matching.faq source units." });
        continue;
      }
      const faq = properties(item, page + ".faq"), question = text(faq.get("question"), page + ".question"), key = "faq." + digest(question);
      emit(page, key + ".question", question, "faq-question");
      emit(page, key + ".answer", text(faq.get("answer"), page + ".answer"), "faq-answer");
    }
    if (!direct) excluded.push({ page, reason: "Only faqs are consumed; unused growth-table metadata, controls and introductions are not exported." });
  }
  for (const page of pages.keys()) if (![...directPages, ...faqPages].includes(page)) excluded.push({ page, reason: "No declared current growth-table renderer; unused source is not counted." });
  for (const renderer of ["components/seo-growth-page.tsx", "components/horoscope/horoscope-page-shell.tsx"]) read(renderer);
  return { records, consumers, excluded, sourceLanguage: "en", nativeApproval: false, releaseAuthorized: false };
}

export function captureNumerologyReadingSources(read, add) {
  const file = "lib/numerology/reading-guide.ts", source = read(file);
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true), declarations = [];
  if (tree.parseDiagnostics.length) throw Error("Cannot parse numerology reading guide");
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === "numerologyMonthlyGuide") declarations.push(node.initializer);
    ts.forEachChild(node, visit);
  }
  visit(tree);
  if (declarations.length !== 1) throw Error("Expected one numerology reading guide");
  const guide = properties(declarations[0], "numerologyMonthlyGuide"), records = [];
  function emit(key, value) {
    const id = "seo.numerology.monthly." + key, sourceRef = file + "#numerologyMonthlyGuide." + key;
    add(id, value, sourceRef);
    records.push({ id, sourceRef });
  }
  for (const key of ["heading", "intro"]) emit(key, text(guide.get(key), key));
  for (const [key, section] of properties(guide.get("sections"), "sections")) {
    const pair = properties(section, "sections." + key);
    for (const field of ["question", "answer"]) emit("sections." + key + "." + field, text(pair.get(field), field));
  }
  for (const link of array(guide.get("links"), "links")) {
    const fields = properties(link, "link"), href = text(fields.get("href"), "href");
    emit("link." + digest(href) + ".label", text(fields.get("label"), "label"));
  }
  const route = "app/numerology-monthly-horoscope/page.tsx";
  if (!/<NumerologyReadingGuide\s*\/>/u.test(read(route))) throw Error("Numerology reading guide is not rendered");
  read("components/seo/numerology-reading-guide.tsx");
  return { records, route, sourceLanguage: "en", nativeApproval: false, releaseAuthorized: false };
}
