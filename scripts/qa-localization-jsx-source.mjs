/** Compare source-only JSX extraction with actual React rendering. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { collectJsxSource, captureReviewedJsxSources, reviewedJsxModules } from "./localization-jsx-source.mjs";

const require = createRequire(import.meta.url), ts = require("typescript");
const React = require("react"), { renderToStaticMarkup } = require("react-dom/server");
const { parse } = require("next/dist/compiled/node-html-parser");
const read = file => fs.readFileSync(file, "utf8");
const normalize = text => text.replace(/[\t\r\n\f ]+/g, " ").trim();
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const checks = [];
function check(name, run) { run(); checks.push(name); }
function evaluate(source, imports = {}) {
  const code = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText;
  const mod = { exports: {} };
  new Function("module", "exports", "require", code)(mod, mod.exports, name => {
    if (name === "react/jsx-runtime") return require(name);
    if (Object.hasOwn(imports, name)) return imports[name];
    throw Error("Unexpected JSX QA dependency: " + name);
  });
  return mod.exports;
}
function rendered(source, props = {}) {
  return parse(renderToStaticMarkup(React.createElement(evaluate(source).default, props)));
}
function fixture(body, props = "") { return `export default function Probe(${props}) { return (${body}); }`; }
function collect(source, props) { return collectJsxSource("fixture.tsx", source, props); }
function sources(source) { return collect(source).records.map(row => row.source); }
function stableRecords(rows) { return rows.map(row => { const record = { ...row }; delete record.occurrences; return record; }); }

check("React multiline whitespace, inline text, explicit spaces and decoded entities", () => {
  for (const body of [
    `<p>Alpha\n  beta <strong>gamma</strong> delta.</p>`,
    `<p>Alpha\n <strong>beta</strong>\n gamma</p>`,
    `<p>Alpha{\" \"}<em>beta</em>{\" \"}gamma</p>`,
    `<p>Tea &amp; coffee &lt; 12 &#176; &amp;amp; light</p>`,
    `<p>Keep&nbsp;this&#x202F;spacing.</p>`,
    `<p>{\"A &amp; B\"}</p>`,
    `<p>{(\"Static expression\" as const)}</p>`,
    `<p>{\`Template without substitutions\`}</p>`,
    `<p>Twenty {27} mansions</p>`,
    `<p>Join<> two <strong>inline</strong> </>pieces</p>`,
  ]) {
    const source = fixture(body), result = collect(source);
    assert.equal(result.records.length, 1);
    assert.equal(result.records[0].source, normalize(rendered(source).text));
  }
});
check("Visible attributes distinguish JSX entities from JavaScript literal strings", () => {
  const source = fixture(`<div><input placeholder="Tea &amp; coffee" aria-label={\"A &amp; B\"}/><img alt={(\"Example photo\" as const)} title={\`Photo title\`}/></div>`);
  const result = collect(source), dom = rendered(source);
  assert.equal(result.records.length, 4);
  for (const row of result.records) assert.equal(row.source, dom.querySelector(row.tag).getAttribute(row.attribute));
});
check("Dynamic slots preserve indexed source paths and repeated-value identity", () => {
  const source = fixture(`<p>Starts at {bounds[0].start}; compare {bounds[0].start} with {bounds[3].end}.</p>`, "{bounds}");
  const row = collect(source).records[0];
  assert.equal(row.source, "Starts at {value1}; compare {value1} with {value2}.");
  assert.deepEqual(row.slots, { value1: "bounds[0].start", value2: "bounds[3].end" });
  const bounds = [{ start: "6°40′" }, {}, {}, { end: "20°" }];
  assert.equal(row.source.replaceAll("{value1}", bounds[0].start).replaceAll("{value2}", bounds[3].end), normalize(rendered(source, { bounds }).text));
});
check("Link text stays in its sentence with literal or source-bound destination", () => {
  const source = fixture(`<p>Read <a href="/guide?x=1&amp;y=2">the guide</a> or <a href={reference.href}>the source</a>.</p>`, "{reference}");
  const row = collect(source).records[0];
  assert.equal(row.source, "Read {link1Start}the guide{link1End} or {link2Start}the source{link2End}.");
  assert.deepEqual(row.links, [{ key: "link1", href: "/guide?x=1&y=2" }, { key: "link2", expression: "reference.href" }]);
  assert.equal(row.source.replace(/\{link\d+(?:Start|End)\}/g, ""), normalize(rendered(source, { reference: { href: "https://example.com/reference" } }).text));
});
check("Embedded native term remains an explicit retained literal", () => {
  const source = fixture(`<p>Shatabhisha (<span lang="hi">शतभिषा</span>) is a name.</p>`), row = collect(source).records[0];
  assert.equal(row.source, "Shatabhisha ({literal1}) is a name.");
  assert.deepEqual(row.literals, { literal1: { text: "शतभिषा", lang: "hi" } });
  assert.equal(row.source.replace("{literal1}", row.literals.literal1.text), normalize(rendered(source).text));
});
check("Both literal conditional wording states are captured without evaluating condition", () => {
  const source = fixture(`<p>Maximum: {count} {count === 1 ? "point" : "points"}</p>`, "{count}"), rows = collect(source).records;
  assert.equal(rows.length, 2);
  for (const count of [1, 8]) assert.ok(rows.some(row => row.source.replaceAll("{value1}", String(count)) === normalize(rendered(source, { count }).text)));
  const [{ syntaxSha256, ...condition }] = rows[0].conditions;
  assert.deepEqual(condition, { expression: "count === 1", whenTrue: "point", whenFalse: "points" });
  assert.match(syntaxSha256, /^[a-f0-9]{64}$/);
});
check("Parameterized visible attribute templates preserve their authored suffix", () => {
  const source = fixture(`<nav aria-label={\`\${reference.heading} sources\`}/>` , "{reference}"), row = collect(source).records[0];
  assert.equal(row.source, "{value1} sources");
  assert.deepEqual(row.slots, { value1: "reference.heading" });
  assert.equal(row.source.replace("{value1}", "Festival"), rendered(source, { reference: { heading: "Festival" } }).querySelector("nav").getAttribute("aria-label"));
});
check("Only explicitly bound component props are collected", () => {
  const source = fixture(`<CycleTable title="Visible title" description={\"Visible explanation\"} columns={["First column", "Second column"]} cycle="not copy" token="do-not-export"/>`);
  const rows = collect(source, { CycleTable: ["title", "description", "columns"] }).records;
  assert.deepEqual(rows.map(row => row.source), ["Visible title", "Visible explanation", "First column", "Second column"]);
  assert.equal(collect(source).records.length, 1, "The standard visible title sink remains explicit without component bindings");
});
check("Pure runtime fields do not become placeholder-only translation units", () => {
  assert.deepEqual(sources(fixture(`<div><h2>{row.heading}</h2><p>{row.answer}</p><img alt={row.alt}/></div>`, "{row}")), []);
});
check("Extraction does not execute code or include technical and non-English subtrees", () => {
  globalThis.__jsxSourceProbe = false;
  const source = `globalThis.__jsxSourceProbe = true; ${fixture(`<div><p lang="hi">English proper name हिंदी</p><script>should not export this</script><style>should not export that</style><pre>technical example</pre><code>code sample</code><p>Actual description</p></div>`)}`;
  assert.deepEqual(sources(source), ["Actual description"]);
  assert.equal(globalThis.__jsxSourceProbe, false);
  delete globalThis.__jsxSourceProbe;
});
check("Unsupported mixed expressions remain explicit unresolved sentences", () => {
  const source = fixture(`<p>Result is {readPrivateRecord()} for this person.</p>`), result = collect(source);
  assert.deepEqual(result.records, []);
  assert.equal(result.unresolved.length, 1);
  assert.match(result.unresolved[0].reason, /Unsupported mixed JSX/);
});
check("Unsupported visible attributes remain unresolved without evaluating getters", () => {
  const source = fixture(`<img alt={readPrivateRecord()}/>`), result = collect(source);
  assert.deepEqual(result.records, []);
  assert.equal(result.unresolved.length, 1);
});
check("Stable source IDs survive formatting and unrelated constant insertion", () => {
  const source = fixture(`<p>Actual <strong>visible</strong> copy.</p>`), changed = "// Unrelated\nconst unused = 'not visible';\n\n" + source.replace("<p>", "<p\n className=\"unrelated\"\n>");
  assert.deepEqual(stableRecords(collect(source).records), stableRecords(collect(changed).records));
});
check("All four actual conditional units retain IDs after whitespace and comment edits", () => {
  let conditionalUnits = 0;
  for (const [file, condition] of [
    ["components/seo/chart-rule-reference.tsx", "row.maximum === 1"],
    ["app/free-calculators/guna-milan-calculator/page.tsx", "maximum === 1"],
  ]) {
    const source = read(file), original = collectJsxSource(file, source).records;
    assert.ok(source.includes(condition));
    conditionalUnits += original.filter(row => row.conditions.length).length;
    for (const replacement of [
      condition.replaceAll(" ", ""),
      condition.replace(" === ", "\n ===\n "),
      condition.replace(" === ", " /* comparison */ === "),
      condition.replace(" === ", " // comparison\n === "),
    ]) {
      const changed = source.replace(condition, replacement);
      assert.notEqual(changed, source);
      assert.deepEqual(stableRecords(collectJsxSource(file, changed).records), stableRecords(original));
    }
  }
  assert.equal(conditionalUnits, 4);
});
check("Condition identities retain literal contents without executing expressions", () => {
  for (const [condition, changedLiteral] of [
    ['value === "a  /* literal */ b"', 'value === "a /* literal */ b"'],
    ['/a  b/.test(value)', '/a b/.test(value)'],
    ['`a  ${value} b` === expected', '`a ${value} b` === expected'],
  ]) {
    const source = fixture(`<p>{${condition} ? "First wording" : "Second wording"}</p>`);
    const changed = fixture(`<p>{${changedLiteral} ? "First wording" : "Second wording"}</p>`);
    assert.notDeepEqual(collect(source).records.map(row => row.id), collect(changed).records.map(row => row.id));
    const spaced = fixture(`<p>{\n/* condition */ ${condition}\n ? "First wording" : "Second wording"}</p>`);
    assert.deepEqual(stableRecords(collect(source).records), stableRecords(collect(spaced).records));
  }
  globalThis.__jsxConditionProbe = false;
  assert.equal(collect(fixture(`<p>{(globalThis.__jsxConditionProbe = true) ? "First wording" : "Second wording"}</p>`)).records.length, 2);
  assert.equal(globalThis.__jsxConditionProbe, false);
  delete globalThis.__jsxConditionProbe;
});
check("Syntax-significant condition newlines remain distinct despite identical tokens", () => {
  const source = fixture(`<p>{(() => { return 1; })() ? "First wording" : "Second wording"}</p>`);
  const changed = source.replace("return 1", "return\n1");
  const before = collect(source).records, after = collect(changed).records;
  assert.equal(before[0].conditions[0].expression, after[0].conditions[0].expression);
  assert.notEqual(before[0].conditions[0].syntaxSha256, after[0].conditions[0].syntaxSha256);
  assert.notDeepEqual(before.map(row => row.id), after.map(row => row.id));
  assert.notEqual(normalize(rendered(source).text), normalize(rendered(changed).text));
});
check("A whitespace edit that changes React text also changes the source identity", () => {
  const source = fixture(`<p>Actual <strong>visible</strong> copy.</p>`), changed = source.replace("Actual <", "Actual\n  <");
  assert.notEqual(normalize(rendered(source).text), normalize(rendered(changed).text));
  assert.notEqual(collect(source).records[0].id, collect(changed).records[0].id);
});
check("Repeated identical sinks retain all source occurrences with one stable unit", () => {
  const result = collect(fixture(`<div><p>Repeated label</p><p>Repeated label</p></div>`));
  assert.equal(result.records.length, 1); assert.equal(result.records[0].occurrences.length, 2);
});
check("Malformed source cannot issue an apparently complete record", () => {
  assert.throws(() => collect("export default function Broken(){return <p>broken"), /Cannot parse/);
});

// Render actual selected modules. The test-only adapters cover visual wrappers,
// metadata and the separate interactive calculator; authored source modules run
// unchanged. No database, network, user content or application server is used.
const moduleCache = new Map();
const actualSources = new Set([
  "lib/nakshatra/shatabhisha-guide.ts", "lib/search/answer-anchor.ts",
  "lib/astrology/yoga-reference.ts", "lib/matching/ashtakoota-reference.ts",
  "lib/astrology/drekkana-reference.ts", "lib/astrology/own-engine/panchang-lunar.ts",
  "lib/astrology/lunar-nodes-reference.ts", "lib/puja/educational-reference.ts",
  "lib/astrology/own-engine/nakshatra.ts", "lib/astrology/own-engine/zodiac.ts",
  "lib/astrology/own-engine/time.ts", "lib/astrology/premium-engine/dasha.ts",
]);
function runtime(file) {
  if (moduleCache.has(file)) return moduleCache.get(file);
  const source = read(file), imports = {
    "next/link": { default: props => React.createElement("a", props, props.children) },
    "@/lib/seo": { seo: value => value },
    "@/components/focused-calculator-content": { FocusedCalculatorContent: () => null },
    "@/components/section": { Section: props => React.createElement("section", props, props.children) },
    "@/components/ui/button": { Button: props => props.asChild ? props.children : React.createElement("button", props, props.children) },
    "@/components/reveal-details-fragment": { RevealDetailsFragment: () => null },
  };
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  for (const statement of tree.statements) if (ts.isImportDeclaration(statement) && statement.importClause && !statement.importClause.isTypeOnly && ts.isStringLiteral(statement.moduleSpecifier)) {
    const specifier = statement.moduleSpecifier.text;
    if (Object.hasOwn(imports, specifier)) continue;
    const target = specifier.startsWith("@/") ? specifier.slice(2) + ".ts" : specifier.startsWith(".") ? path.posix.join(path.posix.dirname(file), specifier) + ".ts" : undefined;
    assert.ok(actualSources.has(target), "Review new source dependency before running it: " + specifier);
    imports[specifier] = runtime(target);
  }
  const value = evaluate(source, imports); moduleCache.set(file, value); return value;
}
const renderedExportNames = {
  "components/seo/shatabhisha-guide.tsx": ["ShatabhishaGuide"],
  "components/seo/chart-rule-reference.tsx": ["YogaRuleReference", "AshtakootaReference"],
  "components/seo/drekkana-reference.tsx": ["DrekkanaReference"],
  "components/seo/panchang-cycle-reference.tsx": ["PanchangCycleReference"],
  "components/seo/lunar-nodes-reference.tsx": ["LunarNodesReference"],
  "components/seo/puja-reference.tsx": ["PujaEducationalReference"],
};
function renderedPattern(row) {
  let text = row.source;
  for (const [key, value] of Object.entries(row.literals)) text = text.replaceAll("{" + key + "}", value.text);
  text = text.replace(/\{link\d+(?:Start|End)\}/g, "");
  const parts = text.split(/(\{value\d+\})/g), groups = new Map();
  return new RegExp(parts.map(part => {
    if (!/^\{value\d+\}$/.test(part)) return escape(part);
    if (groups.has(part)) return "\\" + groups.get(part);
    groups.set(part, groups.size + 1);
    return "(.+?)";
  }).join(""));
}
let runtimeRecords = 0;
for (const [file, props = {}] of reviewedJsxModules) check("actual React-rendered source consumer: " + file, () => {
  const collected = collectJsxSource(file, read(file), props), mod = runtime(file);
  assert.equal(collected.unresolved.length, 0);
  const doms = (renderedExportNames[file] ?? ["default"]).map(name => parse(renderToStaticMarkup(React.createElement(mod[name]))));
  for (const row of collected.records) {
    const pattern = renderedPattern(row);
    const values = row.kind === "attribute" && !props[row.tag]?.includes(row.attribute)
      ? doms.flatMap(dom => dom.querySelectorAll("*").map(node => node.getAttribute(row.attribute)).filter(value => typeof value === "string"))
      : doms.map(dom => dom.text);
    assert.ok(values.some(value => pattern.test(normalize(value))), "Source is absent from real rendered consumer: " + row.sourceRef + " " + row.source);
    runtimeRecords++;
  }
});
check("Collector emits exact add callbacks and no translation or release approval", () => {
  const added = [], evidence = captureReviewedJsxSources(read, (id, source, sourceRef) => added.push({ id, source, sourceRef }));
  assert.deepEqual(added, evidence.records.map(({ id, source, sourceRef }) => ({ id, source, sourceRef })));
  assert.equal(added.length, 149); assert.equal(evidence.modules.length, 11);
  assert.equal(evidence.nativeApproval, false); assert.equal(evidence.releaseAuthorized, false);
  assert.equal(evidence.sourceOnly, true);
});
const receipt = { status: "PASS", checks: checks.length, runtimeRecords, modules: reviewedJsxModules.length,
  nativeApprovals: 0, releaseAuthorized: false, checkNames: checks };
if (process.env.JSX_SOURCE_QA_OUTPUT) fs.writeFileSync(process.env.JSX_SOURCE_QA_OUTPUT, JSON.stringify(receipt, null, 2) + "\n");
console.log(JSON.stringify(receipt));
