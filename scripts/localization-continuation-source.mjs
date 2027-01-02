/** Exact authored continuation tables; no application execution or private data. */
import { createHash } from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const locales = ["en", "hi", "hinglish"];
const digest = text => createHash("sha256").update(text).digest("hex");
const segment = key => encodeURIComponent(key).replaceAll(".", "%2E");
const unwrap = node => {
  while (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) node = node.expression;
  return node;
};

// The containers are actual authored interface/message tables. Code constants,
// API decision tokens, stored customer text and target draft packs are excluded.
export const continuationSourceTables = [
  ["shop.storefront", "lib/shop/storefront-copy.ts", "storefrontCopy", "locales"],
  ["shop.admin", "lib/shop/admin-copy.ts", "messages", "triples"],
  ["account.device", "lib/account/device-copy.ts", "text", "triples"],
  ["astrologer.workspace", "lib/astrologers/workspace-copy.ts", "text", "triples"],
  ["expert.customer", "lib/expert-services/customer-copy.ts", "expertCustomerCopy", "locales"],
  ["consultation.form", "lib/consultations/booking-copy.ts", "consultationBookingCopy", "locales"],
  ["business.workspace", "lib/business-integrations/workspace-copy.ts", "businessWorkspaceCopy", "locales"],
  ["business.field", "lib/business-integrations/workspace-copy.ts", "businessFieldLabels", "locales"],
  ["business.scope", "lib/business-integrations/workspace-copy.ts", "businessScopeLabels", "locales"],
  ["business.navigation", "lib/business-integrations/workspace-copy.ts", "adminNavigationLabels", "locales"],
  ["business.billing", "lib/business-integrations/billing-copy.ts", "businessBillingCopy", "locales"],
  ["business.branding", "lib/business-integrations/white-label/workspace-copy.ts", "r31WorkspaceCopy", "locales"],
  ["business.brandingState", "lib/business-integrations/white-label/workspace-copy.ts", "states", "locales"],
  ["business.brandingReport", "lib/business-integrations/white-label/workspace-copy.ts", "r31ReportLabels", "locales"],
  ["deferred.workspace", "lib/deferred-services/copy.ts", "copy", "triples"],
  ["deferred.service", "lib/deferred-services/copy.ts", "services", "triples"],
  ["deferred.state", "lib/deferred-services/copy.ts", "states", "triples"],
  ["calendar.reminder", "lib/calendar/reminder-copy.ts", "messages", "triples"],
  ["email.diagnostic", "lib/admin/diagnostic-email-copy.ts", "copy", "locales"],
  ["home.zodiac", "lib/zodiac-home-copy.ts", "zodiacHomeCopy", "locales"],
];

function sourceDeclarations(file, source) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  if (tree.parseDiagnostics.length) throw Error("Cannot parse continuation source: " + file);
  const declarations = new Map(), functions = new Map();
  // Resolve only local top-level const aliases, never a runtime import/call.
  for (const statement of tree.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      if (functions.has(statement.name.text)) throw Error("Duplicate continuation function: " + file);
      functions.set(statement.name.text, statement);
    }
    if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.Const)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name) || !declaration.initializer) continue;
      if (declarations.has(declaration.name.text)) throw Error("Duplicate continuation declaration: " + file);
      declarations.set(declaration.name.text, declaration.initializer);
    }
  }
  function literal(raw, resolving = new Set()) {
    const node = unwrap(raw);
    if (ts.isStringLiteralLike(node)) return node.text;
    if (file === "lib/shop/owner-catalogue.ts" && ts.isNumericLiteral(node)) return Number(node.text);
    if (ts.isIdentifier(node)) {
      if (!declarations.has(node.text) || resolving.has(node.text)) throw Error("Unresolved continuation source alias: " + file + "#" + node.text);
      return literal(declarations.get(node.text), new Set([...resolving, node.text]));
    }
    if (ts.isArrayLiteralExpression(node)) return node.elements.map(item => literal(item, resolving));
    if (ts.isObjectLiteralExpression(node)) {
      const value = Object.create(null);
      for (const property of node.properties) {
        if (!(ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property)) ||
            !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))) throw Error("Nonliteral continuation source key: " + file);
        const key = property.name.text;
        if (["__proto__", "constructor", "prototype"].includes(key) || Object.hasOwn(value, key)) throw Error("Duplicate/unsafe continuation source key: " + file + "#" + key);
        value[key] = literal(ts.isPropertyAssignment(property) ? property.initializer : property.name, resolving);
      }
      return value;
    }
    throw Error("Nonliteral continuation source value: " + file + ":" + ts.SyntaxKind[node.kind]);
  }
  return {
    literal,
    declaration(name) {
      if (!declarations.has(name)) throw Error("Missing continuation source table: " + file + "#" + name);
      return declarations.get(name);
    },
    table(name) { return literal(this.declaration(name)); },
    function(name) {
      if (!functions.has(name)) throw Error("Missing continuation function: " + file + "#" + name);
      return functions.get(name);
    },
  };
}

const catalogueFields = ["name", "shortDescription", "longDescription", "imageAlt", "howToUse", "careNote", "disclaimer"];

// Interpret only the finite authored text expressions in the two catalogue
// constructors. No application module, imported function or customer row runs.
function captureCatalogueSources(read, catalogue, module, emit) {
  const file = "lib/manual-catalogue.ts", photoFile = "lib/shop/real-photo-seeds.ts";
  const fail = detail => { throw Error("Unsupported catalogue source: " + detail); };
  function properties(raw) {
    const node = unwrap(raw), result = new Map();
    if (!ts.isObjectLiteralExpression(node)) fail("expected object");
    for (const item of node.properties) {
      if (!(ts.isPropertyAssignment(item) || ts.isShorthandPropertyAssignment(item)) ||
          !(ts.isIdentifier(item.name) || ts.isStringLiteral(item.name))) fail("nonliteral object member");
      const key = item.name.text;
      if (["__proto__", "prototype", "constructor"].includes(key) || result.has(key)) fail("duplicate/unsafe object key");
      result.set(key, ts.isPropertyAssignment(item) ? item.initializer : item.name);
    }
    return result;
  }
  function bodyParts(body, expectedLocals) {
    if (!body || !ts.isBlock(body)) fail("constructor body");
    const locals = new Map(); let returned;
    for (const statement of body.statements) {
      if (returned) fail("statement after return");
      if (ts.isReturnStatement(statement) && statement.expression) returned = statement.expression;
      else if (ts.isVariableStatement(statement) && (statement.declarationList.flags & ts.NodeFlags.Const)) {
        for (const declaration of statement.declarationList.declarations) {
          if (!ts.isIdentifier(declaration.name) || !declaration.initializer || locals.has(declaration.name.text)) fail("constructor local");
          locals.set(declaration.name.text, declaration.initializer);
        }
      } else fail("constructor control flow");
    }
    if (!returned || [...locals.keys()].sort().join(",") !== [...expectedLocals].sort().join(",")) fail("constructor locals changed");
    return { returned, locals };
  }
  function parameters(node, names) {
    if (node.parameters.length !== names.length || node.parameters.some((parameter, i) => !ts.isIdentifier(parameter.name) || parameter.name.text !== names[i] || parameter.initializer || parameter.dotDotDotToken)) fail("constructor parameters");
  }
  function destructured(node, names) {
    if (!ts.isArrowFunction(node) || node.parameters.length !== 1) fail("catalogue map callback");
    const parameter = node.parameters[0], pattern = parameter.name;
    if (parameter.initializer || parameter.dotDotDotToken || !ts.isArrayBindingPattern(pattern) || pattern.elements.length !== names.length ||
        pattern.elements.some((item, i) => !ts.isBindingElement(item) || !ts.isIdentifier(item.name) || item.name.text !== names[i] || item.initializer || item.dotDotDotToken || item.propertyName)) fail("catalogue map binding");
  }
  function mapCallback(raw, object, method) {
    const node = unwrap(raw);
    if (!ts.isCallExpression(node) || node.arguments.length !== 1 || !ts.isPropertyAccessExpression(node.expression) ||
        !ts.isIdentifier(node.expression.expression) || node.expression.expression.text !== object || node.expression.name.text !== method) fail("catalogue map expression");
    return node.arguments[0];
  }
  const product = catalogue.function("product");
  const productParams = ["id", "category", "purpose", "en", "hi", "hinglish", "descEn", "descHi", "descHinglish"];
  parameters(product, productParams);
  const productBody = bodyParts(product.body, ["now", "marketPricePaise", "purposeTag"]);
  const disclaimer = catalogue.function("productDisclaimer"); parameters(disclaimer, []);
  const disclaimerCopy = catalogue.literal(bodyParts(disclaimer.body, []).returned);
  const photos = module(photoFile), referencePhotos = photos.table("referenceProductPhotos");
  const photoGetter = photos.function("referencePhotoForProduct"); parameters(photoGetter, ["id"]);
  const photoReturn = bodyParts(photoGetter.body, []).returned;
  if (!ts.isElementAccessExpression(photoReturn) || !ts.isIdentifier(photoReturn.expression) || photoReturn.expression.text !== "referenceProductPhotos" ||
      !ts.isIdentifier(photoReturn.argumentExpression) || photoReturn.argumentExpression.text !== "id") fail("photo reference lookup changed");

  function value(raw, bindings) {
    if (!raw) fail("missing source expression");
    const node = unwrap(raw);
    if (ts.isStringLiteralLike(node)) return node.text;
    if (file === "lib/shop/owner-catalogue.ts" && ts.isNumericLiteral(node)) return Number(node.text);
    if (ts.isNumericLiteral(node) && Number.isSafeInteger(Number(node.text)) && Number(node.text) >= 0 && Number(node.text) <= 50) return Number(node.text);
    if (ts.isIdentifier(node)) {
      if (!Object.hasOwn(bindings, node.text)) fail("unbound " + node.text);
      return bindings[node.text];
    }
    if (ts.isObjectLiteralExpression(node)) return Object.fromEntries([...properties(node)].map(([key, child]) => [key, value(child, bindings)]));
    if (ts.isTemplateExpression(node)) return node.head.text + node.templateSpans.map(span => {
      const resolved = value(span.expression, bindings);
      if (typeof resolved !== "string") fail("nontext template substitution");
      return resolved + span.literal.text;
    }).join("");
    if (ts.isBinaryExpression(node)) {
      const left = value(node.left, bindings);
      if (node.operatorToken.kind === ts.SyntaxKind.BarBarToken) return left || value(node.right, bindings);
      const right = value(node.right, bindings);
      if (node.operatorToken.kind === ts.SyntaxKind.PlusToken && typeof left === "string" && typeof right === "string") return left + right;
      fail("nontext binary expression");
    }
    if (ts.isElementAccessExpression(node)) {
      const target = value(node.expression, bindings), key = value(node.argumentExpression, bindings);
      if (!target || typeof target !== "object" || ["__proto__", "prototype", "constructor"].includes(String(key)) || !Object.hasOwn(target, key)) fail("missing catalogue lookup");
      return target[key];
    }
    if (ts.isPropertyAccessExpression(node) && node.name.text === "alt") {
      const target = value(node.expression, bindings);
      if (target === undefined && node.questionDotToken) return undefined;
      if (!target || typeof target !== "object" || typeof target.alt !== "string") fail("photo alt lookup");
      return target.alt;
    }
    if (ts.isCallExpression(node)) {
      if (ts.isIdentifier(node.expression)) {
        if (node.expression.text === "productDisclaimer" && node.arguments.length === 0) return disclaimerCopy;
        if (node.expression.text === "referencePhotoForProduct" && node.arguments.length === 1) {
          const id = value(node.arguments[0], bindings);
          if (typeof id !== "string") fail("photo reference identity");
          return Object.hasOwn(referencePhotos, id) ? referencePhotos[id] : undefined;
        }
      }
      if (ts.isPropertyAccessExpression(node.expression)) {
        const text = value(node.expression.expression, bindings), method = node.expression.name.text;
        if (typeof text !== "string") fail("nontext method receiver");
        if (method === "toLowerCase" && node.arguments.length === 0) return text.toLowerCase();
        if (method === "slice" && node.arguments.length === 1) {
          const offset = value(node.arguments[0], bindings);
          if (Number.isSafeInteger(offset)) return text.slice(offset);
        }
        if (method === "replace" && node.arguments.length === 2 && ts.isRegularExpressionLiteral(node.arguments[0])) {
          const pattern = node.arguments[0].text, end = pattern.lastIndexOf("/"), replacement = value(node.arguments[1], bindings);
          if (typeof replacement !== "string" || !/^[gi]*$/.test(pattern.slice(end + 1))) fail("slug replacement");
          return text.replace(new RegExp(pattern.slice(1, end), pattern.slice(end + 1)), replacement);
        }
      }
    }
    fail("expression " + ts.SyntaxKind[node.kind]);
  }
  const products = [], ids = new Set();
  const directFile = "lib/shop/owner-catalogue.ts";
  const direct = module(directFile).table("directInventory");
  const categories = catalogue.table("shopCategories");
  function capture(container, returned, bindings) {
    const fields = properties(returned), id = value(fields.get("id"), bindings);
    if (typeof id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || ids.has(id)) fail("duplicate/invalid product identity");
    ids.add(id);
    for (const field of catalogueFields) {
      if (!fields.has(field)) fail("missing product field " + field);
      const editions = value(fields.get(field), bindings);
      if (!editions || Object.keys(editions).sort().join(",") !== "en,hi,hinglish") fail("product field editions");
      // Validate the template even when a published edition supersedes its text.
      // Only display text is emitted. Price and internal tags stay out of translation.
      const entry = direct[bindings.slug];
      if (entry && ["longDescription","shortDescription","imageAlt"].includes(field)) {
        if (entry.length !== 6 || entry[1] !== bindings.category || entry[2] !== bindings.en) fail("direct product identity");
        const {en,hi,description,category} = bindings;
        const label = categories.find(row=>row.key === category)?.hi || category;
        const summary = description.replace(/^./, c=>c.toUpperCase()) + ".";
        const actual = field === "longDescription" ? {en:entry[3],hi:entry[4],hinglish:entry[5]} :
          field === "shortDescription" ? {en:summary,hi:hi+" · "+label,hinglish:summary} :
          {en:en+" illustration",hi:hi+" का चित्रण",hinglish:en+" ka illustration"};
        emit("shop.catalogue",directFile,"directInventory",[id,field],actual);
      } else emit("shop.catalogue", file, container, [id, field], editions);
    }
    products.push({ id, container, fields: catalogueFields });
  }
  const initial = unwrap(catalogue.declaration("shopProducts"));
  if (!ts.isArrayLiteralExpression(initial) || !initial.elements.length) fail("initial catalogue array");
  for (const node of initial.elements) {
    if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression) || node.expression.text !== "product" || node.arguments.length !== productParams.length) fail("literal product call");
    const args = node.arguments.map(arg => catalogue.literal(arg));
    if (args.some(arg => typeof arg !== "string" || !arg.trim())) fail("literal product argument");
    capture("shopProducts", productBody.returned, Object.fromEntries(productParams.map((name, i) => [name, args[i]])));
  }
  const groupMap = mapCallback(catalogue.declaration("plannedShopProducts"), "expansionGroups", "flatMap");
  destructured(groupMap, ["category", "purpose", "items"]);
  const itemMap = mapCallback(groupMap.body, "items", "map"); destructured(itemMap, ["en", "hi", "description"]);
  const planned = bodyParts(itemMap.body, ["slug", "rule", "date", "references"]);
  const groups = catalogue.table("expansionGroups"), rules = catalogue.table("expansionRules");
  if (!Array.isArray(groups) || !groups.length) fail("expansion groups");
  for (const group of groups) {
    if (!Array.isArray(group) || group.length !== 3 || group.slice(0, 2).some(item => typeof item !== "string" || !item.trim()) || !Array.isArray(group[2])) fail("expansion group tuple");
    const [category, purpose, items] = group;
    if (!Array.isArray(rules[category]) || rules[category].length !== 4 || rules[category].some(item => typeof item !== "string" || !item.trim())) fail("expansion care rule");
    for (const item of items) {
      if (!Array.isArray(item) || item.length !== 3 || item.some(text => typeof text !== "string" || !text.trim())) fail("expansion product tuple");
      const [en, hi, description] = item, bindings = { category, purpose, en, hi, description, expansionRules: rules };
      bindings.slug = value(planned.locals.get("slug"), bindings);
      bindings.rule = value(planned.locals.get("rule"), bindings);
      capture("plannedShopProducts", planned.returned, bindings);
    }
  }
  const detailFile = "app/shop/[slug]/page.tsx", detail = read(detailFile);
  if (catalogueFields.some(field => !detail.includes("product." + field + "[locale]")) ||
      !read("components/shop-coming-soon-content.tsx").includes("tx(product.name.en)")) fail("catalogue text consumer changed");
  return { products, fields: catalogueFields, sourceFile: file, photoAltSourceFile: photoFile,
    consumers: [detailFile, "components/shop-coming-soon-content.tsx"],
    boundary: "Authored seed products only. Numeric prices, identifiers, asset URLs, gallery metadata and saved customer/admin overrides are excluded." };
}

export function captureContinuationSources(read, add, addSeed) {
  const modules = new Map(), records = [], tables = [], emitted = new Set();
  function module(file) {
    if (!modules.has(file)) modules.set(file, sourceDeclarations(file, read(file)));
    return modules.get(file);
  }
  function emit(prefix, file, variable, keys, values, editions = locales) {
    if (editions.some(locale => typeof values[locale] !== "string" || !values[locale].trim())) throw Error("Unaligned continuation source leaf: " + file + "#" + variable + "." + keys.join("."));
    if (/\p{Script=Devanagari}/u.test(values.en)) throw Error("Non-English continuation source leaf: " + file);
    const id = [prefix, ...keys.map(segment)].join(".");
    if (emitted.has(id)) throw Error("Duplicate continuation source identity: " + id);
    emitted.add(id);
    const sourceRef = file + "#" + variable + "." + keys.join(".");
    add(id, values.en, sourceRef);
    for (const locale of editions.filter(locale => locale !== "en")) addSeed(locale, id, values[locale]);
    records.push({ id, sourceRef, sourceSha256: digest(values.en.trim()) });
  }
  function aligned(prefix, file, variable, keys, editions) {
    const english = editions.en;
    if (typeof english === "string") return emit(prefix, file, variable, keys, editions);
    if (Array.isArray(english)) {
      if (locales.some(locale => !Array.isArray(editions[locale]) || editions[locale].length !== english.length)) throw Error("Unaligned continuation source array: " + file + "#" + variable);
      for (const [index, value] of english.entries()) {
        // Content-bound list identities survive insertion/reordering of unrelated
        // items. A duplicate in the same list is refused instead of conflated.
        const identity = "item-" + digest(JSON.stringify(value)).slice(0, 20);
        aligned(prefix, file, variable, [...keys, identity], Object.fromEntries(locales.map(locale => [locale, editions[locale][index]])));
      }
      return;
    }
    if (!english || typeof english !== "object" || locales.some(locale => !editions[locale] || Array.isArray(editions[locale]) || typeof editions[locale] !== "object")) throw Error("Invalid continuation source object: " + file + "#" + variable);
    const childKeys = Object.keys(english).sort();
    if (locales.some(locale => JSON.stringify(Object.keys(editions[locale]).sort()) !== JSON.stringify(childKeys))) throw Error("Unaligned continuation source keys: " + file + "#" + variable);
    for (const key of childKeys) aligned(prefix, file, variable, [...keys, key], Object.fromEntries(locales.map(locale => [locale, editions[locale][key]])));
  }
  for (const [prefix, file, variable, shape] of continuationSourceTables) {
    const value = module(file).table(variable), before = records.length;
    if (shape === "locales") {
      if (JSON.stringify(Object.keys(value).sort()) !== JSON.stringify([...locales].sort())) throw Error("Unexpected continuation source locales: " + file + "#" + variable);
      aligned(prefix, file, variable, [], value);
    } else {
      if (!value || Array.isArray(value) || typeof value !== "object") throw Error("Invalid continuation triple table: " + file);
      for (const key of Object.keys(value).sort()) {
        if (!Array.isArray(value[key]) || value[key].length !== 3) throw Error("Unaligned continuation triple: " + file + "#" + key);
        aligned(prefix, file, variable, [key], Object.fromEntries(locales.map((locale, index) => [locale, value[key][index]])));
      }
    }
    tables.push({ prefix, file, variable, units: records.length - before });
  }

  const catalogueFile = "lib/manual-catalogue.ts", catalogue = module(catalogueFile);
  const categories = catalogue.table("shopCategories");
  if (!Array.isArray(categories)) throw Error("Invalid shop category source");
  for (const item of categories) {
    if (!item || typeof item.key !== "string" || !/^[a-z0-9-]+$/.test(item.key) || Object.keys(item).sort().join(",") !== "en,hi,hinglish,key") throw Error("Invalid shop category source fields");
    emit("shop.category", catalogueFile, "shopCategories", [item.key], item);
  }
  const purposes = module("lib/shop/storefront-copy.ts").table("purposes");
  for (const [english, translations] of Object.entries(purposes)) {
    if (!Array.isArray(translations) || translations.length !== 2) throw Error("Invalid shop purpose source");
    emit("shop.purpose", "lib/shop/storefront-copy.ts", "purposes", [english], { en: english, hi: translations[0], hinglish: translations[1] });
  }
  const seasonalFile = "lib/seo-seasonal-copy.ts", seasonal = module(seasonalFile).table("seasonalCopy");
  const renderer = "components/seo/seasonal-guides.tsx", passages = "lib/search/answer-passages.ts";
  if (!read(renderer).includes("seasonalCopy[guide][locale]") || !read(passages).includes("seasonalCopy[key][locale].sections")) throw Error("Seasonal source consumer changed");
  const sourceLinks = [];
  for (const [guide, editions] of Object.entries(seasonal)) {
    if (!["kumbh", "festivals", "eclipses"].includes(guide) || Object.keys(editions).sort().join(",") !== "en,hi") throw Error("Unexpected seasonal source guide or edition");
    if (["en", "hi"].some(locale => Object.keys(editions[locale]).sort().join(",") !== "intro,sections,title")) throw Error("Unexpected seasonal source fields");
    for (const field of ["title", "intro"]) emit("seo.seasonal", seasonalFile, "seasonalCopy", [guide, field],
      { en: editions.en[field], hi: editions.hi[field] }, ["en", "hi"]);
    if (!Array.isArray(editions.en.sections) || !Array.isArray(editions.hi.sections) || editions.en.sections.length !== editions.hi.sections.length) throw Error("Unaligned seasonal source sections");
    for (const [index, section] of editions.en.sections.entries()) {
      const translated = editions.hi.sections[index];
      if ([section, translated].some(row => !Array.isArray(row) || row.length !== 3 || row.some(value => typeof value !== "string" || !value.trim()) || !/^(?:https:\/\/|\/(?!\/))/.test(row[2]) || row[2].includes("\\")) ||
          ([section[2], translated[2]].some(href => href.startsWith("https://")) && section[2] !== translated[2])) throw Error("Unaligned seasonal source reference");
      const identity = "section-" + digest(section[0]).slice(0, 20);
      for (const [offset, field] of ["heading", "body"].entries()) emit("seo.seasonal", seasonalFile, "seasonalCopy", [guide, identity, field],
        { en: section[offset], hi: translated[offset] }, ["en", "hi"]);
      sourceLinks.push({ guide, section: identity, href: section[2], hindiHref: translated[2], translated: false });
    }
  }
  const catalogueSources = captureCatalogueSources(read, catalogue, module, emit);
  return {
    schemaVersion: 1, sourceLanguage: "en", sourceFiles: [...modules.keys()], tables, records, sourceLinks, catalogueSources,
    sourceOnly: true, nativeApproval: false, releaseAuthorized: false,
    boundary: "Exact named authored containers only; no claim of whole-site coverage, live customer content, native review or service activation.",
  };
}
