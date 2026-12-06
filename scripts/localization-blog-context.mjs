import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url), ts = require("typescript");
const sha = value => createHash("sha256").update(value).digest("hex");
const unwrap = value => {
  while (ts.isAsExpression(value) || ts.isSatisfiesExpression(value) || ts.isParenthesizedExpression(value)) value = value.expression;
  return value;
};
function fields(value) {
  value = unwrap(value);
  if (!ts.isObjectLiteralExpression(value)) throw Error("Nonliteral blog context");
  const found = new Map();
  for (const property of value.properties) {
    if (!ts.isPropertyAssignment(property) || !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) || found.has(property.name.text)) throw Error("Ambiguous blog context field");
    found.set(property.name.text, property.initializer);
  }
  return found;
}
function text(value) {
  if (!value || !ts.isStringLiteral(value) || !value.text.trim()) throw Error("Nonliteral blog context text");
  return value.text;
}
function elements(value) {
  if (!value || !ts.isArrayLiteralExpression(value)) throw Error("Nonliteral blog context array");
  return value.elements;
}

// Parse without executing source. Context is the same article, exact title,
// exact section heading and exact paragraph; ordinal positions are not meaning.
export function blogContexts(source) {
  const file = "lib/blog-content.ts", tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  if (tree.parseDiagnostics.length) throw Error("Invalid blog source syntax");
  const declarations = [];
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === "blogPosts") declarations.push(node.initializer);
    ts.forEachChild(node, visit);
  }
  visit(tree);
  if (declarations.length !== 1) throw Error("Expected exactly one blogPosts declaration");
  const rows = [], slugs = new Set();
  for (const node of elements(unwrap(declarations[0]))) {
    const post = fields(node), slug = text(post.get("slug")), title = text(post.get("title"));
    if (!/^[a-z0-9-]+$/u.test(slug) || slugs.has(slug)) throw Error("Duplicate or unsafe blog identity");
    slugs.add(slug);
    for (const [sectionIndex, node] of elements(post.get("sections")).entries()) {
      const section = fields(node), heading = text(section.get("heading"));
      for (const [index, paragraph] of elements(section.get("paragraphs")).entries()) {
        const source = text(paragraph), slot = `${slug}.sections.${sectionIndex}.paragraphs.${index}`;
        rows.push({ id: "blog." + slot, articleSlug: slug, articleTitle: title, sectionHeading: heading,
          source, sourceSha256: sha(source), sourceRef: file + "#blogPosts." + slot });
      }
    }
  }
  return { schemaVersion: 1, sourceFile: file, sourceFileSha256: sha(source), rows };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const index = process.argv.indexOf("--source");
  if (index < 0 || !process.argv[index + 1]) throw Error("Use --source PATH");
  process.stdout.write(JSON.stringify(blogContexts(fs.readFileSync(process.argv[index + 1], "utf8"))) + "\n");
}
