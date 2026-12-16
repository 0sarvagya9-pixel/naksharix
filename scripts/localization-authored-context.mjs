import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const ts = require("typescript");
const { TextNode } = require("next/dist/compiled/node-html-parser");

// JSX entities are decoded once when rendered. A JavaScript string passed to tx() is literal.
export function decodeJsxText(text) {
  return text.replace(/&(?:#[0-9]+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);/g, entity => new TextNode(entity).text);
}

function props(node) {
  return new Map(node.properties.filter(ts.isPropertyAssignment).map(property => [property.name.text, property]));
}

export function localeBranches(node, localeCodes) {
  if (!ts.isObjectLiteralExpression(node)) return;
  const fields = props(node);
  if (!fields.has("en")) return;
  const editions = [...fields.keys()].filter(key => localeCodes.has(key));
  if (editions.length > 1) return new Set(editions);
}

// The guide has parallel editorial slots, including independently adapted SEO text.
// Save the adaptations for reviewers. Only the two unambiguous navigation actions
// are direct translation seeds. An edition's native language name is an autonym.
export function captureKundliGuide(tree, node, editions, add, addSeed, evidence) {
  const values = new Map();
  for (const statement of tree.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.initializer && ts.isStringLiteral(declaration.initializer)) {
        values.set(declaration.name.text, declaration.initializer.text);
      }
    }
  }
  const guides = new Map([...props(node)].filter(([code]) => editions.has(code)).map(([code, field]) => [code, props(field.initializer)]));
  const text = n => n && (ts.isStringLiteral(n) ? n.text : ts.isIdentifier(n) ? values.get(n.text) : undefined);
  const english = guides.get("en");
  const fields = [...english.keys()];
  for (const [code, guide] of guides) {
    if (guide.size !== fields.length || fields.some(field => !guide.has(field))) throw Error("Unaligned Kundli guide schema: " + code);
  }
  function emit(path, pick, reuse = false) {
    const source = text(pick(english));
    if (!source) throw Error("Missing guide source: " + path);
    const id = "guide.kundli." + path;
    const sourceRef = tree.fileName + "#kundliEducation.en." + path;
    add(id, source, sourceRef);
    for (const [code, guide] of guides) {
      if (code === "en") continue;
      const counterpart = text(pick(guide));
      if (!counterpart) throw Error("Missing guide counterpart: " + code + "." + path);
      evidence.editorialCounterparts.push({ id, locale: code, text: counterpart, sourceRef: tree.fileName + "#kundliEducation." + code + "." + path, use: reuse ? "action-seed" : "editorial-review" });
      if (reuse) addSeed(code, id, counterpart);
    }
  }
  for (const key of fields) {
    if (key === "label") {
      for (const [locale, guide] of guides) evidence.languageNames.push({ locale, autonym: text(guide.get(key).initializer), sourceRef: tree.fileName + "#kundliEducation." + locale + ".label" });
      continue;
    }
    if (key === "sections" || key === "faq") {
      const rows = english.get(key).initializer.elements;
      for (const [locale, guide] of guides) {
        const entries = guide.get(key).initializer;
        if (!ts.isArrayLiteralExpression(entries) || entries.elements.length !== rows.length || entries.elements.some(row => !ts.isArrayLiteralExpression(row) || row.elements.length !== 2)) throw Error("Unaligned guide pairs: " + locale + "." + key);
      }
      for (let index = 0; index < rows.length; index++) {
        for (let part = 0; part < 2; part++) emit(`${key}.${index}.${part}`, guide => guide.get(key).initializer.elements[index].elements[part]);
      }
    } else {
      emit(key, guide => guide.get(key).initializer, key === "cta" || key === "matching");
    }
  }
}

// An explicitly English supplement is independent of the parallel editions.
// It contributes source units only: no inferred translation seeds or editorial
// counterparts, and no relaxation of captureKundliGuide's alignment checks.
export function captureEnglishKundliFaqSupplement(tree, declaration, add) {
  let rows = declaration.initializer;
  while (ts.isAsExpression(rows) || ts.isSatisfiesExpression(rows) || ts.isParenthesizedExpression(rows)) rows = rows.expression;
  if (!ts.isArrayLiteralExpression(rows) || !rows.elements.length) throw Error("Missing English Kundli FAQ supplement");
  let count = 0;
  for (const [index, row] of rows.elements.entries()) {
    if (!ts.isArrayLiteralExpression(row) || row.elements.length !== 2) throw Error("Invalid English Kundli FAQ pair: " + index);
    for (const [part, entry] of row.elements.entries()) {
      if (!ts.isStringLiteral(entry) || !entry.text.trim()) throw Error("Missing English Kundli FAQ text: " + index + "." + part);
      const slot = `${index}.${part}`;
      add("guide.kundli.englishSupplement.faq." + slot, entry.text,
        tree.fileName + "#englishKundliGuideFaqSupplement." + slot);
      count++;
    }
  }
  return count;
}

// The matching guide's named English explanations are shared by its visible
// FAQ and search answers. Capture those exact fields without inventing native
// counterparts or treating the other growth-page objects as translated copy.
export function captureEnglishMatchingGuideQuestions(tree, declaration, add) {
  let questions = declaration.initializer;
  while (ts.isAsExpression(questions) || ts.isSatisfiesExpression(questions) || ts.isParenthesizedExpression(questions)) questions = questions.expression;
  if (!ts.isObjectLiteralExpression(questions) || !questions.properties.length) throw Error("Missing English matching guide questions");
  let count = 0;
  for (const property of questions.properties) {
    if (!ts.isPropertyAssignment(property) || !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) || !/^[a-zA-Z][a-zA-Z0-9]*$/.test(property.name.text) || !ts.isObjectLiteralExpression(property.initializer)) throw Error("Invalid English matching guide question");
    const fields = props(property.initializer);
    if (property.initializer.properties.length !== 2 || fields.size !== 2 || !fields.has("question") || !fields.has("answer")) throw Error("Invalid English matching guide pair: " + property.name.text);
    for (const key of ["question", "answer"]) {
      const entry = fields.get(key).initializer;
      if (!ts.isStringLiteral(entry) || !entry.text.trim()) throw Error("Missing English matching guide text: " + property.name.text + "." + key);
      const slot = property.name.text + "." + key;
      add("guide.matching.faq." + slot, entry.text, tree.fileName + "#matchingGuideQuestions." + slot);
      count++;
    }
  }
  return count;
}

const sentences = new Set(["p", "dd", "dt", "li", "h1", "h2", "h3", "h4"]);
const transparent = new Set(["strong", "em", "b", "i", "span", "a", "Link"]);
const linkTags = new Set(["a", "Link"]);

// React trims indentation and joins text lines. Explicit {" "} is significant.
function jsxWhitespace(text) {
  return text.replace(/\r\n?/g, "\n").split("\n").map((line, index, lines) => {
    let value = line.replace(/\t/g, " ");
    if (index) value = value.trimStart();
    if (index !== lines.length - 1) value = value.trimEnd();
    return value;
  }).filter(Boolean).join(" ");
}

export function authoredSentence(node) {
  if (!ts.isJsxElement(node) || !sentences.has(node.openingElement.tagName.getText())) return;
  const pieces = [], consumed = [], expressions = new Map(), links = [];
  let substantive = 0;
  function append(text, n, literal = true) {
    pieces.push(text);
    if (literal && /\p{L}/u.test(text)) substantive++;
    consumed.push(n);
  }
  function walk(n) {
    if (ts.isJsxText(n)) { append(decodeJsxText(jsxWhitespace(n.text)), n); return true; }
    if (ts.isJsxExpression(n)) {
      const e = n.expression;
      if (!e) return true;
      if (ts.isStringLiteral(e)) { append(e.text, e); return true; }
      if (ts.isCallExpression(e) && e.expression.getText() === "tx" && e.arguments.length === 1 && ts.isStringLiteral(e.arguments[0])) { append(e.arguments[0].text, e); return true; }
      const path = e.getText();
      if (!/^[a-zA-Z_$][\w$]*(?:\.[a-zA-Z_$][\w$]*)*$/.test(path)) return false;
      const name = path.replace(/\.([\w$])/g, (_, c) => c.toUpperCase());
      if ((expressions.has(name) && expressions.get(name) !== path) || /^link\d*(?:Start|End)$/.test(name)) return false;
      expressions.set(name, path); append("{" + name + "}", e, false); return true;
    }
    if (!ts.isJsxElement(n)) return false;
    const tag = n.openingElement.tagName.getText();
    if (!transparent.has(tag)) return false;
    if (!linkTags.has(tag)) return n.children.every(walk);
    const href = n.openingElement.attributes.properties.find(p => ts.isJsxAttribute(p) && p.name.getText() === "href");
    if (!href?.initializer || !ts.isStringLiteral(href.initializer)) return false;
    const key = "link" + (links.length + 1);
    links.push({ key, href: decodeJsxText(href.initializer.text) }); pieces.push("{" + key + "Start}");
    if (!n.children.every(walk)) return false;
    pieces.push("{" + key + "End}"); return true;
  }
  if (!node.children.every(walk)) return;
  if (!substantive || (substantive === 1 && !expressions.size) || (substantive < 2 && links.length)) return;
  return { text: pieces.join(""), consumed, expressions: Object.fromEntries(expressions), links };
}

export function captureBlogParagraphs(tree, declaration, add) {
  let posts = declaration.initializer;
  while (ts.isAsExpression(posts) || ts.isSatisfiesExpression(posts)) posts = posts.expression;
  if (!ts.isArrayLiteralExpression(posts)) throw Error("Unsupported blogPosts initializer");
  let count = 0;
  for (const entry of posts.elements) {
    const post = props(entry), slug = post.get("slug")?.initializer, sections = post.get("sections")?.initializer;
    if (!slug || !ts.isStringLiteral(slug) || !/^[a-z0-9-]+$/.test(slug.text) || !sections || !ts.isArrayLiteralExpression(sections)) throw Error("Unrecognized blog section schema");
    for (const [sectionIndex, section] of sections.elements.entries()) {
      const paragraphs = props(section).get("paragraphs")?.initializer;
      if (!paragraphs || !ts.isArrayLiteralExpression(paragraphs)) throw Error("Unrecognized blog paragraphs: " + slug.text);
      for (const [index, paragraph] of paragraphs.elements.entries()) {
        if (!ts.isStringLiteral(paragraph) || !paragraph.text.trim()) throw Error("Unsupported blog paragraph: " + slug.text);
        const slot = `${slug.text}.sections.${sectionIndex}.paragraphs.${index}`;
        add("blog." + slot, paragraph.text, tree.fileName + "#blogPosts." + slot);
        count++;
      }
    }
  }
  return count;
}

// Only explicit positive locale tests select a non-English branch. The other
// branch can contain English, a further locale switch, or independent work.
export function selectedLocale(condition, localeCodes) {
  if (!ts.isBinaryExpression(condition) || condition.operatorToken.kind !== ts.SyntaxKind.EqualsEqualsEqualsToken) return;
  const { left, right } = condition;
  if (ts.isIdentifier(left) && ["locale", "language", "lang"].includes(left.text) && ts.isStringLiteral(right) && localeCodes.has(right.text)) return right.text;
}

const customerFunctions = new Map([
  ["components/ai-astrologer-chat.tsx#chatLabels", "chat.customer"],
  ["components/reports-content.tsx#reportLabels", "report.catalogue"],
  ["components/shop-coming-soon-content.tsx#shopLabels", "shop.catalogue"],
  ["components/kundli-form.tsx#coreAstroLabels", "kundli.calculation"]
]);

export function captureCustomerFunction(tree, fn, localeCodes, add, evidence) {
  const name = fn.name?.text, prefix = customerFunctions.get(tree.fileName + "#" + name);
  if (!prefix) return;
  const editions = new Map(), used = new Set();
  function readUse(n) {
    if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === "labels") used.add(n.name.text);
    ts.forEachChild(n, readUse);
  }
  ts.forEachChild(tree, readUse);
  for (const stmt of fn.body.statements) {
    const lang = ts.isIfStatement(stmt) ? selectedLocale(stmt.expression, localeCodes) : "en";
    let result = ts.isIfStatement(stmt) ? stmt.thenStatement : stmt;
    if (ts.isBlock(result) && result.statements.length === 1) result = result.statements[0];
    if (!lang || editions.has(lang) || !ts.isReturnStatement(result) || !result.expression || !ts.isObjectLiteralExpression(result.expression)) throw Error("Unrecognized localized function: " + name);
    editions.set(lang, props(result.expression));
  }
  const english = editions.get("en");
  if (!english || !editions.has("hi") || !editions.has("hinglish")) throw Error("Missing customer-label branch: " + name);
  let count = 0;
  for (const [key, field] of english) {
    if (!used.has(key)) { evidence.unusedCustomerFields.push({ sourceRef: tree.fileName + "#" + name + "." + key }); continue; }
    const array = ts.isArrayLiteralExpression(field.initializer);
    const source = array ? field.initializer.elements : [field.initializer];
    for (const [index, element] of source.entries()) {
      if (!ts.isStringLiteral(element)) throw Error("Unsupported customer source: " + name + "." + key);
      const slot = key + (array ? "." + index : ""), id = prefix + "." + slot;
      add(id, element.text, tree.fileName + "#" + name + ".en." + slot); count++;
      for (const [locale, fields] of editions) {
        if (locale === "en") continue;
        const cell = fields.get(key)?.initializer;
        const other = cell && (array && ts.isArrayLiteralExpression(cell) && cell.elements.length === source.length ? cell.elements[index] : cell);
        if (!other || !ts.isStringLiteral(other)) throw Error("Unaligned customer source: " + name + "." + locale + "." + slot);
        evidence.editorialCounterparts.push({ id, locale, text: other.text, sourceRef: tree.fileName + "#" + name + "." + locale + "." + slot, use: "editorial-review" });
      }
    }
  }
  return count;
}
