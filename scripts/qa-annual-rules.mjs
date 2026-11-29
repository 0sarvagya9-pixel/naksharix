import assert from "node:assert/strict";
import {annualSigns,annualSampleDates,annualRelativeHouse,annualInterpretation,calendarYearInIndia,annualMonthLabel} from "../lib/horoscope/annual-rules.ts";
assert.equal(calendarYearInIndia(new Date("2026-12-31T18:30:00Z")),2027);
assert.equal(calendarYearInIndia(new Date("2026-12-31T18:29:59Z")),2026);
assert.equal(annualRelativeHouse("Pisces","Aries"),2);
assert.equal(annualRelativeHouse("Taurus","Aries"),12);
assert.throws(()=>annualRelativeHouse("fake","Aries"));
assert.throws(()=>annualSampleDates(2101));
const rows=annualSampleDates(2027).map((date,i)=>({date,jupiter:annualSigns[i],saturn:annualSigns[(i+1)%12]}));
const g=annualInterpretation(2027,"Aries",rows,"hi");
assert.equal(g.rows.length,12);assert.equal(g.rows[0].growthHouse,1);assert.equal(g.rows[11].growthHouse,12);
assert.equal(g.personalPrediction,false);assert.ok(g.rows.every(r=>r.growthTheme&&r.structureTheme));assert.throws(()=>annualInterpretation(2027,"Aries",rows.slice(1)));
// A client ICU spelling must not change the HTML text sent by the server.
const originalFormatter = Intl.DateTimeFormat;
try {
  Intl.DateTimeFormat = function () { throw new Error("Client locale data differs"); };
  assert.equal(annualMonthLabel("2027-10-01", "hi"), "अक्टूबर 2027");
  assert.equal(annualMonthLabel("2027-10-01", "en"), "October 2027");
  assert.equal(annualMonthLabel("2027-10-01", "hinglish"), "October 2027");
  for (const locale of ["en", "hi", "hinglish"]) {
    const labels = annualSampleDates(2027).map(date => annualMonthLabel(date, locale));
    assert.equal(new Set(labels).size, 12);
    assert.ok(labels.every(label => label.endsWith(" 2027")));
  }
  for (const invalid of ["2027-00-01", "2027-13-01", "2027-10-32", "2027-10-02", "1899-10-01", "2101-01-01", "not-a-date"]) {
    assert.throws(() => annualMonthLabel(invalid, "hi"), /INVALID_ANNUAL_DATE/);
  }
} finally { Intl.DateTimeFormat = originalFormatter; }
console.log("ANNUAL_RULES_PASS: calendar interpretation and deterministic month labels");
