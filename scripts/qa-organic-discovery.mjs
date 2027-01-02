import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { guides, readingGuide } from "../lib/reports/reading-guides.ts";
import { editorialRevision } from "../lib/seo-revisions.ts";
import { signPosition } from "../lib/rashi-exercise.ts";
import { publicAnalyticsRoute, analyticsEventNames, firstPartyEventNames, acceptsFirstPartyEvent } from "../lib/analytics/public-routes.ts";
import { campaignCode, classifySource, publicEventParams, commerceParams, creativeCodes } from "../lib/analytics/google-contract.ts";

const read = file => readFileSync(file, "utf8");
const catalogue = read("lib/reports/checkout-catalogue.ts").split("export type ManualReportCheckout")[0];
const products = [...catalogue.matchAll(/^  "([a-z0-9-]+)": "/gm)].map(match => match[1]);
assert.equal(products.length, 15);
assert.deepEqual(Object.keys(guides).sort(), products.sort());
const discovery = read("scripts/seo/submit-indexnow.mjs");
const siteMap = read("app/sitemap.ts");
const inbound = new Set();
const unique = [new Set(), new Set(), new Set()];
for (const id of products) {
  const guide = readingGuide(id);
  assert.equal(guide.example.length, 3);
  assert.equal(guide.question.length, 3);
  assert.ok(discovery.includes('"/reports/' + id + '"'));
  assert.match(editorialRevision("/reports/" + id), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(publicAnalyticsRoute("/reports/" + id), "/reports/:public-page");
  const [path, labels] = guide.free;
  assert.ok(siteMap.includes('"' + path + '"') || path === "/learn/kundli-explained" ||
    (path.startsWith("/blog/") && read("lib/blog-content.ts").includes('"slug": "' + path.slice(6) + '"')),path);
  assert.ok(publicAnalyticsRoute(path));
  for (let i = 0; i < 3; i++) {
    assert.ok(guide.example[i].length > 35 && guide.question[i].trim() && labels[i].trim(), id);
    unique[i].add(guide.example[i]);
  }
  assert.ok(guide.related.length > 0);
  for (const related of guide.related) {
    assert.ok(related !== id && readingGuide(related), id + " → " + related);
    inbound.add(related);
  }
}
assert.deepEqual(inbound, new Set(products));
assert.ok(unique.every(set => set.size === products.length));
assert.equal(readingGuide("__proto__"), undefined);
assert.equal(editorialRevision("/contact"), undefined);
assert.doesNotMatch(siteMap, /lastModified:\s*new Date\(\)/);
assert.ok(siteMap.includes("editorialRevision(route)"));
assert.ok(read("app/blog/[slug]/page.tsx").includes("dateModified: revision"));
for (let arcmin = 0; arcmin < 21600; arcmin++) {
  const result = signPosition(String(Math.floor(arcmin / 60)), String(arcmin % 60));
  assert.ok(result && result.index < 12 && result.degrees < 30 && result.minutes < 60);
  assert.equal(result.index * 1800 + result.degrees * 60 + result.minutes, arcmin);
}
assert.deepEqual(signPosition("360","00"), signPosition("0","0"));
for (const pair of [["360","1"],["361","0"],["59","60"],["12.4","0"],["","0"],["0","-1"],["0",""]])
  assert.equal(signPosition(...pair), null);

for (const path of ["/shop/cart","/shop/checkout","/shop/orders","/shop/orders/receipt","/reports/private/result",
  "/reports/1234567","/reports/premium-kundli/sample","/reports/yearly-horoscope-report?name=a","/profile","/blog/guide#question",
  "/ai-astrologer/chat","/ask-astrologer","/blog/%2Fprivate","/reports/a-123456789","/blog/category/post/private"])
  assert.equal(publicAnalyticsRoute(path),null,path);
assert.equal(publicAnalyticsRoute("/blog/category/kundli"),"/blog/:public-page");
for (const name of ["calculator_started","calculator_completed","report_sample_clicked","guide_download_clicked","written_enquiry_clicked"])
  assert.ok(analyticsEventNames.includes(name));
const params = new URLSearchParams("utm_campaign=nx_organic&utm_source=instagram&utm_content=lagna_story&name=excluded");
assert.equal(campaignCode(params,"instagram"),"ig01");
assert.equal(campaignCode(params,"google"),undefined);
for(const invalid of ["toString","__proto__","unverified","phone"]) {
  params.set("utm_content",invalid);
  assert.equal(campaignCode(params,"instagram"), undefined);
}
assert.equal(new Set(creativeCodes).size,17);
assert.equal(classifySource("", "https://www.google.co.in/search?q=excluded").source,"google");
assert.equal(classifySource("", "https://google.com.invalid/").source,"referral");
const session = {source:"instagram", medium:"social", creative:"ig01", session_id:1};
assert.ok(firstPartyEventNames.includes("shop_cart_added"));
assert.ok(!analyticsEventNames.includes("shop_cart_added"));
for (const path of ["/shop","/shop/nx-tulsi-mala"]) assert.equal(acceptsFirstPartyEvent("shop_cart_added",publicAnalyticsRoute(path)),true);
for (const path of ["/","/cart","/shop/orders","/checkout","/faq","/reports/premium-kundli","/shop?name=example"]) {
  assert.equal(acceptsFirstPartyEvent("shop_cart_added",publicAnalyticsRoute(path)),false);
}
const event = publicEventParams(session,publicAnalyticsRoute("/reports/couple-kundli"));
assert.equal(event.page_location,"https://www.naksharix.com/reports/public-page");
assert.equal(event.content,"ig01");
assert.equal(commerceParams(session, 1).content,"ig01");
assert.equal(commerceParams({...session,creative:"excluded"},1).content,undefined);
const client = read("lib/analytics/google-client.ts");
assert.ok(client.includes('localStorage.getItem(googleConsentKey) !== "granted"') && client.includes("globalPrivacyControl") && client.includes("doNotTrack"));
assert.ok(read("lib/analytics/events.ts").includes("localStorage.getItem(analyticsConsentKey)!=='granted'"));
for (const file of ["lib/shop/organic-discovery.ts","components/schema-markup.tsx"])
  assert.doesNotMatch(read(file), /aggregateRating|reviewRating/);
for (const file of ["app/layout.tsx","components/analytics-preferences.tsx","components/kundli-form.tsx","components/matchmaking-form.tsx","components/report-reading-guide.tsx","components/seo/rashi-exercise.tsx"]) {
  const source=read(file);
  assert.ok(!(/popstate/i.test(source) && /history\.(?:pushState|forward|go)\(/.test(source)),file);
}
const reportPage = read("app/reports/[slug]/page.tsx");
assert.equal(reportPage.split("{surface.sample} ({surface.sampleLanguage})").length - 1, 1, "A single primary sample link per report");
assert.ok(reportPage.includes("hasSample &&") && reportPage.includes("publicReportSampleAvailable("));
for (const id of ["rashi-practice-hi","guna-milan-hi"]) {
  const location="/guides/"+id+".pdf";
  const pdf=readFileSync("public"+location);
  assert.equal(pdf.subarray(0,5).toString(),"%PDF-");
  assert.ok(pdf.subarray(-50).includes("%%EOF"));
  for (const file of ["app/partnerships/page.tsx","app/learn/page.tsx"]) assert.ok(read(file).includes(location));
}
console.log("Organic discovery passed. 15 report guides, 45 examples, 21600 arcminutes, privacy filters, attribution, two handouts and discovery routes.");
