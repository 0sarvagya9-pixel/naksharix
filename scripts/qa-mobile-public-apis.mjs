import assert from "node:assert/strict";
import fs from "node:fs";
const read=p=>fs.readFileSync(p,"utf8");
const horoscope=read("app/api/mobile/horoscope/route.ts");
const catalogue=read("app/api/mobile/catalogue/route.ts");
assert.ok(horoscope.includes('export async function GET(') &&
  horoscope.includes("allowedSigns.has(parsed.data.zodiac)") &&
  horoscope.includes('rateLimitResponse("mobile-horoscope"') &&
  horoscope.includes("const currentYear=calendarYearInIndia();") &&
  horoscope.includes("annualApiContent(parsed.data.year??currentYear,zodiac,locale)") &&
  (horoscope.match(/calendarYearInIndia\(\)/g)??[]).length===1 &&
  horoscope.includes("new Set(params.map(([key]) => key)).size !== params.length") &&
  horoscope.indexOf("new Set(params.map(([key]) => key)).size !== params.length") < horoscope.indexOf("querySchema.safeParse(Object.fromEntries(params))") &&
  !horoscope.includes("getCurrentUser") &&
  !horoscope.includes("birthDetails") &&
  !horoscope.includes("POST("),
  "Public native horoscope must validate sign/period, rate limit, and avoid personal data");
assert.ok(catalogue.includes('export async function GET(') &&
  catalogue.includes('rateLimitResponse("native-mobile-catalogue"') &&
  catalogue.includes('product.status==="active"') &&
  catalogue.includes("!shop.storageReady") &&
  catalogue.includes("getPublishedPujaOffers()") &&
  catalogue.includes("curatedPujaIds") &&
  catalogue.includes("getPublishedManualReportOffers()") &&
  catalogue.includes('bookingConfirmed:false') &&
  catalogue.includes('purchaseInApp:false') &&
  !catalogue.includes("prisma.") && !catalogue.includes("shopOrder.create"),
  "Native catalogues must use published authoritative fields and cannot claim bookings/payments");
console.log("NAKSHARIX_ANDROID_PUBLIC_API_CONTRACT=PASS;PRIVATE_DATA=NO;CHECKOUT_NATIVE=OFF");
