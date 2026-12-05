/** Complete explicitly bound customer calculator/reference/sharing sources. */
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { authoredSourceModule, SourceSlot, unwrapSource } from "./localization-static-source.mjs";
import { collectJsxSource } from "./localization-jsx-source.mjs";
import { captureFocusedResultSources } from "./localization-result-source.mjs";
const require = createRequire(import.meta.url), ts = require("typescript");
const hash = value => createHash("sha256").update(value).digest("hex");
const printer = ts.createPrinter({ removeComments: true });
const expressionKey = (node, tree) => hash(printer.printNode(ts.EmitHint.Expression, node, tree)).slice(0, 12);
const key = value => encodeURIComponent(value).replaceAll(".", "%2E");
const editions = ["en", "hi", "hinglish"];
const focusedFile = "components/focused-calculator-content.tsx";
export const focusedSourceFunctions = ["copy", "pageDetails", "resultCopy", "guidance", "numberGuidance", "verdict", "personalityTheme", "missingMeaning", "repeatedMeaning", "sentence", "matchingUnavailable", "nadiStatus", "suitability", "locationMessage"];
export const focusedCaseBindings = {
  verdict: [{ value: "supportive" }, { value: "neutral" }, { value: "needsBalance" }],
  personalityTheme: [{ value: new SourceSlot("value") }],
  missingMeaning: [{ n: new SourceSlot("n") }], repeatedMeaning: [{ n: new SourceSlot("n") }],
  sentence: [{ topic: new SourceSlot("topic") }], matchingUnavailable: [{}], locationMessage: [{}], numberGuidance: [{}],
  nadiStatus: [{ score: null }, { score: 0 }, { score: 8 }, { score: 4 }],
  suitability: [{ score: null }, { score: 30 }, { score: 25 }, { score: 20 }, { score: 10 }],
};
export const focusedPageSlugs = ["dasha", "nakshatra", "moon-sign", "lagna", "manglik", "yoga", "vehicle-number", "mobile-number", "name-number", "lo-shu-grid", "destiny-number", "personality-number", "guna-milan", "nadi-dosha", "bhakoot", "marriage-suitability"];
const referenceBindings = [
  ["yoga", "lib/astrology/yoga-reference.ts", "yogaReference", "components/seo/chart-rule-reference.tsx", "yogaReference.map(row =>", "heading", ["heading", "answer"]],
  ["ashtakoota", "lib/matching/ashtakoota-reference.ts", "ashtakootaReference", "components/seo/chart-rule-reference.tsx", "ashtakootaReference.map(row =>", "heading", ["heading", "answer"]],
  ["puja", "lib/puja/educational-reference.ts", "pujaEducationalReferences", "components/seo/puja-reference.tsx", "pujaEducationalReferences.map(reference =>", "slug", ["heading", "answer", "paragraphs"]],
];

export function captureCustomerSources(readFile, add, addSeed) {
  const modules = new Map(), records = [], groups = [], excluded = [], consumers = [], seen = new Set(), sourceFiles = new Set();
  const read = file => { sourceFiles.add(file); return readFile(file); };
  const sourceModule = (file, calls = []) => {
    if (!modules.has(file)) modules.set(file, authoredSourceModule(file, read(file), calls));
    return modules.get(file);
  };
  function consumer(file, expression) {
    const text = read(file), compact = value => value.replace(/\s+/g, "");
    if (!compact(text).includes(compact(expression))) throw Error("Authored consumer changed: " + file + "#" + expression);
    consumers.push({ file, expression });
  }
  function emit(id, file, context, values, metadata = {}) {
    const source = values.en;
    if (typeof source !== "string" || !source.trim() || /\p{Script=Devanagari}/u.test(source)) throw Error("Invalid English authored source: " + id);
    if (seen.has(id)) throw Error("Duplicate customer source ID: " + id);
    seen.add(id);
    const sourceRef = file + "#" + context;
    add(id, source, sourceRef);
    for (const locale of editions.filter(code => code !== "en" && Object.hasOwn(values, code))) {
      if (typeof values[locale] !== "string" || !values[locale].trim()) throw Error("Invalid authored counterpart: " + id);
      addSeed(locale, id, values[locale]);
    }
    records.push({ id, source, sourceRef, sourceSha256: hash(source.trim()), ...metadata });
  }
  function leaves(prefix, file, context, values, trail = [], metadata = {}) {
    const english = values.en, codes = Object.keys(values);
    if (typeof english === "string") return emit([prefix, ...trail.map(key)].join("."), file, context + (trail.length ? "." + trail.join(".") : ""), values, metadata);
    if (Array.isArray(english)) {
      if (codes.some(code => !Array.isArray(values[code]) || values[code].length !== english.length)) throw Error("Unaligned authored list: " + context);
      for (let i = 0; i < english.length; i++) leaves(prefix, file, context, Object.fromEntries(codes.map(code => [code, values[code][i]])), [...trail, "item-" + hash(JSON.stringify(english[i])).slice(0, 16)], metadata);
      return;
    }
    if (!english || typeof english !== "object" || english instanceof SourceSlot || codes.some(code => !values[code] || typeof values[code] !== "object" || Array.isArray(values[code]))) throw Error("Invalid authored table: " + context);
    const fields = Object.keys(english).sort();
    if (codes.some(code => Object.keys(values[code]).sort().join("\0") !== fields.join("\0"))) throw Error("Unaligned authored fields: " + context);
    for (const field of fields) leaves(prefix, file, context, Object.fromEntries(codes.map(code => [code, values[code][field]])), [...trail, field], metadata);
  }
  function group(name, action) {
    const start = records.length, firstConsumer = consumers.length, firstExcluded = excluded.length;
    action(); groups.push({ name, recordIds: records.slice(start).map(row => row.id), units: records.length - start,
      consumers: consumers.slice(firstConsumer), excluded: excluded.slice(firstExcluded) });
  }
  function usedProperties(tree, variable) {
    const names = new Set();
    function visit(node) { if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === variable) names.add(node.name.text); ts.forEachChild(node, visit); }
    visit(tree); return names;
  }
  const focused = sourceModule(focusedFile, focusedSourceFunctions);
  const labelsUsed = usedProperties(focused.tree, "labels"), resultUsed = usedProperties(focused.tree, "l");
  const pickUsed = (value, used, context) => Object.fromEntries(Object.entries(value).filter(([field]) => {
    if (used.has(field)) return true;
    excluded.push({ file: focusedFile, context: context + "." + field, reason: "No property consumer in the reviewed component" }); return false;
  }));
  group("focused-page-copy", () => {
    consumer(focusedFile, "const labels = copy(locale, kind)"); consumer(focusedFile, "{labels.disclaimer}");
    leaves("customer.focused.base", focusedFile, "copy.base", Object.fromEntries(editions.map(locale => [locale, pickUsed(focused.local("copy", "base", { locale }), labelsUsed, "copy.base")])));
    leaves("customer.focused.page", focusedFile, "pageDetails", Object.fromEntries(editions.map(locale => [locale, focused.call("pageDetails", { locale })])));
    consumer(focusedFile, "const l = resultCopy(locale)");
    leaves("customer.focused.result", focusedFile, "resultCopy", Object.fromEntries(editions.map(locale => [locale, pickUsed(focused.call("resultCopy", { locale }), resultUsed, "resultCopy")])));
  });
  group("focused-guidance-errors", () => {
    consumer(focusedFile, 'items={guidance(locale, "dasha")}'); consumer(focusedFile, "setMessage(calculationFailed(locale))");
    const topics = Object.keys(focused.local("guidance", "en"));
    for (const topic of topics) leaves("customer.focused.guidance." + key(topic), focusedFile, "guidance." + topic, Object.fromEntries(editions.map(locale => [locale, focused.call("guidance", { locale, topic })])));
    for (const [fn, cases] of Object.entries(focusedCaseBindings)) for (const params of cases) {
      const identity = Object.keys(params).length ? ".case-" + hash(JSON.stringify(params)).slice(0, 12) : "";
      leaves("customer.focused." + fn + identity, focusedFile, fn + identity, Object.fromEntries(editions.map(locale => [locale, focused.call(fn, { locale, ...params })])), [], { parameters: JSON.parse(JSON.stringify(params)) });
    }
    const file = "lib/focused-calculators.ts", mod = sourceModule(file, ["localizedError", "calculationFailed"]);
    for (const fn of ["localizedError", "calculationFailed"]) leaves("customer.focused." + fn, file, fn, Object.fromEntries(editions.map(locale => [locale, mod.call(fn, { locale })])));
    for (const name of ["label", "note"]) leaves("customer.focused.reportCta." + name, focusedFile, "ReportCta." + name, Object.fromEntries(editions.map(locale => [locale, focused.local("ReportCta", name, { locale })])));
    // These JSX labels are explicit language branches, not function-return tables.
    const cta = focused.functions.get("ReportCta");
    function visit(node) {
      if (ts.isJsxElement(node) && ["h2", "Link"].includes(node.openingElement.tagName.getText(focused.tree))) {
        const parts = node.children.filter(child => ts.isJsxExpression(child) && child.expression);
        if (parts.length !== 1) throw Error("Unexpected report CTA label");
        const tag = node.openingElement.tagName.getText(focused.tree);
        leaves("customer.focused.reportCta." + (tag === "h2" ? "heading" : "action"), focusedFile, "ReportCta." + tag, Object.fromEntries(editions.map(locale => [locale, focused.expression(parts[0].expression, { locale }, "ReportCta")])));
      }
      ts.forEachChild(node, visit);
    }
    visit(cta);
    excluded.push({ file: focusedFile, context: "NumberFields.placeholder", reason: "DL01AB1234 and 9876543210 are format examples preserved literally, not translated prose" });
  });
  group("calculator-directory-cards", () => {
    const file = "components/free-calculators-content.tsx", mod = sourceModule(file, ["active", "calculatorLabels"]);
    consumer(file, "{item.copy[locale]}"); consumer(file, "{item.required[locale]}"); consumer(file, "{item.engine}");
    const fn = mod.functions.get("active"), parameters = fn.parameters.map(p => p.name.getText(mod.tree));
    if (parameters.join(",") !== "id,group,href,icon,en,hi,hinglish,copyEn,copyHi,copyHinglish,reqEn,reqHi,reqHinglish,engine") throw Error("Calculator card constructor changed");
    const items = mod.node("calculators"); if (!ts.isArrayLiteralExpression(items)) throw Error("Calculator directory is not finite authored data");
    for (const item of items.elements) {
      if (!ts.isCallExpression(item) || item.expression.getText(mod.tree) !== "active" || item.arguments.length !== parameters.length || !ts.isIdentifier(item.arguments[3])) throw Error("Unbound calculator directory constructor");
      const args = item.arguments.map((node, index) => index === 3 ? "ICON_BINDING" : mod.expression(node));
      const row = mod.call("active", Object.fromEntries(parameters.map((name, i) => [name, args[i]])));
      for (const field of ["title", "copy", "required"]) leaves("customer.directory.card." + key(row.id) + "." + field, file, "calculators." + row.id + "." + field, row[field]);
      leaves("customer.directory.card." + key(row.id) + ".engine", file, "calculators." + row.id + ".engine", { en: row.engine });
    }
    const languages = Object.fromEntries(editions.map(locale => [locale, mod.call("calculatorLabels", { locale })]));
    const filters = mod.table("filters");
    const groupNames = mod.local("FreeCalculatorsContent", "grouped", { labels: languages.en }).map(row => row[0]);
    for (const locale of editions) {
      languages[locale].filters = Object.fromEntries(filters.map(name => [name, languages[locale].filters[name]]));
      languages[locale].groups = Object.fromEntries(groupNames.map(name => [name, languages[locale].groups[name]]));
    }
    leaves("customer.directory.labels", file, "calculatorLabels", languages);
    excluded.push({ file, context: "calculatorLabels.filters.active/soon", reason: "Not in the actual filters array; no filter button consumer" });
    excluded.push({ file, context: "calculatorLabels.groups.horoscope", reason: "Not in the actual grouped sections; the Horoscope filter label is captured separately" });
  });
  group("focused-shared-notices", () => {
    const file = "lib/numerology/name.ts", mod = sourceModule(file, ["numerologyNameNotice"]);
    consumer(focusedFile, 'numerologyNameNotice(locale, "consonants")');
    consumer("components/numerology-content.tsx", 'numerologyNameNotice(locale, item.key === "soulUrge" ? "vowels" : item.key === "personality" ? "consonants" : "spelling")');
    for (const category of ["spelling", "vowels", "consonants"]) leaves("customer.focused.nameNotice." + category, file, "numerologyNameNotice." + category, Object.fromEntries(editions.map(locale => [locale, mod.call("numerologyNameNotice", { locale, category })])));
    for (const [prefix, file, variable, sink] of [
      ["pratyantar", "components/kundli/current-pratyantar.tsx", "labels", "const [hierarchy, start, end] = labels[language]"],
      ["lunarBoundary", "components/kundli/lunar-boundary-notice.tsx", "messages", "{messages[locale][boundary]}"],
    ]) {
      consumer(file, sink);
      leaves("customer.focused." + prefix, file, variable, sourceModule(file).table(variable));
    }
  });
  group("guna-local-factor-data", () => {
    const file = "app/free-calculators/guna-milan-calculator/page.tsx", mod = sourceModule(file);
    consumer(file, "kootas.map(([name, maximum, explanation])"); consumer(file, "{explanation}</p>");
    for (const row of mod.table("kootas")) {
      if (!Array.isArray(row) || row.length !== 3 || typeof row[0] !== "string" || typeof row[1] !== "number" || typeof row[2] !== "string") throw Error("Guna factor schema changed");
      for (const [field, value] of [["name", row[0]], ["explanation", row[2]]]) leaves("customer.reference.guna." + key(row[0]) + "." + field, file, "kootas." + row[0] + "." + field, { en: value });
    }
  });
  for (const [prefix, file, variable, renderer, expression, identity, fields] of referenceBindings) group(prefix + "-reference-data", () => {
    consumer(renderer, expression);
    consumer(renderer, prefix === "puja" ? "{reference.answer}</p>" : "{row.answer}</p>");
    for (const row of sourceModule(file).table(variable)) {
      if (typeof row[identity] !== "string") throw Error("Reference identity changed");
      const id = "customer.reference." + prefix + "." + key(row[identity]);
      for (const field of fields) leaves(id + "." + field, file, variable + "." + row[identity] + "." + field, { en: row[field] });
      if (row.sources) for (const source of row.sources) leaves(id + ".source-" + hash(source.href).slice(0, 16), file, variable + "." + row[identity] + ".sources", { en: source.label }, [], { href: source.href });
    }
  });
  group("drekkana-reference-data", () => {
    const file = "lib/astrology/drekkana-reference.ts", row = sourceModule(file).table("drekkanaReference"), prefix = "customer.reference.drekkana";
    consumer("components/seo/drekkana-reference.tsx", "reference.paragraphs.map(paragraph =>"); consumer("components/seo/drekkana-reference.tsx", "{row.relationship}</td>");
    for (const field of ["heading", "answer", "paragraphs"]) leaves(prefix + "." + field, file, "drekkanaReference." + field, { en: row[field] });
    for (const example of row.example) for (const field of ["interval", "sign", "relationship"]) leaves(prefix + ".example-" + hash(example.interval).slice(0, 16) + "." + field, file, "drekkanaReference.example." + field, { en: example[field] });
    for (const source of row.sources) leaves(prefix + ".source-" + hash(source.href).slice(0, 16), file, "drekkanaReference.sources", { en: source.label }, [], { href: source.href });
  });
  group("seo-internal-links", () => {
    const file = "components/seo/internal-links.tsx", mod = sourceModule(file);
    consumer(file, "links[locale].map((link) =>"); consumer(file, "{link.label}");
    // href calls are not text. Read label fields directly from both authored arrays.
    const links = mod.node("links"); if (!ts.isObjectLiteralExpression(links)) throw Error("Navigation source changed");
    const arrays = Object.fromEntries(links.properties.map(property => [property.name.getText(mod.tree), unwrapSource(property.initializer)]));
    if (!ts.isArrayLiteralExpression(arrays.en) || !ts.isArrayLiteralExpression(arrays.hi) || arrays.en.elements.length !== arrays.hi.elements.length) throw Error("Unaligned navigation source");
    for (let i = 0; i < arrays.en.elements.length; i++) {
      const values = Object.fromEntries(["en", "hi"].map(locale => {
        const label = arrays[locale].elements[i].properties.find(p => p.name?.getText(mod.tree) === "label");
        if (!label) throw Error("Missing navigation label"); return [locale, mod.expression(label.initializer)];
      }));
      leaves("customer.navigation.item-" + hash(values.en).slice(0, 16), file, "links.label", values);
    }
    function heading(node) {
      if (ts.isJsxElement(node) && node.openingElement.tagName.getText(mod.tree) === "h2") {
        const expression = node.children.find(ts.isJsxExpression)?.expression;
        leaves("customer.navigation.heading", file, "SeoInternalLinks.heading", Object.fromEntries(["en", "hi"].map(locale => [locale, mod.expression(expression, { locale, title: undefined })])));
      }
      ts.forEachChild(node, heading);
    }
    heading(mod.tree);
  });
  group("shop-report-sharing-branch", () => {
    const file = "components/shop/product-share-actions.tsx", mod = sourceModule(file), copy = sourceModule("lib/shop/storefront-copy.ts").table("storefrontCopy");
    consumer("app/reports/[slug]/page.tsx", 'kind="report"'); consumer(file, 'role="status" aria-live="polite"');
    for (const kind of ["product", "report"]) {
      const env = locale => ({ kind, isReport: kind === "report", locale, copy: copy[locale], storefrontCopy: copy, name: new SourceSlot("name"), productUrl: new SourceSlot("productUrl") });
      for (const variable of ["title", "text"]) leaves("customer.share." + kind + "." + variable, file, "ProductShareActions." + variable, Object.fromEntries(editions.map(locale => [locale, mod.local("ProductShareActions", variable, env(locale))])));
      const found = new Map();
      function capture(node) {
        if (ts.isCallExpression(node) && node.expression.getText(mod.tree) === "setFeedback" && node.arguments.length === 1) found.set("feedback-" + expressionKey(node.arguments[0], mod.tree), node.arguments[0]);
        if (ts.isJsxAttribute(node) && node.name.getText(mod.tree) === "aria-label" && node.initializer && ts.isJsxExpression(node.initializer) && ts.isConditionalExpression(unwrapSource(node.initializer.expression))) found.set("aria-share", node.initializer.expression);
        if (ts.isJsxExpression(node) && ts.isJsxElement(node.parent) && ["p", "button", "a"].includes(node.parent.openingElement.tagName.getText(mod.tree))) {
          const expression = unwrapSource(node.expression);
          if (expression && ts.isConditionalExpression(expression) && !ts.isJsxSelfClosingElement(expression.whenTrue) && !ts.isJsxSelfClosingElement(expression.whenFalse)) found.set("visible-" + expressionKey(expression, mod.tree), expression);
        }
        ts.forEachChild(node, capture);
      }
      capture(mod.tree);
      for (const [slot, expression] of found) leaves("customer.share." + kind + "." + slot, file, "ProductShareActions." + slot, Object.fromEntries(editions.map(locale => [locale, mod.expression(expression, env(locale), "ProductShareActions")])));
    }
    excluded.push({ file, context: "feedback icon branch and URL construction", reason: "Check/Copy icons are aria-hidden; WhatsApp URL encodes the captured authored message and exact runtime URL slot" });
  });
  group("expert-refund-link-source-boundary", () => {
    const file = "components/expert-customer-workspace.tsx", result = collectJsxSource(file, read(file));
    consumer(file, '<span lang="en">Refund policy</span>{" / "}<span lang="hi">धनवापसी नीति</span>');
    const record = result.records.find(row => row.tag === "Link" && row.source === "Refund policy / {literal1}" && row.literals.literal1?.lang === "hi");
    if (!record || record.literals.literal1.text !== "धनवापसी नीति") throw Error("Bilingual expert link lost authored wording");
    const refund = sourceModule("lib/shop/storefront-copy.ts").table("storefrontCopy");
    if (refund.en.refund !== "Refund policy" || refund.hi.refund !== record.literals.literal1.text) throw Error("Existing authored refund wording changed");
    emit(record.id, file, "ExpertCustomerWorkspace.refundLink", { en: record.source }, { literals: record.literals, existingEnglishSource: "shop.storefront.refund", preservesBilingualDisplay: true });
    excluded.push({ file, context: "response-language options", reason: "English, हिंदी and Hinglish are language autonyms; retained literally" });
  });
  group("related-reference-data", () => {
    const nodeFile = "lib/astrology/lunar-nodes-reference.ts";
    consumer("components/seo/lunar-nodes-reference.tsx", "Object.values(lunarNodeReferences).map(node =>");
    for (const [name, row] of Object.entries(sourceModule(nodeFile).table("lunarNodeReferences"))) for (const field of ["heading", "answer"]) {
      leaves("customer.reference.lunarNode." + name + "." + field, nodeFile, "lunarNodeReferences." + name + "." + field, { en: row[field] });
    }
    const dashaFile = "app/free-calculators/dasha-calculator/page.tsx";
    consumer(dashaFile, "periods.map(([name, years]) =>");
    for (const row of sourceModule(dashaFile).table("periods")) {
      if (!Array.isArray(row) || row.length !== 2 || typeof row[0] !== "string" || typeof row[1] !== "number") throw Error("Dasha period schema changed");
      leaves("customer.reference.dasha." + key(row[0]), dashaFile, "periods." + row[0], { en: row[0] });
    }
    const cycleFile = "lib/astrology/own-engine/panchang-lunar.ts", cycle = sourceModule(cycleFile);
    consumer("components/seo/panchang-cycle-reference.tsx", "const yogaRows = yogas.map((name, index)");
    consumer("components/seo/panchang-cycle-reference.tsx", "positionMap(tithis)");
    consumer("components/seo/panchang-cycle-reference.tsx", "karanaFromElongation(index * 6 + 3)");
    for (const table of ["tithis", "yogas", "repeatingKaranas"]) for (const term of new Set(cycle.table(table))) {
      leaves("customer.reference.panchang." + table + "." + key(term), cycleFile, table + "." + term, { en: term });
    }
    const fn = cycle.functions.get("karanaFromElongation");
    const fixed = fn.body.statements.filter(ts.isIfStatement);
    if (fixed.length !== 4 || fixed.some(node => !ts.isReturnStatement(node.thenStatement) || !ts.isStringLiteral(node.thenStatement.expression))) throw Error("Fixed Karana source changed");
    for (const node of fixed) {
      const name = node.thenStatement.expression.text;
      leaves("customer.reference.panchang.fixedKarana." + key(name), cycleFile, "karanaFromElongation." + name, { en: name });
    }
    excluded.push({ file: cycleFile, context: "cycle positions, degree intervals and half-Tithi calculations", reason: "Calculated numeric geometry is preserved as runtime values, not translated prose" });
    excluded.push({ file: "app/free-calculators/name-number-calculator/page.tsx", context: "rows", reason: "Latin letters and 1–9 assignments are the literal algorithm being explained, not language text to replace" });
    excluded.push({ file: "app/free-calculators/lo-shu-grid-calculator/page.tsx", context: "grid digit arrays", reason: "Literal mathematical layout; surrounding instructions were captured by reviewed JSX source" });
  });
  group("calculator-search-metadata", () => {
    for (const slug of focusedPageSlugs) {
      const file = "app/free-calculators/" + slug + "-calculator/page.tsx", mod = sourceModule(file), node = mod.node("metadata");
      if (!ts.isCallExpression(node) || node.expression.getText(mod.tree) !== "seo" || node.arguments.length !== 1) throw Error("Calculator metadata constructor changed");
      const metadata = mod.expression(node.arguments[0]);
      consumer(file, "<FocusedCalculatorContent kind=");
      for (const field of ["title", "description"]) leaves("customer.calculatorMetadata." + slug + "." + field, file, "metadata." + field, { en: metadata[field] });
    }
  });
  group("kundli-reference-wrapper", () => {
    const file = "components/seo/kundli-education-page.tsx", mod = sourceModule(file);
    consumer(file, "kundliGuideFaq(locale).map(([question, answer])");
    function visit(node) {
      if (ts.isJsxAttribute(node) && node.name.getText(mod.tree) === "aria-label" && node.initializer && ts.isJsxExpression(node.initializer)) {
        leaves("customer.reference.kundli.navigation", file, "KundliEducationPage.navigation", Object.fromEntries(["en", "hi"].map(locale => [locale, mod.expression(node.initializer.expression, { locale })])));
      }
      if (ts.isJsxElement(node) && ["p", "h2"].includes(node.openingElement.tagName.getText(mod.tree))) {
        const expression = node.children.find(ts.isJsxExpression)?.expression;
        if (expression && ts.isConditionalExpression(expression)) leaves("customer.reference.kundli." + node.openingElement.tagName.getText(mod.tree), file, "KundliEducationPage." + node.openingElement.tagName.getText(mod.tree), Object.fromEntries(["en", "hi"].map(locale => [locale, mod.expression(expression, { locale })])));
      }
      ts.forEachChild(node, visit);
    }
    visit(mod.tree);
    const notice = collectJsxSource(file, read(file)).records.find(row => row.tag === "p" && row.source.startsWith("Translation preview;"));
    if (!notice) throw Error("Missing preview disclosure");
    emit(notice.id, file, "KundliEducationPage.previewDisclosure", { en: notice.source });
    excluded.push({ file, context: "language navigation labels and Hindi-only supplemental link", reason: "Language autonyms and existing Hindi-only link have no authored English counterpart; retained literally, not relabeled as English source" });
  });
  captureFocusedResultSources({ sourceModule, consumer, leaves, group, excluded });
  excluded.push({ file: focusedFile, context: "customer inputs and calculated scalar values", reason: "Names, dates, locations, actual scores, degrees and chart positions are runtime values. Repository-authored result guidance, notices and templates are captured separately; provider/customer records are never sampled." });
  return { schemaVersion: 1, sourceLanguage: "en", sourceFiles: [...sourceFiles], groups, records, consumers, excluded,
    sourceOnly: true, nativeApproval: false, releaseAuthorized: false,
    boundary: "Finite authored customer source bindings only. No runtime/customer records, arbitrary literal scan, application evaluation or translation approval." };
}
