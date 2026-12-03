import assert from "node:assert/strict";
import {sourceLoader} from "./qa-browser-module-loader.mjs";
const load=sourceLoader();
const {checkoutPhone,contactCountries}=load("lib/regional/contact.ts");
const {formatInrPaise}=load("lib/regional/money.ts");
const {birthOffset}=load("lib/regional/birth-offset.ts");
const {timezoneOffsetForDate}=load("lib/astrology/timezone-offset.ts");
const {searchPlaceDirectory}=load("lib/location/place-directory.ts");
const {REQUEST_TERMS,prepareServiceRequest}=load("lib/deferred-services/contract.ts");
const cases=[
  ["9123456789","IN","+919123456789"],["+91 91234 56789","US","+919123456789"],
  ["123456789","IN",null],["09123456789","IN",null],["+9191234567891","IN",null],
  ["------()","IN",null],["2125550123","US","+12125550123"],["020 7946 0018","GB","+442079460018"],
  ["020 7946 0018","XX",null],["+44 20 7946 0018","XX","+442079460018"],
  ["+999999999999","US",null],["+44 20 7946 0018 ext 2","GB",null]
];
for(const [input,country,expected] of cases)assert.equal(checkoutPhone(input,country),expected);
assert.equal(new Set(contactCountries.map(x=>x.country)).size,contactCountries.length);
assert(contactCountries.length>230);
for(const locale of ["hi","en","hinglish","de-DE","ar-EG"])assert(formatInrPaise(123456,locale).length);
assert.equal(formatInrPaise(123456,"de-DE"),new Intl.NumberFormat("de-DE",{style:"currency",currency:"INR"}).format(1234.56));
assert.throws(()=>formatInrPaise(10.2,"en"));
assert.throws(()=>timezoneOffsetForDate("2026-02-30","Asia/Kolkata"));
assert.equal(timezoneOffsetForDate("2024-02-29","Asia/Kathmandu"),"+05:45");
assert.equal(timezoneOffsetForDate("2026-03-07","America/New_York"),"-05:00");
assert.equal(timezoneOffsetForDate("2026-03-08","America/New_York"),"-04:00");
const seasonal={source:"built-in",timezone:"Europe/London",timezoneOffset:0};
assert.equal(birthOffset(seasonal,"1990-07-15","12:00"),"1");
assert.equal(birthOffset(seasonal,"1990-01-15","12:00"),"0");
assert.equal(birthOffset(seasonal,"2026-03-29","01:30"),"");
assert.equal(birthOffset({source:"manual",timezoneOffset:5.75},"2026-03-29","01:30"),"5.75");
for(const [q,zone] of [["Tokyo","Asia/Tokyo"],["New York","America/New_York"],["Delhi","Asia/Kolkata"]]){
  assert(searchPlaceDirectory(q).some(x=>x.timezone===zone&&Number.isFinite(x.latitude)&&Number.isFinite(x.longitude)));
}
assert.deepEqual(searchPlaceDirectory("nonexistentzzzzzzzz"),[]);
const input={kind:"prasad",units:1,preferredDate:"",consent:REQUEST_TERMS};
assert(prepareServiceRequest({...input,target:"IN"},"2026-12-03"));
assert.equal(prepareServiceRequest({...input,target:"ZZ"},"2026-12-03"),null);
console.log(JSON.stringify({status:"PASS",phoneCases:cases.length,numberingRegions:contactCountries.length,amountLocales:5,calendarBoundaryCases:8,placeCases:4,deferredDeliveryDestinations:2}));
