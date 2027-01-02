/** Regression for omitted real UI tables and additive source-copy handoff. */
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { captureContinuationSources } from "./localization-continuation-source.mjs";

const require = createRequire(import.meta.url), ts = require("typescript");
const read = file => fs.readFileSync(file, "utf8");
const hash = value => createHash("sha256").update(value).digest("hex");
const locales = ["en", "hi", "hinglish"];
function collect(overrides = {}) {
  const units = [], seeds = [];
  const evidence = captureContinuationSources(file => overrides[file] ?? read(file),
    (id, source, sourceRef) => units.push({ id, source, sourceRef }),
    (locale, id, text) => seeds.push({ locale, id, text }));
  return { units, seeds, evidence };
}
const actual = collect();
assert.equal(new Set(actual.units.map(unit => unit.id)).size, actual.units.length);
assert.equal(actual.evidence.sourceOnly, true);
assert.equal(actual.evidence.nativeApproval, false);
assert.equal(actual.evidence.releaseAuthorized, false);
const byId = new Map(actual.units.map(unit => [unit.id, unit]));
const seedById = new Map(actual.seeds.map(seed => [seed.locale + ":" + seed.id, seed.text]));
const checks = [];
function check(label, callback) { callback(); checks.push(label); }

// Independently transpile the real copy modules and exercise their public getters.
// Dependency stubs expose no I/O and are not used to manufacture copy values.
const runtimeCache = new Map();
function runtime(file) {
  if (runtimeCache.has(file)) return runtimeCache.get(file);
  const mod = { exports: {} };
  const code = ts.transpileModule(read(file), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function("module", "exports", "require", code)(mod, mod.exports, specifier => {
    if (specifier === "@/lib/i18n") return { normalizeLocale: value => locales.includes(value) ? value : "en" };
    if (specifier === "@/lib/seo-seasonal") return { festivalHindi: {}, kumbhGuideDates: [], indiaEclipseDates: [] };
    if (specifier === "@/lib/admin/operations-control-copy") return { emailCategory: () => { throw Error("Diagnostic category lookup not permitted in source QA"); } };
    if (specifier === "@/lib/server-language") return { readLanguageFromRequest: () => { throw Error("No request in source QA"); } };
    const catalogueModules = ["accepted-concept-assets", "continuation-concept-assets", "real-photo-seeds", "market-price-seeds"];
    if (catalogueModules.some(name => specifier === "@/lib/shop/" + name)) return runtime(specifier.replace("@/", "") + ".ts");
    if (specifier === "@/lib/manual-catalogue") return runtime("lib/manual-catalogue.ts");
    if (specifier === "@/lib/shop/merchant-feed.mjs") return runtime("lib/shop/merchant-feed.mjs");
    throw Error("Unexpected copy-module runtime dependency: " + specifier);
  });
  runtimeCache.set(file, mod.exports);
  return mod.exports;
}
const runtimeTables = [
  ["shop.storefront", "lib/shop/storefront-copy.ts", (mod, locale) => mod.storefrontCopy[locale]],
  ["shop.admin", "lib/shop/admin-copy.ts", (mod, locale) => mod.shopAdminCopy(locale)],
  ["account.device", "lib/account/device-copy.ts", (mod, locale) => mod.deviceCopy(locale)],
  ["astrologer.workspace", "lib/astrologers/workspace-copy.ts", (mod, locale) => mod.workspaceCopy(locale)],
  ["expert.customer", "lib/expert-services/customer-copy.ts", (mod, locale) => mod.expertCustomerCopy[locale]],
  ["consultation.form", "lib/consultations/booking-copy.ts", (mod, locale) => mod.consultationBookingCopy[locale]],
  ["business.workspace", "lib/business-integrations/workspace-copy.ts", (mod, locale) => mod.businessWorkspaceCopy[locale]],
  ["business.field", "lib/business-integrations/workspace-copy.ts", (mod, locale) => mod.businessFieldLabels[locale]],
  ["business.scope", "lib/business-integrations/workspace-copy.ts", (mod, locale) => mod.businessScopeLabels[locale]],
  ["business.navigation", "lib/business-integrations/workspace-copy.ts", (mod, locale) => mod.adminNavigationLabels[locale]],
  ["business.billing", "lib/business-integrations/billing-copy.ts", (mod, locale) => mod.businessBillingCopy[locale]],
  ["business.branding", "lib/business-integrations/white-label/workspace-copy.ts", (mod, locale) => mod.r31WorkspaceCopy[locale]],
  ["deferred.workspace", "lib/deferred-services/copy.ts", (mod, locale) => mod.deferredCopy(locale)],
  ["calendar.reminder", "lib/calendar/reminder-copy.ts", (mod, locale) => mod.reminderCopy(locale)],
  ["home.zodiac", "lib/zodiac-home-copy.ts", (mod, locale) => mod.zodiacHomeCopy[locale]],
];
function leaves(value, trail = []) {
  if (typeof value === "string") return [[trail, value]];
  assert.ok(value && !Array.isArray(value) && typeof value === "object");
  return Object.entries(value).flatMap(([key, child]) => leaves(child, [...trail, key]));
}
let exactRuntimeValues = 0;
for (const [prefix, file, select] of runtimeTables) check("actual three-edition runtime copy: " + prefix, () => {
  const mod = runtime(file), expected = leaves(select(mod, "en"));
  assert.equal(actual.units.filter(unit => unit.id.startsWith(prefix + ".")).length, expected.length);
  for (const locale of locales) for (const [trail, value] of leaves(select(mod, locale))) {
    const id = prefix + "." + trail.map(key => encodeURIComponent(key).replaceAll(".", "%2E")).join(".");
    assert.equal(locale === "en" ? byId.get(id)?.source : seedById.get(locale + ":" + id), value);
    exactRuntimeValues++;
  }
});
check("actual bilingual seasonal SEO copy and source references", () => {
  const { seasonalCopy } = runtime("lib/seo-seasonal-copy.ts");
  const expected = [];
  for (const [guide, editions] of Object.entries(seasonalCopy)) {
    for (const key of ["title", "intro"]) expected.push({ id: "seo.seasonal." + guide + "." + key, en: editions.en[key], hi: editions.hi[key] });
    for (const [index, section] of editions.en.sections.entries()) {
      const identity = "section-" + hash(section[0]).slice(0, 20);
      for (const [offset, key] of ["heading", "body"].entries()) expected.push({ id: "seo.seasonal." + guide + "." + identity + "." + key, en: section[offset], hi: editions.hi.sections[index][offset] });
      assert.ok(actual.evidence.sourceLinks.some(link => link.guide === guide && link.section === identity && link.href === section[2] && link.translated === false));
    }
  }
  assert.equal(actual.units.filter(unit => unit.id.startsWith("seo.seasonal.")).length, expected.length);
  assert.equal(expected.length, 32);
  for (const row of expected) {
    assert.equal(byId.get(row.id).source, row.en);
    assert.equal(seedById.get("hi:" + row.id), row.hi);
    assert.equal(seedById.has("hinglish:" + row.id), false);
    exactRuntimeValues += 2;
  }
});
check("Shop source omission is repaired at the actual translator consumer", () => {
  assert.ok(read("components/shop-coming-soon-content.tsx").includes("translateDisplayRecord(storefrontCopy.en, tx)"));
  assert.equal(actual.units.filter(unit => unit.id.startsWith("shop.storefront.")).length, 91);
  assert.equal(byId.get("shop.storefront.shopOutageNote").source, runtime("lib/shop/storefront-copy.ts").storefrontCopy.en.shopOutageNote);
});
const catalogueFile = "lib/manual-catalogue.ts", catalogueSource = read(catalogueFile);
check("all seven actual visible catalogue fields match 112 runtime products and three editions", () => {
  const { shopProducts, plannedShopProducts } = runtime(catalogueFile), products = [...shopProducts, ...plannedShopProducts].map(runtime("lib/shop/owner-catalogue.ts").publishOwnerStock);
  const fields = ["name", "shortDescription", "longDescription", "imageAlt", "howToUse", "careNote", "disclaimer"];
  assert.equal(shopProducts.length, 12); assert.equal(plannedShopProducts.length, 100);
  assert.equal(actual.units.filter(unit => unit.id.startsWith("shop.catalogue.")).length, products.length * fields.length);
  assert.deepEqual(actual.evidence.catalogueSources.products.map(row => row.id), products.map(row => row.id));
  for (const product of products) for (const field of fields) for (const locale of locales) {
    const id = "shop.catalogue." + product.id + "." + field;
    assert.equal(locale === "en" ? byId.get(id)?.source : seedById.get(locale + ":" + id), product[field][locale]);
    exactRuntimeValues++;
  }
  assert.ok(actual.units.filter(unit => unit.id.startsWith("shop.catalogue.")).every(unit => !/\.(?:unitPricePaise|priceLabel|imageUrl|galleryImages|tags|status)$/.test(unit.id)));
});
check("catalogue description and template drift changes only dependent product sources", () => {
  const changed = collect({ [catalogueFile]: catalogueSource.replace("A classic rudraksha for calm, discipline, and daily spiritual grounding.", "A classic rudraksha for reflection and daily spiritual grounding.") });
  assert.equal(changed.units.length, actual.units.length);
  assert.deepEqual(changed.units.filter(unit => JSON.stringify(unit) !== JSON.stringify(byId.get(unit.id))).map(unit => unit.id),
    ["shop.catalogue.5-mukhi-rudraksha.shortDescription", "shop.catalogue.5-mukhi-rudraksha.longDescription"]);
  const template = collect({ [catalogueFile]: catalogueSource.replace(" Supplier specifications, exact photos, final price and availability must be confirmed before sale.", " Exact supplier specifications, photos, final price and availability must be confirmed before sale.") });
  const differences = template.units.filter(unit => JSON.stringify(unit) !== JSON.stringify(byId.get(unit.id)));
  assert.equal(differences.length, 0, "Withheld draft descriptions must not replace published guides");
  const file = "lib/shop/owner-catalogue.ts";
  const guides = collect({[file]:read(file).replace(/^(  "nx-[a-z0-9-]+": \[\d+, "[^"]+", "[^"]+", ")/gm,"$1Guide. ")});
  const edits = guides.units.filter(unit => JSON.stringify(unit) !== JSON.stringify(byId.get(unit.id)));
  assert.equal(edits.length,100);
  assert.ok(edits.every(unit => unit.id.startsWith("shop.catalogue.nx-exp-") && unit.id.endsWith(".longDescription")));
});
check("new catalogue items add only their own seven identities", () => {
  const source = catalogueSource.replace('product("5-mukhi-rudraksha",', 'product("source-probe", "rudraksha", "Peace", "Source probe", "स्रोत परीक्षण", "Source probe", "A source fixture.", "स्रोत नमूना।", "Source fixture."),\n  product("5-mukhi-rudraksha",');
  const changed = collect({ [catalogueFile]: source });
  assert.equal(changed.units.length, actual.units.length + 7);
  for (const unit of changed.units) if (byId.has(unit.id)) assert.deepEqual(unit, byId.get(unit.id));
});
check("product ordering does not rename or edit existing catalogue sources", () => {
  const first = catalogueSource.indexOf('  product("5-mukhi-rudraksha"'), second = catalogueSource.indexOf('  product("7-mukhi-rudraksha"'), third = catalogueSource.indexOf('  product("dhan-yog-bracelet"');
  const reordered = catalogueSource.slice(0, first) + catalogueSource.slice(second, third) + catalogueSource.slice(first, second) + catalogueSource.slice(third);
  const changed = collect({ [catalogueFile]: reordered });
  assert.deepEqual([...changed.units].sort((a, b) => a.id.localeCompare(b.id)), [...actual.units].sort((a, b) => a.id.localeCompare(b.id)));
  assert.deepEqual([...changed.seeds].sort((a, b) => (a.locale + a.id).localeCompare(b.locale + b.id)), [...actual.seeds].sort((a, b) => (a.locale + a.id).localeCompare(b.locale + b.id)));
});
check("catalogue constructors reject unbound calls, malformed tuples, changed bindings and duplicate identities", () => {
  const variants = [
    catalogueSource.replace('product("5-mukhi-rudraksha",', 'privateProduct("5-mukhi-rudraksha",'),
    catalogueSource.replace('product("7-mukhi-rudraksha",', 'product("5-mukhi-rudraksha",'),
    catalogueSource.replace('"two-faced devotional bead"', '"two-faced devotional bead", "unexpected item"'),
    catalogueSource.replace('items.map(([en,hi,description])', 'items.map(([hi,en,description])'),
    catalogueSource.replace('shortDescription:{en:"Planned "+description+"."', 'shortDescription:{en:fetchPrivateDescription()'),
    catalogueSource.replace('const now = "2026-05-24T00:00:00.000Z";', 'const now = "2026-05-24T00:00:00.000Z"; mutateSource();'),
  ];
  for (const source of variants) assert.throws(() => collect({ [catalogueFile]: source }), /Unsupported catalogue source/);
});
check("catalogue reference alt text is exact and getter/consumer changes fail closed", () => {
  const file = "lib/shop/real-photo-seeds.ts", source = read(file);
  const changed = collect({ [file]: source.replace("A real photograph of a Panchamukhi Rudraksha bead; not Naksharix inventory", "Panchamukhi Rudraksha bead photograph; not Naksharix inventory") });
  assert.deepEqual(changed.units.filter(unit => JSON.stringify(unit) !== JSON.stringify(byId.get(unit.id))).map(unit => unit.id), ["shop.catalogue.5-mukhi-rudraksha.imageAlt"]);
  assert.throws(() => collect({ [file]: source.replace("return referenceProductPhotos[id];", "return privateProductPhotos[id];") }), /Unsupported catalogue source/);
  const detail = "app/shop/[slug]/page.tsx";
  assert.throws(() => collect({ [detail]: read(detail).replaceAll("product.disclaimer[locale]", "product.customDisclaimer[locale]") }), /catalogue text consumer changed/);
});
check("unrelated source movement preserves every unit, ID and seed", () => {
  const shifted = Object.fromEntries(actual.evidence.sourceFiles.map(file => [file, "\n// Source movement does not change authored meaning.\n" + read(file)]));
  assert.deepEqual(collect(shifted), actual);
});
const storefront = "lib/shop/storefront-copy.ts", storefrontSource = read(storefront);
check("one English edit changes one hash-bound source only", () => {
  const changed = collect({ [storefront]: storefrontSource.replace('"title": "Naksharix Spiritual Catalogue"', '"title": "Naksharix Spiritual Product Catalogue"') });
  assert.equal(changed.units.length, actual.units.length);
  const differences = changed.units.filter(unit => JSON.stringify(unit) !== JSON.stringify(byId.get(unit.id)));
  assert.deepEqual(differences.map(unit => unit.id), ["shop.storefront.title"]);
  assert.notEqual(changed.evidence.records.find(row => row.id === "shop.storefront.title").sourceSha256,
    actual.evidence.records.find(row => row.id === "shop.storefront.title").sourceSha256);
});
check("a new aligned key adds one source without renaming existing units", () => {
  let source = storefrontSource;
  for (const locale of locales) source = source.replace('"' + locale + '": {', '"' + locale + '": {\n"sourceProbe": "Probe ' + locale + '",');
  const changed = collect({ [storefront]: source });
  assert.equal(changed.units.length, actual.units.length + 1);
  for (const unit of changed.units) if (byId.has(unit.id)) assert.deepEqual(unit, byId.get(unit.id));
});
const failures = [
  ["nonliteral provider or function value", storefrontSource.replace('"browse": "Browse the catalogue"', '"browse": fetchPrivateCopy()'), /Nonliteral continuation source value/],
  ["unmatched language key", storefrontSource.replace('"browse": "Browse the catalogue",', ''), /Unaligned continuation source keys/],
  ["unreviewed source locale", storefrontSource.replace('"en": {', '"fr": {}, "en": {'), /Unexpected continuation source locales/],
  ["duplicate source key", storefrontSource.replace('"en": {', '"en": {"title":"Duplicate",'), /Duplicate\/unsafe continuation source key/],
  ["prototype source key", storefrontSource.replace('"en": {', '"en": {"__proto__":"Unsafe",'), /Duplicate\/unsafe continuation source key/],
  ["Hindi in English source", storefrontSource.replace('"browse": "Browse the catalogue"', '"browse": "कैटलॉग देखें"'), /Non-English continuation source leaf/],
  ["empty source", storefrontSource.replace('"browse": "Browse the catalogue"', '"browse": ""'), /Unaligned continuation source leaf/],
  ["source syntax error", storefrontSource + "\nconst broken = ;", /Cannot parse continuation source/],
];
for (const [name, source, pattern] of failures) check("refuse " + name, () => assert.throws(() => collect({ [storefront]: source }), pattern));
check("unknown and cyclic local aliases are refused", () => {
  const file = "lib/business-integrations/billing-copy.ts", source = read(file);
  assert.throws(() => collect({ [file]: source.replace("  en,", "  en: missingSource,") }), /Unresolved continuation source alias/);
  assert.throws(() => collect({ [file]: source.replace("  en,", "  en: businessBillingCopy,") }), /Unresolved continuation source alias/);
});
check("unsafe spread and unaligned triplets are refused", () => {
  const file = "lib/shop/admin-copy.ts", source = read(file);
  assert.throws(() => collect({ [file]: source.replace("const messages={", "const messages={...privateValues,") }), /Nonliteral continuation source key/);
  assert.throws(() => collect({ [file]: source.replace("const messages={", 'const messages={extra:["English","Hindi"],') }), /Unaligned continuation triple/);
});
check("seasonal source alignment and actual consumer are required", () => {
  const file = "lib/seo-seasonal-copy.ts", source = read(file);
  assert.throws(() => collect({ [file]: source.replace('"hi": {', '"hinglish": {') }), /Unexpected seasonal source guide or edition/);
  const renderer = "components/seo/seasonal-guides.tsx";
  assert.throws(() => collect({ [renderer]: read(renderer).replace("seasonalCopy[guide][locale]", "unrelatedCopy[guide][locale]") }), /Seasonal source consumer changed/);
  const href = "https://simhasthamahakumbh.maharashtra.gov.in/live-event-schedule";
  assert.throws(() => collect({ [file]: source.replace(href, "https://example.invalid/unmatched") }), /Unaligned seasonal source reference/);
});
check("emission is exact source text, never target approvals", () => {
  assert.ok(actual.units.every(unit => !/^https?:\/\//.test(unit.source)));
  assert.equal(actual.evidence.records.length, actual.units.length);
  for (const row of actual.evidence.records) assert.equal(row.sourceSha256, hash(byId.get(row.id).source.trim()));
});
console.log(JSON.stringify({ status: "PASS", checks: checks.length, sourceUnits: actual.units.length,
  sourceFiles: actual.evidence.sourceFiles.length, namedTables: actual.evidence.tables.length,
  independentlyExecutedRuntimeValues: exactRuntimeValues, inferenceCalls: 0, nativeApprovals: 0,
  releaseAuthorized: false, tests: checks }));
