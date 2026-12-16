import assert from "node:assert/strict";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {sourceLoader} from "./qa-browser-module-loader.mjs";

const load = sourceLoader({"server-only": {}, "@/lib/seo": {seo: () => ({})}});
const {calculatePremiumPanchang} = load("lib/astrology/premium-engine/panchang.ts");
const {calculatePanchang} = load("lib/astrology/own-engine/panchang.ts");
const {normalizeBirthTime} = load("lib/astrology/own-engine/time.ts");
const {panchangSelection} = load("lib/astrology/panchang-presets.ts");
const {timezoneOffsetForDate} = load("lib/astrology/timezone-offset.ts");

const jaipur = {latitude: 26.9124, longitude: 75.7873, timezone: "Asia/Kolkata"};
const sunday = calculatePremiumPanchang({...jaipur, date: "2026-12-20"});
// Numeric reference: https://tadhpatra.com/en/panchang/jaipur/2026-12-20/
// Allow the established three-minute Swiss rise/set tolerance for dated local edges.
const referenceEdges = ["07:10", "08:29", "09:47", "11:05", "12:24", "13:42", "15:01", "16:19",
  "17:37", "19:19", "21:01", "22:42", "00:24", "02:06", "03:47", "05:29", "07:11"];
const windows = [...sunday.choghadiya.day, ...sunday.choghadiya.night];
const localEdges = [...windows.map(w => w.startsLocal), windows.at(-1).endsLocal];
const minutes = clock => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
assert.equal(localEdges.length, referenceEdges.length);
let maxEdgeErrorMinutes = 0;
for (const [i, expected] of referenceEdges.entries()) {
  const [date, clock] = localEdges[i].split(" ");
  assert.equal(date, i < 12 ? "2026-12-20" : "2026-12-21");
  const error = Math.abs(minutes(clock) - minutes(expected));
  assert.ok(error <= 3, `${clock} compared to ${expected}`);
  maxEdgeErrorMinutes = Math.max(maxEdgeErrorMinutes, error);
}
const labels = ["Udveg", "Chal", "Labh", "Amrit", "Kaal", "Shubh", "Rog", "Udveg",
  "Shubh", "Amrit", "Chal", "Rog", "Kaal", "Labh", "Udveg", "Shubh"];
assert.deepEqual(windows.map(w => w.name), labels);
for (const [i, w] of windows.entries()) {
  if (i) assert.equal(w.startsAt, windows[i - 1].endsAt);
  const at = new Date((Date.parse(w.startsAt) + Date.parse(w.endsAt)) / 2);
  const natal = calculatePanchang({...jaipur, date: at, zone: jaipur.timezone, timezoneOffset: 5.5, sunLongitude: 0, moonLongitude: 61});
  assert.equal(natal.choghadiya, w.name, w.startsLocal);
  assert.equal(natal.tithi, "Shashthi");
  if (w.startsLocal.startsWith(sunday.date) && at < new Date("2026-12-20T18:30Z")) {
    assert.equal(natal.rahuKaal, sunday.rahuKaal);
    assert.equal(natal.muhurat, sunday.abhijitMuhurat);
    assert.equal(natal.sunrise.slice(0, 5), sunday.sunrise);
  }
}
const nextDay = calculatePremiumPanchang({...jaipur, date: "2026-12-21"});
assert.equal(windows.at(-1).endsAt, nextDay.choghadiya.day[0].startsAt);
for (const [i, w] of windows.entries()) {
  const input = {...jaipur, zone: jaipur.timezone, timezoneOffset: 5.5, sunLongitude: 0, moonLongitude: 61};
  assert.equal(calculatePanchang({...input, date: new Date(w.startsAt)}).choghadiya, w.name);
  if (i) assert.equal(calculatePanchang({...input, date: new Date(Date.parse(w.startsAt) - 1)}).choghadiya, windows[i - 1].name);
}
// Published Moshier/Drik comparisons for the January almanac and March new moon:
// https://www.mypanchang.com/phppanchang.php?cityhead=&cityname=NewDelhi-India&mn=00&monthtype=1&yr=2025
// https://www.mypanchang.com/phppanchang.php?cityhead=&cityname=NewDelhi-India&mn=02&monthtype=1&yr=2025
const delhi = {latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata"};
const referenceTransitions = [
  ["2025-01-01", [["tithi", "Dwitiya", "2025-01-02T02:24:23"], ["nakshatra", "Uttara Ashadha", "2025-01-01T23:46:02"],
    ["yoga", "Vyaghata", "2025-01-01T17:06:12"], ["karana", "Balava", "2025-01-01T14:55:52"]]],
  ["2025-03-29", [["tithi", "Amavasya", "2025-03-29T16:27:37"], ["nakshatra", "Uttara Bhadrapada", "2025-03-29T19:26:25"],
    ["yoga", "Brahma", "2025-03-29T22:03:07"], ["karana", "Naga", "2025-03-29T16:27:37"]]]
];
let transitionChecks = 0, maxTransitionErrorSeconds = 0;
for (const [date, references] of referenceTransitions) {
  const result = calculatePremiumPanchang({...delhi, date, includeLunarTransitions: true});
  assert.equal(result.nextTransitions.length, 4);
  for (const [limb, from, end] of references) {
    const event = result.nextTransitions.find(transition => transition.limb === limb);
    assert.equal(event.from, from);
    assert.equal(result[limb], from);
    assert.notEqual(event.from, event.to);
    const seconds = Math.abs(Date.parse(event.endsAtUtc) - Date.parse(end + "+05:30")) / 1000;
    assert.ok(seconds <= 120, limb + ": expected within two minutes of the independent almanac");
    maxTransitionErrorSeconds = Math.max(maxTransitionErrorSeconds, seconds);
    transitionChecks++;
  }
}
assert.equal(sunday.nextTransitions, undefined);
// The 12 March 2016 New York night crossed the spring-forward gap. Wall
// clock duration differs from elapsed duration, but all eight divisions are equal.
const ny = {latitude: 40.7128, longitude: -74.006, timezone: "America/New_York"};
const gap = calculatePremiumPanchang({...ny, date: "2016-03-12"}).choghadiya.night;
const gapMs = Date.parse(gap.at(-1).endsAt) - Date.parse(gap[0].startsAt);
for (const w of gap) assert.ok(Math.abs(Date.parse(w.endsAt) - Date.parse(w.startsAt) - gapMs / 8) <= 1);
const wallMinutes = 1440 + minutes(gap.at(-1).endsLocal.slice(11)) - minutes(gap[0].startsLocal.slice(11));
assert.ok(Math.abs(wallMinutes - gapMs / 60000 - 60) < 1);
const beforeClockChange = calculatePanchang({...ny, date: new Date("2016-03-13T05:10Z"), zone: ny.timezone, timezoneOffset: -5, sunLongitude: 0, moonLongitude: 61});
const afterClockChange = calculatePremiumPanchang({...ny, date: "2016-03-13"});
assert.equal(beforeClockChange.sunrise.slice(0, 5), afterClockChange.sunrise);
assert.equal(beforeClockChange.choghadiya, gap.find(w => w.startsAt <= "2016-03-13T05:10:00.000Z" && w.endsAt > "2016-03-13T05:10:00.000Z").name);
for (const date of ["2025-06-21", "2025-12-21"]) {
  const polar = calculatePremiumPanchang({date, latitude: 78, longitude: 15, timezone: "Arctic/Longyearbyen"});
  assert.deepEqual(polar.choghadiya, {day: [], night: []});
  assert.equal(polar.abhijitMuhurat, null);
}
for (const invalid of [null, false, " ", []]) assert.throws(() => calculatePremiumPanchang({...jaipur, date: "2026-12-20", latitude: invalid}));
for (const time of ["0 pm", "13:00 pm", "23 am"]) assert.throws(() => normalizeBirthTime(time));
for (const [time, expected] of [["12 am", "00:00"], ["12 pm", "12:00"], ["23:59", "23:59"]]) assert.equal(normalizeBirthTime(time), expected);
for (const city of ["constructor", "toString", "__proto__", ["newyork"]]) assert.equal(panchangSelection({city}).selectedCity, "delhi");
assert.match(timezoneOffsetForDate("1850-01-01", "Asia/Kolkata"), /^\+05:\d\d:\d\d$/);

globalThis.React = React; // The project's test source loader targets React's classic JSX runtime.
const Muhurat = load("app/shubh-muhurat/page.tsx").default;
const html = renderToStaticMarkup(await Muhurat({searchParams: Promise.resolve({date:"2016-03-12",city:"newyork"})}));
assert.ok(html.includes("New York, USA") && html.includes("Night Choghadiya") && html.includes("2016-03-13"));
assert.equal((html.match(/<time /g) ?? []).length, 32);
assert.match(html, /href="\/panchang\?date=2016-03-12&amp;city=newyork"/);
const Panchang = load("app/panchang/page.tsx").default;
const panchangHtml = renderToStaticMarkup(await Panchang({searchParams: Promise.resolve({date: "2025-01-01", city: "delhi"})}));
assert.ok(panchangHtml.includes("When the lunar factors change") && panchangHtml.includes("2025-01-02 02:24"));
assert.equal((panchangHtml.match(/<time /g) ?? []).length, 4);
const referenceIds = [...panchangHtml.matchAll(/<tr[^>]+id="(panchang-(?:tithi|yoga|karana)-[^"]+)"/g)].map(match => match[1]);
assert.equal(referenceIds.length, 54);
assert.equal(new Set(referenceIds).size, 54);
for (const row of ["tithi-dwitiya", "yoga-vyaghata", "karana-balava"]) {
  assert.ok(referenceIds.includes("panchang-" + row));
  assert.ok(panchangHtml.includes('href="#panchang-' + row + '"'));
}

console.log("MUHURAT_RUNTIME_PASS", JSON.stringify({publishedLocalEdges: referenceEdges.length, maxEdgeErrorMinutes, natalIntervals: windows.length, transitionChecks, maxTransitionErrorSeconds,
  polarCases: 2, dstNight: true, renderedEndpointTimes: 32}));
