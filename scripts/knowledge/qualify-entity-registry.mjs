/** Source and semantic qualification. This does not approve source claims or publication. */
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import ts from "typescript";
import {sourceLoader} from "../qa-browser-module-loader.mjs";

const sha = value => createHash("sha256").update(value).digest("hex");
const slug = value => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const sorted = values => [...values].sort();

export function qualifyEntityRegistry(registry, inventory, {load = sourceLoader()} = {}) {
  const entities = new Map(registry.entities.map(entity => [entity.id, entity]));
  assert.equal(entities.size, registry.entities.length, "Duplicate entity identity");
  const topics = new Map(inventory.topics.map(topic => [topic.id, topic]));
  const expectedEntities = new Set(topics.keys());
  assert.equal(topics.size, inventory.topics.length, "Duplicate current topic");
  const frozen = JSON.parse(gunzipSync(readFileSync("fixtures/knowledge/pr168-source-topics-v1.json.gz")));
  const parents = new Map();
  const links = new Set();
  for (const edge of registry.edges) {
    assert(entities.has(edge.from) && entities.has(edge.to) && edge.from !== edge.to, "Unresolved registry edge");
    const signature = JSON.stringify(edge);
    assert(!links.has(signature), "Duplicate registry edge");
    links.add(signature);
    if (edge.relation === "parent") {
      assert(!parents.has(edge.from), "Multiple canonical parents");
      parents.set(edge.from, edge.to);
    }
  }
  for (const entity of registry.entities) {
    assert.equal(entity.id, load("lib/knowledge/entity-id.ts").canonicalEntityId(entity.kind, entity.key), "Noncanonical identity");
    assert(registry.sources[entity.source], "Unknown owning source");
    assert(/^[a-f0-9]{64}$/.test(entity.sourceHash), "Missing source record hash");
    assert(["active", "held", "planned", "deferred"].includes(entity.status), "Unknown source status");
    if (entity.historicalSource) assert(registry.sources[entity.historicalSource]?.revision, "Lost historical source");
    const visited = new Set([entity.id]);
    for (let parent = parents.get(entity.id); parent; parent = parents.get(parent)) {
      assert(!visited.has(parent), "Cyclic canonical parent");
      visited.add(parent);
    }
  }
  for (const topic of inventory.topics) {
    const entity = entities.get(topic.id);
    assert(entity, "Current source topic omitted: " + topic.id);
    assert.equal(entity.semanticType, topic.kind, "Current semantic kind differs: " + topic.id);
    assert.equal(entity.availability, topic.availability, "Current availability differs: " + topic.id);
    assert.deepEqual(entity.targets, topic.targets, "Current locale target differs: " + topic.id);
    assert.equal(parents.get(topic.id) ?? null, topic.parent ?? null, "Current parent differs: " + topic.id);
    for (const [key, value] of Object.entries(topic.attributes ?? {})) {
      // Dependency bookkeeping is carried in registry.sources/dependencies.
      if (key !== "sourceDependencies") assert.deepEqual(entity.attributes?.[key], value, "Current source attribute differs: " + topic.id + "." + key);
    }
    if (["held", "private"].includes(topic.availability)) assert.equal(entity.status, "held", "Held topic promoted");
  }
  for (const row of frozen.topics) {
    const entity = entities.get(row.id);
    assert(entity && entity.historicalSource === frozen.commit + ":" + row.evidence, "Established identity/provenance lost");
  }
  for (const [file, expected] of Object.entries(inventory.sourceDigests)) {
    assert.equal(expected, sha(readFileSync(file)), "Current source inventory is stale: " + file);
    assert.deepEqual(registry.sources[file], {path: file, revision: null, sha256: expected}, "Unpinned current source: " + file);
  }
  for (const file of ["fixtures/knowledge/pr168-source-topics-v1.json.gz", "fixtures/knowledge/pr170-planned-products-v1.json.gz"])
    assert.equal(registry.sources[file]?.sha256, sha(readFileSync(file)), "Unpinned immutable inventory fixture");

  const catalogue = load("lib/manual-catalogue.ts");
  const planned = catalogue.plannedShopProducts ?? JSON.parse(gunzipSync(readFileSync("fixtures/knowledge/pr170-planned-products-v1.json.gz"))).planned;
  const expectedProducts = new Map([...catalogue.shopProducts.map(row => ["product:" + row.slug, row.status === "active" ? "active" : "held"]),
    ...planned.map(row => ["product:" + row.id, "planned"])]);
  const completeKind = (kind, keys) => {
    keys = [...keys];
    assert.deepEqual(sorted(registry.entities.filter(row => row.kind === kind).map(row => row.key)), sorted(keys), "Owning catalogue coverage: " + kind);
    for (const key of keys) expectedEntities.add(load("lib/knowledge/entity-id.ts").canonicalEntityId(kind,key));
  };
  completeKind("product", [...expectedProducts.keys()].map(key => key.slice(8)));
  completeKind("shop-category", catalogue.shopCategories.map(row => row.key));
  for (const [id, state] of expectedProducts) assert.equal(entities.get(id)?.status, state, "Product source state changed: " + id);
  for (const [row, id] of [...catalogue.shopProducts.map(row=>[row,"product:"+row.slug]), ...planned.map(row=>[row,"product:"+row.id])])
    assert(links.has(JSON.stringify({from:id,to:"shop-category:"+row.category,relation:"category"})), "Product lost its owning category");
  completeKind("report", catalogue.manualReports.map(row => row.slug));
  for (const row of catalogue.manualReports) assert(entities.get("report:"+row.slug).aliases.includes(
    load("lib/reports/checkout-catalogue.ts").getManualReportCheckout(row.slug).reportId), "Report checkout identity lost");
  completeKind("digital-package", load("lib/digital-packages/catalogue.ts").packageDefinitions.map(row => row.key));
  for (const row of load("lib/digital-packages/catalogue.ts").packageDefinitions)
    assert.equal(entities.get("digital-package:" + row.key).attributes.productLanguage, row.language, "Package language source drift");
  const expectedComponents = new Set();
  for (const row of load("lib/digital-packages/catalogue.ts").packageDefinitions) for (const key of new Set(row.kinds)) {
    const target = entities.has("report:"+key) ? "report:"+key : "digital-component:"+key;
    if (target.startsWith("digital-component:")) expectedComponents.add(key);
    assert(links.has(JSON.stringify({from:"digital-package:"+row.key,to:target,relation:"includes"})), "Package component relationship lost");
  }
  completeKind("digital-component", expectedComponents);
  completeKind("puja", load("lib/puja/service-catalogue.ts").allPujaTopics.map(row => row.id));
  completeKind("expert-service", load("lib/expert-services/contract.ts").expertKinds);
  completeKind("service", load("lib/deferred-services/contract.ts").SERVICES.map(row => row.kind));
  completeKind("integration", load("lib/business-integrations/contract.ts").businessScopes);
  completeKind("free-lesson", load("lib/learning/lessons.ts").FREE_LESSON_IDS);
  completeKind("course-module", load("lib/learning/paid-course-contract.ts").courseModules.map(row => row.id));
  const horoscope = load("lib/horoscope/constants.ts");
  completeKind("chinese-zodiac", horoscope.chineseOptions.map(row=>row.slug));
  const establishedPages = new Set(inventory.topics.filter(row=>row.id.startsWith("page:")).map(row=>row.targets.en));
  completeKind("horoscope-category", Object.entries(horoscope.horoscopePageConfig).filter(([,row])=>!establishedPages.has(row.path)).map(([key])=>key));
  for (const entity of registry.entities) {
    if (["puja", "expert-service", "integration"].includes(entity.kind)) assert.equal(entity.status, "held", "Operational hold promoted");
    if (entity.kind === "service") assert.equal(entity.status, "deferred", "Owner-deferred service promoted");
  }

  const consumers = registry.consumers ?? [];
  assert(consumers.every(row=>["public-search","calculator-catalogue","localization-terminology"].includes(row.consumer)), "Unregistered consumer adapter");
  assert.equal(new Set(consumers.map(row => JSON.stringify([row.consumer, row.source, row.key]))).size, consumers.length, "Duplicate consumer binding");
  assert(consumers.every(row => entities.has(row.entityId) && registry.sources[row.source]), "Unresolved consumer/source binding");
  const search = load("lib/search/public-catalogue.ts");
  completeKind("public-tool", search.publicSearchTools.filter(row=>row.entityId?.startsWith("public-tool:")).map(row=>row.href));
  const expectedSearch = search.publicSearchCatalogue(catalogue.shopProducts).map(row => {
    assert(entities.has(row.entityId), "Unbound public search entity: " + row.href);
    const entity = entities.get(row.entityId);
    assert(entity.route === row.href || Object.values(entity.targets ?? {}).includes(row.href)
      || entity.attributes?.directoryPath === row.href, "Search consumer route differs from source identity: " + row.href);
    return {consumer: "public-search", source: "lib/search/public-catalogue.ts", key: row.href, entityId: row.entityId, route: row.href};
  });
  assert.deepEqual(consumers.filter(row => row.consumer === "public-search").sort((a,b)=>a.key.localeCompare(b.key)),
    expectedSearch.sort((a,b)=>a.key.localeCompare(b.key)), "Public search consumer coverage changed");
  const calcPath = "components/free-calculators-content.tsx";
  const syntax = ts.createSourceFile(calcPath, readFileSync(calcPath,"utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let declared;
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(syntax) === "calculators") declared = node.initializer;
    ts.forEachChild(node, visit);
  }
  visit(syntax);
  assert(declared && ts.isArrayLiteralExpression(declared), "Calculator source adapter requires review");
  const expectedCalculators = declared.elements.map(node => {
    assert(ts.isCallExpression(node) && node.expression.getText(syntax) === "active"
      && ts.isStringLiteral(node.arguments[0]) && ts.isStringLiteral(node.arguments[2]), "Calculator declaration changed");
    const key = node.arguments[0].text, route = node.arguments[2].text;
    const owners = registry.entities.filter(entity => entity.owner === "calculators" && entity.route === route && entity.aliases.includes(key));
    assert.equal(owners.length, 1, "Calculator must retain one canonical owning entity");
    expectedEntities.add(owners[0].id);
    return {consumer:"calculator-catalogue",source:calcPath,key,entityId:owners[0].id,route};
  });
  assert.deepEqual(consumers.filter(row=>row.consumer==="calculator-catalogue").sort((a,b)=>a.key.localeCompare(b.key)),
    expectedCalculators.sort((a,b)=>a.key.localeCompare(b.key)), "Calculator consumer coverage changed");
  const terms = JSON.parse(readFileSync("lib/localization/vedic-terminology.json", "utf8")).entries;
  const shared = {rahu: "graha:rahu", ketu: "graha:ketu", manglik: "dosha:manglik"};
  completeKind("term", terms.filter(row=>!shared[row.id]).map(row=>row.id));
  const terminology = consumers.filter(row => row.consumer === "localization-terminology");
  assert.equal(terminology.length, terms.length, "Localization term binding omitted");
  for (const row of terms) assert.deepEqual(terminology.find(binding => binding.key === row.id),
    {consumer: "localization-terminology", source: "lib/localization/vedic-terminology.json", key: row.id, entityId: shared[row.id] ?? "term:" + row.id},
    "Localization canonical identity changed");
  assert.deepEqual(sorted(entities.keys()), sorted(expectedEntities), "Unregistered or missing owning-source entity");

  const bySemantic = kind => registry.entities.filter(row => row.semanticType === kind);
  const signs = load("lib/horoscope/constants.ts").zodiacOptions;
  const planets = load("lib/astrology/constants.ts").planets;
  const {CLASSICAL_VARGA_KEYS, classicalVargaCoordinates} = load("lib/astrology/varga/partition.ts");
  const expectedVargas = new Set(CLASSICAL_VARGA_KEYS.flatMap(chart => planets.map(planet => "varga:" + chart.toLowerCase() + ":" + slug(planet))));
  assert.deepEqual(sorted(bySemantic("varga-placement").map(row => row.id)), sorted(expectedVargas), "Chart/planet coverage differs from supported engine");
  const expectedVargaSigns = new Set();
  for (const chart of CLASSICAL_VARGA_KEYS) {
    // All other supported charts reach all signs; Hora and unequal D30 have
    // explicit narrower codomains, independent of the sampled builder.
    const reachable = chart === "D2" ? [3, 4] : chart === "D30" ? [0,1,2,5,6,7,8,9,10,11] : signs.map((_,index)=>index);
    for (const planet of planets) for (const index of reachable)
      expectedVargaSigns.add("varga:" + chart.toLowerCase() + ":" + slug(planet) + ":sign-" + signs[index].slug);
  }
  assert.deepEqual(sorted(bySemantic("varga-sign-placement").map(row=>row.id)), sorted(expectedVargaSigns), "Unsupported or omitted chart/planet/sign combination");
  for (const row of bySemantic("varga-sign-placement")) {
    const a = row.attributes;
    assert.equal(classicalVargaCoordinates(a.chart, a.witnessLongitude).signIndex, a.signIndex, "Unreachable Varga witness");
    assert.equal(a.sign, "rashi:" + signs[a.signIndex].slug, "Varga sign metadata changed");
    assert.equal(row.status, entities.get(parents.get(row.id)).status, "Varga inherited gate differs");
  }
  const lords = load("lib/astrology/premium-engine/dasha.ts").VIMSHOTTARI_SEQUENCE.map(row => "graha:" + slug(row.lord));
  for (const [depth, kind] of [[1,"mahadasha"],[2,"antardasha"],[3,"pratyantardasha"]]) {
    const rows = bySemantic(kind);
    assert.equal(rows.length, lords.length ** depth, "Dasha supported level coverage");
    const combinations = new Set();
    for (const row of rows) {
      const chain = row.attributes.lords;
      assert.equal(chain.length, depth, "Dasha depth mismatch");
      assert(chain.every(lord => lords.includes(lord)), "Unrecognized Dasha lord");
      assert.equal(row.id, "dasha:" + chain.map(lord => lord.slice(6)).join(":"), "Dasha ordered identity differs");
      assert.equal(parents.get(row.id), depth === 1 ? "dasha:vimshottari" : "dasha:" + chain.slice(0, -1).map(lord => lord.slice(6)).join(":"), "Dasha hierarchy differs");
      combinations.add(chain.join("/"));
      assert.deepEqual(row.targets, {}, "Dasha combination became a generated landing page");
    }
    assert.equal(combinations.size, rows.length, "Duplicate Dasha combination");
  }
  for (const [kind, field, group] of [["nakshatra-comparison", "nakshatras", bySemantic("nakshatra").map(row=>row.id)],
    ["moon-sign-comparison", "moonSigns", signs.map(row=>"rashi:"+row.slug)]]) {
    const rows = bySemantic(kind), pairs = new Set();
    assert.equal(rows.length, group.length * (group.length + 1) / 2, "Comparison family coverage");
    for (const row of rows) {
      assert(row.attributes[field].length === 2 && row.attributes[field].every(id=>group.includes(id)), "Unsupported comparison member");
      pairs.add(sorted(row.attributes[field]).join("/"));
      assert(row.attributes.scope.includes("both"), "Comparison lost complete-chart limitation");
      assert.deepEqual(row.targets, {}, "Comparison became a generated landing page");
    }
    assert.equal(pairs.size, rows.length, "Mirrored or repeated comparison counted twice");
  }
  const {horoscopeRequestSchema} = load("lib/validations/astrology.ts");
  for (const row of bySemantic("horoscope-category")) {
    assert(horoscopeRequestSchema.shape.period.safeParse(row.attributes.period).success, "Unsupported forecast period");
    assert(horoscopeRequestSchema.shape.category.safeParse(row.attributes.category).success, "Unsupported forecast category");
  }
  for (const row of bySemantic("annual-guide-month")) {
    const [year, sign, month] = row.key.split(":");
    assert.equal(row.attributes.sampleDate, `${year}-${month}-01`, "Annual combination has a different time scope");
    assert.equal(row.attributes.sign, "rashi:" + sign, "Annual sign identity changed");
    assert.equal(row.attributes.guidePath, "/yearly-horoscope-" + year, "Annual route year changed");
  }
  assert(!entities.has("tithi:amavasya:shukla-paksha") && !entities.has("tithi:purnima:krishna-paksha"), "Invalid terminal tithi/paksha combination");
  const counts = {};
  for (const row of registry.entities) (counts[row.kind] ??= {total:0,states:{}}).total++, counts[row.kind].states[row.status]=(counts[row.kind].states[row.status]??0)+1;
  return {currentTopics: inventory.topics.length, entities: registry.entities.length, edges: registry.edges.length,
    currentSourceFiles: Object.keys(inventory.sourceDigests).length, retainedHistoricalIds: frozen.topics.length,
    consumerBindings: consumers.length, publicSearchConsumers: expectedSearch.length, calculatorConsumers: expectedCalculators.length, localizationTerms: terms.length,
    semanticCombinationChecks: {chartPlanet: expectedVargas.size, chartPlanetSign: expectedVargaSigns.size,
      dasha: lords.length + lords.length**2 + lords.length**3, nakshatraPairs: bySemantic("nakshatra-comparison").length,
      moonSignPairs: bySemantic("moon-sign-comparison").length, forecastScopes: bySemantic("horoscope-category").length,
      annualScopes: bySemantic("annual-guide-month").length}, inventoryByKind: counts,
    sourceClaimsIndependentlyCertified: false, nativeApproval: false, publicationAuthorized: false};
}
