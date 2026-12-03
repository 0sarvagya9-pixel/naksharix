import assert from "node:assert/strict";
import fs from "node:fs";
import {sourceLoader} from "./qa-browser-module-loader.mjs";

// Exercise the optional installed native binding. Missing native code must fail
// this explicit test, without changing the provider used by the application.
const syntheticEnv = {ASTROLOGY_PROVIDER: "swiss", NODE_ENV: "test"};
const load = sourceLoader({"server-only": {}, "@/lib/env": {env: syntheticEnv}});
const {createSwissBirthChart} = load("lib/astrology/swiss-provider.ts");
const {parseTimezoneOffsetToHours, localBirthTimeToJulianDayUtc} = load("lib/astrology/swiss-kundli.ts");
const {calculateOwnEngineBirthChart} = load("lib/astrology/own-engine/index.ts");
const cases = JSON.parse(fs.readFileSync("fixtures/astrology/independent-runtime-swiss-reference.json", "utf8")).fixtures;
let angularChecks = 0, riseSetChecks = 0, maxDegrees = 0;
for (const f of cases) {
  const birth = {...f.input, name: "Synthetic", birthPlace: f.id, dateOfBirth: f.input.date, timeOfBirth: f.input.time, language: "en"};
  const swiss = createSwissBirthChart(birth);
  const internal = calculateOwnEngineBirthChart(birth);
  assert.equal(swiss.calculationMeta.utcDate, internal.calculationMeta.utcDate);
  assert.ok(swiss.calculationMeta.ayanamsaDegree > 20 && swiss.calculationMeta.ayanamsaDegree < 27);
  assert.equal(swiss.panchang.nakshatra, swiss.avakhada.nakshatra);
  assert.ok(swiss.avakhada.gana && swiss.avakhada.gana !== "Not available");
  assert.deepEqual([swiss.avakhada.gana, swiss.avakhada.nadi, swiss.avakhada.yoni], [internal.avakhada.gana, internal.avakhada.nadi, internal.avakhada.yoni]);
  const referenceAngles = Object.entries(f.longitudeDegrees).filter(([planet]) => !["Ketu", "Rahu"].includes(planet));
  for (const [planet, expected] of referenceAngles) {
    const actual = planet === "ascendant" ? swiss.calculationMeta.ascendantLongitude : swiss.planetPositions.find(row => row.planet === planet).absoluteLongitude;
    const error = Math.abs(((actual - expected + 540) % 360) - 180);
    assert.ok(error <= 0.02, f.id + "/" + planet + ": " + error);
    maxDegrees = Math.max(error, maxDegrees);
    angularChecks++;
  }
  // Native adapter uses true nodes; these fixtures deliberately use mean nodes.
  const nodes = ["Rahu", "Ketu"].map(name => swiss.planetPositions.find(row => row.planet === name));
  assert.ok(Math.abs(Math.abs(nodes[0].absoluteLongitude - nodes[1].absoluteLongitude) - 180) < 1e-9);
  if (f.panchangRiseSet) for (const key of ["sunrise", "sunset"]) {
    const minute = t => Number(t.slice(0,2)) * 60 + Number(t.slice(3,5));
    assert.ok(Math.abs(minute(swiss.panchang[key]) - minute(f.panchangRiseSet[key])) <= 3);
    riseSetChecks++;
  }
}
const fixture = {name: "Synthetic", birthPlace: "New York", latitude: 40.7128, longitude: -74.006,
  dateOfBirth: "2026-03-08", timeOfBirth: "02:30", timezone: "America/New_York"};
assert.throws(() => createSwissBirthChart(fixture), /ambiguous or nonexistent/);
assert.throws(() => createSwissBirthChart({...fixture, dateOfBirth:"2026-11-01", timeOfBirth:"01:30"}), /ambiguous or nonexistent/);
assert.throws(() => createSwissBirthChart({...fixture, timezone:"Invalid/Zone"}));
for (const value of ["+14:01", "-14:59", 14.01]) assert.throws(() => parseTimezoneOffsetToHours(value));
for (const [date, time] of [["2025-02-29", "12:00"], ["2024-02-29", "25:01"]]) {
  assert.throws(() => localBirthTimeToJulianDayUtc({swe_julday: () => 0, SE_GREG_CAL:1}, date, time, 0));
}
const hindi = createSwissBirthChart({...fixture, dateOfBirth:"2025-01-01", timeOfBirth:"12:00", timezone:"Asia/Kolkata", language:"hi"});
for (const key of ["gana", "yoni", "nadi"]) assert.match(hindi.avakhada[key], /\p{Script=Devanagari}/u);
const {getAstrologyProvider} = load("lib/astrology/provider.ts");
const first = {...fixture, dateOfBirth: "1990-04-23", timeOfBirth: "11:20", timezone: "America/New_York"};
const second = {...first, dateOfBirth: "1992-03-12", timeOfBirth: "05:10"};
for (const source of ["swiss", "own_engine"]) {
  syntheticEnv.ASTROLOGY_PROVIDER = source;
  const provider = getAstrologyProvider(), chart = await provider.getBirthChart(first);
  assert.equal(chart.calculationMeta.provider, source);
  assert.ok((await provider.getVimshottariDasha(first)).length >= 9);
  assert.ok(chart.doshaAnalysis.manglik.available);
  const result = await provider.getKundliMatching(first, second);
  assert.equal(result.gunaMilan.ashtakoot.length, 8);
  assert.ok(result.gunaMilan.ashtakoot.every(row => row.available));
  assert.equal(result.gunaMilan.maxScore, 36);
}
// The native dependency is loaded outside the Webpack bundle. The source tests
// alone cannot detect a bundler replacing Node's module loader.
if (process.argv.includes("--built-route")) {
  const {default: {routeModule}} = await import("../.next/server/app/api/kundli/swiss/route.js");
  const fixture = cases.find(row => row.id === "delhi-noon");
  const request = body => new Request("http://localhost/api/kundli/swiss", {method: "POST", body: JSON.stringify(body)});
  const input = {...fixture.input, timezoneOffset: "+05:30"};
  const response = await routeModule.userland.POST(request(input));
  assert.equal(response.status, 200);
  const {kundli} = await response.json();
  assert.equal(kundli.planets.length, 9);
  assert.ok(Math.abs(kundli.ascendant.longitude - fixture.longitudeDegrees.ascendant) < 0.02);
  const invalid = await routeModule.userland.POST(request({...input, latitude: 91}));
  assert.equal(invalid.status, 400);
  console.log("SWISS_BUNDLED_ROUTE_PASS", fixture.id);
}
console.log("SWISS_NATAL_RUNTIME_PASS", JSON.stringify({charts: cases.length, angularChecks, riseSetChecks, maxDegrees,
  nodeConvention: "true nodes checked for opposition only", invalidInputs: 8}));
