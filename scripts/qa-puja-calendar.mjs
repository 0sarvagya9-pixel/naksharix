import assert from "node:assert/strict";
import {
  pujaObservances, nextTwoYearsPujaCalendar,
  todayInIndia, calendarYearsAfter, PUJA_SOURCES, PUJA_SUPPLEMENT_SOURCES
} from "../lib/puja/observances.ts";
const instant = (date) => new Date(date + "T05:45:00+05:30");
assert.equal(todayInIndia(instant("2026-10-27")), "2026-10-27");
assert.equal(calendarYearsAfter("2028-02-29",1), "2029-02-28");
assert.throws(() => calendarYearsAfter("2028-02-30", 1));
assert.throws(() => calendarYearsAfter("2028-02-29", 0));
assert.ok(pujaObservances.length >= 50);
assert.equal(new Set(pujaObservances.map((event) => event.id)).size, pujaObservances.length);
assert.ok(pujaObservances.every((event) => event.bookingStatus === "information_only" && (event.sourceUrl === PUJA_SOURCES[Number(event.date.slice(0,4))] || (event.date.startsWith("2026-12-") && event.sourceUrl === PUJA_SUPPLEMENT_SOURCES.december2026) || (event.date.startsWith("2027-") && event.sourceUrl === PUJA_SUPPLEMENT_SOURCES.hindu2027))));
for (let i=1;i<pujaObservances.length;i++) assert.ok(pujaObservances[i].date >= pujaObservances[i-1].date);
const calendar = nextTwoYearsPujaCalendar(instant("2026-10-27"));
assert.equal(calendar.from, "2026-10-27");
assert.equal(calendar.untilExclusive, "2028-10-27");
assert.equal(calendar.bookingAvailable, false);
assert.equal(calendar.exhaustiveRegionalCoverage, false);
assert.ok(calendar.events.some((event) => event.date === "2027-10-29" && event.name.includes("Diwali")));
assert.ok(calendar.events.some((event) => event.date === "2028-10-17" && event.name.includes("Diwali")));
assert.ok(calendar.events.every((event) => event.date >= calendar.from && event.date < calendar.untilExclusive));
assert.ok(nextTwoYearsPujaCalendar(instant("2028-12-31")).futureYearsRequireReview);
console.log("PUJA_CALENDAR_QA=PASS;EVENTS=" + pujaObservances.length + ";BOOKING_ACTIVATION=NO");

const {festivalHindi,kumbhGuideDates,indiaEclipseDates}=await import("../lib/seo-seasonal.ts");
const {kumbhEvents}=await import("../lib/puja/service-catalogue.ts");
assert.ok(pujaObservances.every(e=>festivalHindi[e.name]),"Hindi label missing");
assert.deepEqual(kumbhGuideDates.slice(1,-1).map(e=>e.date),kumbhEvents.map(e=>e.date),"Kumbh registry parity");
assert.deepEqual(indiaEclipseDates.map(e=>e.date),["2027-02-21","2027-08-02"]);
assert.ok(pujaObservances.some(e=>e.date==="2026-12-20"&&e.name.includes("Mokshada Ekadashi")));
assert.ok(pujaObservances.some(e=>e.date==="2027-02-06"&&e.name==="Mauni Amavasya"));
console.log("SEASONAL_DATE_QA=PASS;HINDI_LABELS;KUMBH_REGISTRY_PARITY;INDIA_ECLIPSES");

const { sourceLoader } = await import("./qa-browser-module-loader.mjs");
const { default: React } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
globalThis.React = React;
const load = sourceLoader({});
const { FestivalCalendarDates } = load("components/seo/festival-calendar-dates.tsx");
for (const locale of ["en", "hi"]) {
  const render = events => renderToStaticMarkup(React.createElement(FestivalCalendarDates, { events, locale }));
  const full = render(calendar.events);
  const renderedIds = [...full.matchAll(/<h3 id="observance-([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(renderedIds, calendar.events.map(event => event.id));
  assert.deepEqual([...full.matchAll(/<time dateTime="([^"]+)"/g)].map(match => match[1]), calendar.events.map(event => event.date));
  assert.ok(full.includes("<details"));
  assert.ok(!render(calendar.events.slice(0, 24)).includes("<details"));
  assert.ok(!render([]).includes("<article"));
}
console.log("FULL_FESTIVAL_CALENDAR_PASS", calendar.events.length, "dated entries in both languages");
