/** Source-only extraction for reviewed rendered calculator/reference copy. */
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { decodeJsxText } from "./localization-authored-context.mjs";

const require = createRequire(import.meta.url), ts = require("typescript");
const hash = value => createHash("sha256").update(value).digest("hex");
const normalize = text => text.replace(/[\t\r\n\f ]+/g, " ").trim();
const ignoredTags = new Set(["script", "style", "pre", "code"]);
const inlineTags = new Set(["strong", "em", "b", "i", "span", "small", "a", "Link"]);
const textTags = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "dd", "dt", "caption", "th", "td", "label", "button", "option", "summary", "legend", "a", "Link", "span", "strong", "em", "small"]);
const visibleAttributes = new Set(["alt", "title", "placeholder", "aria-label", "aria-description"]);

// Each module is an active English calculator page or imported reference view.
// This is an explicit consumer list, not an assumption that every source string
// in a repository is translated or displayed. API values and stored rows stay out.
export const reviewedJsxModules = [
  ["app/free-calculators/lo-shu-grid-calculator/page.tsx"],
  ["app/free-calculators/nakshatra-calculator/page.tsx"],
  ["app/free-calculators/name-number-calculator/page.tsx"],
  ["app/free-calculators/guna-milan-calculator/page.tsx"],
  ["app/free-calculators/dasha-calculator/page.tsx"],
  ["components/seo/shatabhisha-guide.tsx"],
  ["components/seo/chart-rule-reference.tsx"],
  ["components/seo/drekkana-reference.tsx"],
  ["components/seo/panchang-cycle-reference.tsx", { CycleTable: ["title", "description", "columns"] }],
  ["components/seo/lunar-nodes-reference.tsx"],
  ["components/seo/puja-reference.tsx"],
];

function unwrap(node) {
  while (node && (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node))) node = node.expression;
  return node;
}
function jsxWhitespace(text) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  return lines.map((line, i) => {
    let value = line.replace(/\t/g, " ");
    if (i) value = value.replace(/^ +/, "");
    if (i < lines.length - 1) value = value.replace(/ +$/, "");
    return value;
  }).filter(Boolean).join(" ");
}
function directLanguage(opening) {
  const attr = opening.attributes.properties.find(node => ts.isJsxAttribute(node) && node.name.getText() === "lang");
  const value = attr?.initializer;
  return value && ts.isStringLiteral(value) ? value.text : undefined;
}
function sourceExpression(raw) {
  const node = unwrap(raw);
  if (!node) return undefined;
  // A placeholder describes the expression; the collector never evaluates it.
  // Computed literal indices are needed for real pada boundary consumers.
  if (ts.isIdentifier(node)) return node.text;
  if (ts.isPropertyAccessExpression(node) && !node.questionDotToken) {
    const parent = sourceExpression(node.expression);
    return parent ? parent + "." + node.name.text : undefined;
  }
  if (ts.isElementAccessExpression(node) && !node.questionDotToken) {
    const parent = sourceExpression(node.expression), arg = unwrap(node.argumentExpression);
    if (parent && arg && (ts.isNumericLiteral(arg) || ts.isStringLiteral(arg))) return parent + "[" + (ts.isNumericLiteral(arg) ? arg.text : JSON.stringify(arg.text)) + "]";
  }
  return undefined;
}
function ownerName(node) {
  for (let at = node; at; at = at.parent) {
    if (ts.isFunctionDeclaration(at) && at.name) return at.name.text;
    if ((ts.isArrowFunction(at) || ts.isFunctionExpression(at)) && ts.isVariableDeclaration(at.parent) && ts.isIdentifier(at.parent.name)) return at.parent.name.text;
  }
  return "module";
}
function conditionSource(node, tree) {
  // Parsed terminal tokens exclude comments and formatting trivia, while their
  // exact text retains meaningful spaces inside strings, regexes and templates.
  // Keep the syntax structure too: a newline after `return`, for example, can
  // change the parsed condition even when its terminal tokens stay the same.
  const tokens = [];
  function syntax(part) {
    const children = part.getChildren(tree), kind = ts.SyntaxKind[part.kind];
    if (children.length) return [kind, children.map(syntax)];
    const text = part.getText(tree);
    if (text) tokens.push(text);
    return [kind, text];
  }
  const syntaxSha256 = hash(JSON.stringify(syntax(node)));
  // This is a stable token display for source evidence, never executable code.
  return { expression: tokens.join(" "), syntaxSha256 };
}

export function collectJsxSource(file, source, componentTextProps = {}) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  if (tree.parseDiagnostics.length) throw Error("Cannot parse reviewed JSX source: " + file);
  const records = new Map(), unresolved = [], excluded = [], consumed = new Set();
  const location = node => {
    const point = tree.getLineAndCharacterOfPosition(node.getStart(tree));
    return file + ":" + (point.line + 1) + ":" + (point.character + 1);
  };
  function capture(node, kind, value, metadata = {}) {
    const text = normalize(value);
    const authoredText = text.replace(/\{(?:value\d+|literal\d+|link\d+(?:Start|End))\}/g, "");
    if (!/[A-Za-z]{2}/.test(authoredText) || text.length > 12000) return;
    const owner = ownerName(node);
    // Formatting or unrelated line insertions must not invalidate source IDs.
    const identity = JSON.stringify({ file, owner, kind, text, ...metadata });
    const id = "jsx." + hash(identity).slice(0, 32);
    const existing = records.get(id);
    if (existing) { existing.occurrences.push(location(node)); return; }
    records.set(id, { id, source: text, sourceSha256: hash(text),
      sourceRef: file + "#" + owner + "." + kind + "." + hash(identity).slice(0, 16),
      occurrences: [location(node)], owner, kind, ...metadata });
  }
  function state() { return { slots: {}, links: [], literals: {}, conditions: [] }; }
  function placeholder(expression, context) {
    const previous = Object.entries(context.slots).find(([, value]) => value === expression);
    const key = previous?.[0] ?? "value" + (Object.keys(context.slots).length + 1);
    context.slots[key] = expression;
    return "{" + key + "}";
  }
  function literalLanguage(node, context) {
    if (!ts.isJsxElement(node) || !node.children.every(child => ts.isJsxText(child))) return undefined;
    const text = node.children.map(child => decodeJsxText(jsxWhitespace(child.text))).join("");
    const key = "literal" + (Object.keys(context.literals).length + 1);
    context.literals[key] = { text, lang: directLanguage(node.openingElement) };
    return "{" + key + "}";
  }
  function expression(raw, context) {
    const node = unwrap(raw);
    if (!node) return [""];
    if (ts.isStringLiteralLike(node)) return [node.text];
    if (ts.isNumericLiteral(node)) return [node.text];
    const path = sourceExpression(node);
    if (path) return [placeholder(path, context)];
    if (ts.isTemplateExpression(node)) {
      let values = [node.head.text];
      for (const span of node.templateSpans) {
        const pieces = expression(span.expression, context);
        if (!pieces) return undefined;
        values = values.flatMap(left => pieces.map(right => left + right + span.literal.text));
        if (values.length > 8) return undefined;
      }
      return values;
    }
    if (ts.isConditionalExpression(node) && ts.isStringLiteralLike(unwrap(node.whenTrue)) && ts.isStringLiteralLike(unwrap(node.whenFalse))) {
      context.conditions.push({ ...conditionSource(node.condition, tree),
        whenTrue: unwrap(node.whenTrue).text, whenFalse: unwrap(node.whenFalse).text });
      return [unwrap(node.whenTrue).text, unwrap(node.whenFalse).text];
    }
    return undefined;
  }
  function childrenText(children, context, nodes) {
    let values = [""];
    for (const child of children) {
      let pieces;
      if (ts.isJsxText(child)) pieces = [decodeJsxText(jsxWhitespace(child.text))];
      else if (ts.isJsxExpression(child)) pieces = expression(child.expression, context);
      else if (ts.isJsxElement(child) && inlineTags.has(child.openingElement.tagName.getText(tree))) {
        const lang = directLanguage(child.openingElement);
        if (lang && !/^en(?:-|$)/i.test(lang)) {
          const literal = literalLanguage(child, context);
          pieces = literal === undefined ? undefined : [literal];
        } else {
          pieces = childrenText(child.children, context, nodes);
          const tag = child.openingElement.tagName.getText(tree);
          if (pieces && ["a", "Link"].includes(tag)) {
            const href = child.openingElement.attributes.properties.find(attr => ts.isJsxAttribute(attr) && attr.name.getText(tree) === "href")?.initializer;
            const link = { key: "link" + (context.links.length + 1) };
            if (href && ts.isStringLiteral(href)) link.href = decodeJsxText(href.text);
            else if (href && ts.isJsxExpression(href) && sourceExpression(href.expression)) link.expression = sourceExpression(href.expression);
            else return undefined;
            context.links.push(link);
            pieces = pieces.map(value => "{" + link.key + "Start}" + value + "{" + link.key + "End}");
          }
        }
      } else if (ts.isJsxFragment(child)) pieces = childrenText(child.children, context, nodes);
      else return undefined;
      if (!pieces) return undefined;
      nodes.add(child);
      values = values.flatMap(left => pieces.map(right => left + right));
      if (values.length > 8) return undefined;
    }
    return values;
  }
  function attributes(opening) {
    const tag = opening.tagName.getText(tree);
    for (const attr of opening.attributes.properties) {
      if (!ts.isJsxAttribute(attr) || !attr.initializer) continue;
      const name = attr.name.getText(tree), componentProp = componentTextProps[tag]?.includes(name);
      if (!visibleAttributes.has(name) && !componentProp) continue;
      const context = state(), initializer = attr.initializer;
      let values;
      if (ts.isStringLiteral(initializer)) values = [decodeJsxText(initializer.text)];
      else if (ts.isJsxExpression(initializer)) {
        const raw = unwrap(initializer.expression);
        if (componentProp && raw && ts.isArrayLiteralExpression(raw) && raw.elements.every(ts.isStringLiteralLike)) values = raw.elements.map(item => item.text);
        else values = expression(raw, context);
      }
      if (!values) { unresolved.push({ sourceRef: location(attr), kind: "attribute", name, reason: "Unsupported dynamic visible attribute" }); continue; }
      for (const value of values) capture(attr, "attribute", value, { tag, attribute: name, ...context });
    }
  }
  function visit(node) {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node, tag = opening.tagName.getText(tree);
      const lang = directLanguage(opening);
      if (ignoredTags.has(tag) || (lang && !/^en(?:-|$)/i.test(lang))) {
        excluded.push({ sourceRef: location(node), tag, reason: ignoredTags.has(tag) ? "Technical content" : "Explicit non-English subtree", ...(lang ? { lang } : {}) });
        return;
      }
      attributes(opening);
      if (ts.isJsxElement(node) && textTags.has(tag) && !consumed.has(node)) {
        const context = state(), nodes = new Set(), values = childrenText(node.children, context, nodes);
        if (values) {
          for (const value of values) capture(node, "children", value, { tag, ...context });
          for (const child of nodes) consumed.add(child);
        } else if (node.children.some(child => ts.isJsxText(child) && /[A-Za-z]{2}/.test(child.text))) {
          unresolved.push({ sourceRef: location(node), tag, kind: "children", reason: "Unsupported mixed JSX; no fragments represented as a whole sentence" });
          for (const child of node.children) if (ts.isJsxText(child) || ts.isJsxExpression(child)) consumed.add(child);
        }
      }
    }
    // Attribute content is handled only through an explicitly visible sink.
    // Do not recursively collect arbitrary object strings or evaluated values.
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return { records: [...records.values()], unresolved, excluded };
}

export function captureReviewedJsxSources(read, add) {
  const modules = [], records = [], unresolved = [], excluded = [];
  for (const [file, props = {}] of reviewedJsxModules) {
    const result = collectJsxSource(file, read(file), props);
    modules.push({ file, units: result.records.length, componentTextProps: props });
    for (const record of result.records) { add(record.id, record.source, record.sourceRef); records.push(record); }
    unresolved.push(...result.unresolved); excluded.push(...result.excluded);
  }
  return { schemaVersion: 1, sourceLanguage: "en", modules, records, unresolved, excluded,
    sourceOnly: true, nativeApproval: false, releaseAuthorized: false,
    boundary: "Reviewed calculator/reference JSX sinks only. Slots describe unevaluated expressions. No live values, inferred translation seeds or whole-site/native qualification." };
}
