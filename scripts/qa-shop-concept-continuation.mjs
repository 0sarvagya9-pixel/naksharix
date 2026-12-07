import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import sharp from "sharp";
import { sourceLoader } from "./qa-browser-module-loader.mjs";
import { conceptViews } from "./import-shop-concept-continuation.mjs";
import { renderMerchantFeed } from "../lib/shop/merchant-feed.mjs";

const load = sourceLoader(), digest = bytes => createHash("sha256").update(bytes).digest("hex");
const baselineFile = "lib/shop/accepted-concept-assets.ts";
assert.equal(digest(fs.readFileSync(baselineFile)), "bfc1cbad350cf1deea49c5086c51333840ba0a22745e1ebee7ffdf7bb06368b6");
const old = load(baselineFile).acceptedConceptAssets;
const current = load("lib/shop/continuation-concept-assets.ts").continuationConceptAssets;
const catalogue = load("lib/manual-catalogue.ts");
assert.equal(Object.keys(old).length, 44); assert.equal(Object.values(old).flat().length, 220);
const hashes = new Set();
for (const asset of Object.values(old).flat()) {
  assert.equal(digest(fs.readFileSync(path.join("public", asset.url))), asset.webpSha256);
  hashes.add(asset.webpSha256);
}
let views = 0;
for (const [slug, records] of Object.entries(current)) {
  assert.ok(!old[slug], "Continuation overwrites an accepted original set");
  assert.deepEqual(records.map(r => r.view), conceptViews);
  const product = catalogue.plannedShopProducts.find(p => p.slug === slug);
  assert.ok(product); assert.equal(product.id, "nx-exp-" + slug.slice(3));
  assert.deepEqual(product.galleryImages.map(p => p.url), records.map(r => r.url));
  assert.equal(product.imageUrl, records[0].url); assert.equal(product.status, "inactive");
  assert.equal(product.unitPricePaise, null); assert.equal(product.merchantListing, undefined);
  assert.ok(product.galleryImages.every(p => p.alt.includes("not actual supplier inventory") && !p.evidenceUrl));
  assert.equal(catalogue.isOrderableShopProduct({ ...product, status: "active", unitPricePaise: 10000, merchantListing: { confirmed: true, identifiers: "none" } }), false);
  for (const record of records) {
    assert.equal(record.classification, "AI_GENERATED_PRODUCT_CONCEPT"); assert.equal(record.generationTool, "image_gen.imagegen");
    for (const value of [record.nativeSha256, record.webpSha256, record.reviewSha256]) assert.match(value, /^[a-f0-9]{64}$/);
    assert.ok(Number.isInteger(record.nativeWidth) && Number.isInteger(record.nativeHeight));
    assert.ok(record.nativeWidth >= 800 && record.nativeHeight >= 600);
    const bytes = fs.readFileSync(path.join("public", record.url)), metadata = await sharp(bytes).metadata();
    assert.equal(digest(bytes), record.webpSha256); assert.ok(!hashes.has(record.webpSha256)); hashes.add(record.webpSha256);
    assert.deepEqual([metadata.format, metadata.width, metadata.height], ["webp", record.webpWidth, record.webpHeight]);
    assert.ok(metadata.width <= record.nativeWidth && metadata.height <= record.nativeHeight, "Upsampled gallery image"); views++;
  }
}
assert.equal(renderMerchantFeed(catalogue.plannedShopProducts, "https://www.naksharix.com", () => null).count, 0);
assert.equal(catalogue.shopProducts.length, 12); assert.equal(catalogue.plannedShopProducts.length, 100);
// The old source is available in a normal checkout; preserve the original12
// complete product objects, not only their count or purchase flag.
const baseline = "52e54ed2dc18df1f5b682731979fd2f32e813712";
const hasBaseline = (() => { try { execFileSync("git", ["cat-file", "-e", baseline + ":lib/manual-catalogue.ts"], { stdio: "ignore" }); return true; } catch { return false; } })();
if (hasBaseline) assert.deepEqual(catalogue.shopProducts, sourceLoader({}, { baseline, baselineFiles: ["lib/manual-catalogue.ts"] })("lib/manual-catalogue.ts").shopProducts);
console.log("SHOP_CONCEPT_CONTINUATION_QA=PASS " + JSON.stringify({ continuationProducts: Object.keys(current).length, continuationViews: views, originalProducts: 12, originalAcceptedViewsPreserved: 220, originalProductObjectComparison: hasBaseline, upsampling: false, merchantEligiblePlannedProducts: 0 }));
