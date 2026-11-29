/**
 * Maintained source inventory for A44. This is a review map, not a translation
 * test or an independent language approval. It never connects to an app, DB,
 * mail service or customer account and does not print authored/customer text.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import ts from "typescript";

const root = process.cwd();
const output = path.resolve(process.env.AUTHORED_CONTENT_INVENTORY_OUTPUT || path.join(root, "artifacts/language-review/authored-content-inventory.json"));
const skip = new Set(["node_modules", ".next", ".git", "dist", "build", "coverage"]);
function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (skip.has(entry.name)) return [];
    const target = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(target);
    return entry.isFile() && /\.(?:tsx?|jsx?|mjs|cjs|json)$/.test(entry.name) ? [target] : [];
  });
}
const rel = file => path.relative(root, file).split(path.sep).join("/");
const hash = value => crypto.createHash("sha256").update(value).digest("hex");
const files = ["app", "components", "lib", "mobile-app"].flatMap(dir => walk(path.join(root, dir))).sort();
const fileSet = new Set(files);
const sources = new Map(files.map(file => [file, fs.readFileSync(file, "utf8")]));
function resolveModule(file, specifier) {
  const base = specifier.startsWith("@/") ? path.join(root, specifier.slice(2))
    : specifier.startsWith(".") ? path.resolve(path.dirname(file), specifier) : null;
  if (!base) return null;
  return [base, ...[".ts", ".tsx", ".js", ".jsx", ".json"].map(ext => base + ext),
    ...[".ts", ".tsx", ".js", ".jsx"].map(ext => path.join(base, "index" + ext))]
    .find(candidate => fileSet.has(candidate)) ?? null;
}
const uiAttributes = new Set(["alt", "title", "placeholder", "aria-label", "aria-description"]);
const data = new Map();
for (const file of files) {
  if (file.endsWith(".json")) continue;
  const source = sources.get(file);
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const imports = new Set();
  let jsxTextNodes = 0, literalUiAttributes = 0, devanagariTextNodes = 0;
  let latinTextNodes = 0, stringLiterals = 0, possibleMessageProperties = 0;
  const literalLocaleKeys = new Set();
  const literalApiPaths = new Set();
  const countUi = value => {
    if (/[\u0900-\u097f]/u.test(value)) devanagariTextNodes++;
    if (/[A-Za-z]{2}/.test(value)) latinTextNodes++;
  };
  function visit(node) {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      const resolved = resolveModule(file, node.moduleSpecifier.text);
      if (resolved) imports.add(resolved);
    }
    if (ts.isCallExpression(node) && node.arguments.length && ts.isStringLiteral(node.arguments[0]) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === "require"))) {
      const resolved = resolveModule(file, node.arguments[0].text);
      if (resolved) imports.add(resolved);
    }
    if (ts.isJsxText(node) && node.text.trim()) {
      jsxTextNodes++;
      countUi(node.text);
    }
    if (ts.isJsxAttribute(node) && uiAttributes.has(node.name.getText(tree)) && node.initializer && ts.isStringLiteral(node.initializer)) {
      literalUiAttributes++;
      countUi(node.initializer.text);
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      stringLiterals++;
      if (["en", "hi", "hinglish"].includes(node.text)) literalLocaleKeys.add(node.text);
      if (node.text.startsWith("/api/")) literalApiPaths.add(node.text.split(/[?#]/, 1)[0]);
    }
    if (ts.isPropertyAssignment(node) && ["message", "error", "reason", "subject", "html", "text", "description", "label", "title"].includes(node.name.getText(tree).replace(/["']/g, "")) &&
        (ts.isStringLiteral(node.initializer) || ts.isNoSubstitutionTemplateLiteral(node.initializer))) possibleMessageProperties++;
    if (ts.isPropertyAssignment(node) && ["en", "hi", "hinglish"].includes(node.name.getText(tree).replace(/["']/g, ""))) {
      literalLocaleKeys.add(node.name.getText(tree).replace(/["']/g, ""));
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  data.set(file, {
    path: rel(file), sha256: hash(source), imports: [...imports].sort(),
    jsxTextNodes, literalUiAttributes, devanagariTextNodes, latinTextNodes, stringLiterals, possibleMessageProperties,
    literalLocaleKeys: [...literalLocaleKeys].sort(),
    literalApiPaths: [...literalApiPaths].sort(),
    directLocaleSelectionSignal: /\b(?:useLanguage|resolveLanguage|readAppLanguage|readLocale|locale|language)\b/.test(source),
    databaseContentSignal: /\b(?:prisma|db)\.\w+\.(?:find|count|aggregate)/.test(source),
    mailCompositionSignal: /\b(?:sendEmail|sendMail|sendTransactionalEmail|renderEmail|emailSubject|emailHtml|bookingEmail)\b/.test(source),
    parseDiagnostics: tree.parseDiagnostics.map(d => ({ start: d.start, length: d.length, code: d.code }))
  });
}
const qaFiles = walk(path.join(root, "scripts")).filter(file => /\/(?:qa-|check-)/.test(file))
  .concat(walk(path.join(root, "tests")));
const qaSources = qaFiles.map(file => ({ file: rel(file), text: fs.readFileSync(file, "utf8") }));
function sourceReferences(file) {
  const name = rel(file), noExt = name.replace(/\.[^.]+$/, "");
  return qaSources.filter(({ text }) => text.includes(name) || text.includes("@/" + noExt))
    .map(item => item.file).sort();
}
function closure(roots) {
  const visited = new Set(), pending = [...roots];
  while (pending.length) {
    const file = pending.pop();
    if (visited.has(file)) continue;
    visited.add(file);
    for (const dependency of data.get(file)?.imports ?? []) pending.push(dependency);
  }
  return [...visited].sort();
}
function group(route) {
  if (/^\/admin(?:\/|$)/.test(route)) return "administration";
  if (/^\/astrologer(?:\/|$)/.test(route)) return "professional-workspace";
  if (/^\/(?:account|dashboard|profile|orders|my-|bookings|notifications)/.test(route)) return "customer-workspace";
  if (/^\/(?:login|signup|auth|verify|forgot|reset|onboarding|join-astrologer)/.test(route)) return "identity-and-onboarding";
  if (/^\/(?:reports|report|checkout|cart|shop|pricing|business)/.test(route)) return "commerce-and-reports";
  if (/^\/(?:learn|courses|workbook|blog)/.test(route)) return "learning-and-authored-content";
  if (/^\/(?:privacy|terms|refund|disclaimer|cookies|shipping)/.test(route)) return "policy-and-disclosures";
  return "public-tools-and-discovery";
}
const routes = files.filter(file => /^app\/.+\/page\.[jt]sx?$/.test(rel(file)) || /^app\/page\.[jt]sx?$/.test(rel(file))).map(file => {
  const route = "/" + rel(file).replace(/^app\//, "").replace(/\/?page\.[jt]sx?$/, "")
    .split("/").filter(segment => segment && !/^\(.+\)$/.test(segment) && !segment.startsWith("@")).join("/");
  const layoutEntries = [];
  let directory = path.dirname(file);
  while (directory === path.join(root, "app") || directory.startsWith(path.join(root, "app") + path.sep)) {
    for (const name of ["layout", "error", "loading", "not-found"]) {
      for (const ext of [".tsx", ".ts", ".jsx", ".js"]) {
        const candidate = path.join(directory, name + ext);
        if (fileSet.has(candidate)) layoutEntries.push(candidate);
      }
    }
    if (directory === path.join(root, "app")) break;
    directory = path.dirname(directory);
  }
  const direct = data.get(file);
  const ownDependencies = closure([file]);
  const sharedDependencies = closure(layoutEntries);
  return {
    route, entry: rel(file), journeyGroup: group(route), dynamic: /\[.+\]/.test(route),
    directLocaleSelectionSignal: direct.directLocaleSelectionSignal,
    directlyReachableContentModules: ownDependencies.filter(p => p !== file && isContent(p)).map(rel),
    sharedLayoutEntries: layoutEntries.map(rel).sort(),
    sharedLayoutContentModules: sharedDependencies.filter(isContent).map(rel),
    databaseContentSources: ownDependencies.filter(p => data.get(p)?.databaseContentSignal).map(rel),
    literalApiPaths: [...new Set(ownDependencies.flatMap(p => data.get(p)?.literalApiPaths ?? []))].sort(),
    staticTestSourceReferences: sourceReferences(file),
    reviewStatus: "REQUIRES_JOURNEY_AND_NATIVE_LANGUAGE_REVIEW",
    boundary: "An import, locale marker or test-source reference is not proof of translated copy or a passing runtime journey."
  };
}).sort((a, b) => a.route.localeCompare(b.route) || a.entry.localeCompare(b.entry));

function isContent(file) {
  const item = data.get(file);
  if (!item) return false;
  return item.jsxTextNodes > 0 || item.literalUiAttributes > 0 || item.possibleMessageProperties > 0 ||
    /^app\/api\/.+\/route\.[jt]s$/.test(item.path) ||
    /^components\//.test(item.path) ||
    /^mobile-app\/.+\.[jt]sx$/.test(item.path) ||
    /^lib\/(?:i18n|blog-content|seo-seasonal-copy)/.test(item.path) ||
    /^lib\/(?:reports|learning|digital-packages|horoscope|email|notifications)\//.test(item.path) ||
    /(?:copy|email|catalogue|content|workbook|localization|localisation)\.[jt]sx?$/.test(item.path) ||
    item.mailCompositionSignal;
}
const contentModules = [...data].filter(([file]) => isContent(file)).map(([file, value]) => {
  const { imports, ...signals } = value;
  return {
    ...signals,
    area: value.path.startsWith("mobile-app/") ? "native-mobile-source"
      : /^app\/api\/.+\/route\.[jt]s$/.test(value.path) ? "api-response-contract"
      : value.mailCompositionSignal || /(?:email|notifications)/.test(value.path) ? "message-or-email-source"
      : value.path.startsWith("app/") ? "route-or-shell" : value.path.startsWith("components/") ? "interface-component" : "authored-or-shared-copy",
    directSourceDependencies: imports.filter(isContent).map(rel),
    staticTestSourceReferences: sourceReferences(file),
    reviewStatus: "INVENTORIED_NOT_INDEPENDENTLY_LANGUAGE_APPROVED"
  };
}).sort((a, b) => a.path.localeCompare(b.path));
const parseErrors = [...data.values()].filter(item => item.parseDiagnostics.length);
if (parseErrors.length) {
  throw new Error("Cannot issue a complete syntax inventory: " + parseErrors.map(item => item.path).join(", "));
}
const sourceManifest = [...data.values()].map(item => ({ path: item.path, sha256: item.sha256 }));
const result = {
  schemaVersion: 1,
  requirement: "A44",
  purpose: "Complete source-entry and authored-content review map; no automatic acceptance promotion.",
  generator: "scripts/inventory-authored-content.mjs",
  sourceManifestSha256: hash(JSON.stringify(sourceManifest)),
  counts: {
    parsedSourceModules: data.size, pageEntries: routes.length,
    dynamicRoutePatterns: routes.filter(item => item.dynamic).length,
    contentModules: contentModules.length,
    apiResponseContractModules: contentModules.filter(item => item.area === "api-response-contract").length,
    mailCompositionModules: contentModules.filter(item => item.mailCompositionSignal).length,
    nativeMobileContentModules: contentModules.filter(item => item.area === "native-mobile-source").length,
    independentlyApprovedByThisInventory: 0
  },
  rules: [
    "All app page source entries and ancestor layout/error/loading/not-found entries are enumerated; dynamic routes are patterns, not a count of production records.",
    "Content candidates include rendered JSX/visible attributes, all interface components/API response contracts, possible human-message properties, report/learning/digital-package/horoscope sources, named copy/email modules and native-mobile UI sources. A candidate can contain only technical values; this is a review map, not a count of untranslated text.",
    "Locale keys and syntax signals identify review candidates only. Shared header translations do not establish translation of the page body.",
    "Test references are a static crosswalk. Actual executed receipts must be recorded separately against the deployed source.",
    "Literal API paths connect likely UI and server boundaries without treating a string reference as an executed request. Computed URLs and dynamic imports still need journey review.",
    "Stored CMS, shop, practitioner and customer content is not copied or inferred from source. Each identified database-backed journey needs an authorized runtime content inventory.",
    "Customer-entered names, technical identifiers, enum storage values, URLs, titles of external references and logs are not mechanically translated.",
    "Declared English paid course/workbook/reference products and English fictional samples retain their disclosure until separately authored translations are approved.",
    "No source-only marker, generated inventory, synthetic mailbox or AI review establishes independent native-language or real-inbox approval."
  ],
  declaredContentLanguageBoundaries: [
    { source: "lib/digital-packages/catalogue.ts", declaredLanguage: "en", scope: "Business-name PDF, self-study course, study workbook and reference-calendar PDF; retain catalogue disclosure." },
    { source: "lib/digital-packages/workbooks.ts", declaredLanguage: "en", scope: "Authored chapter bodies; localized navigation does not translate this content." },
    { source: "lib/learning/paid-course.ts", declaredLanguage: "en", scope: "Lesson composition from authored English chapters and cases." },
    { source: "lib/reports/fictional-sample.ts", declaredLanguage: "en", scope: "Explicit English fictional public sample; separate from selectable customer report language." }
  ],
  routes, contentModules, sourceManifest
};
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify({ inventory: rel(output), ...result.counts, sourceManifestSha256: result.sourceManifestSha256 }));
