import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { sourceLoader } from "./qa-browser-module-loader.mjs";

// Append reviewed concept sets. Never replace the original44/220 batch, resize
// upward, create a saleable SKU, or infer supplier facts from generated imagery.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const baselineFile = "lib/shop/accepted-concept-assets.ts";
const indexFile = "lib/shop/continuation-concept-assets.ts";
const baselineSha = "bfc1cbad350cf1deea49c5086c51333840ba0a22745e1ebee7ffdf7bb06368b6";
export const conceptViews = ["studio-hero", "luxury-editorial", "macro-detail", "lifestyle-usage", "premium-advertisement"];
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const indexMarker = "export const continuationConceptAssets: Record<string, ContinuationConceptAsset[]> = ";
async function containedFile(base, name) {
  assert.match(name, /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/, "Manifest file must be a local basename");
  const actual = await fs.realpath(path.join(base, name));
  assert.equal(path.dirname(actual), base, "Manifest file escapes its directory");
  return fs.readFile(actual);
}
async function baselineProof() {
  assert.equal(sha(await fs.readFile(path.join(root, baselineFile))), baselineSha, "Original gallery index changed");
  const load = sourceLoader(), { acceptedConceptAssets } = load(path.join(root, baselineFile));
  const rows = Object.values(acceptedConceptAssets).flat();
  assert.equal(Object.keys(acceptedConceptAssets).length, 44); assert.equal(rows.length, 220);
  for (const row of rows) assert.equal(sha(await fs.readFile(path.join(root, "public", row.url))), row.webpSha256, "Original gallery asset changed: " + row.url);
  return { acceptedConceptAssets, load };
}
export async function verifyContinuationAssets(index, publicRoot) {
  const natives = new Set(), previews = new Set();
  for (const [slug, records] of Object.entries(index)) {
    assert.match(slug, /^nx-[a-z0-9-]+$/);
    assert.deepEqual(records.map(r => r.view), conceptViews, "Existing continuation views changed");
    assert.ok(records[0].conceptScope === undefined || records[0].conceptScope === "closed packaging only", "Unknown concept scope");
    assert.ok(records.every(record => record.conceptScope === records[0].conceptScope), "Mixed concept scopes in one set");
    for (const record of records) {
      assert.ok(record.url.startsWith("/shop/concept-reference/" + slug.slice(3) + "/") && !record.url.includes(".."));
      assert.equal(record.classification, "AI_GENERATED_PRODUCT_CONCEPT");
      assert.equal(record.generationTool, "image_gen.imagegen");
      for (const hash of [record.nativeSha256, record.webpSha256, record.reviewSha256]) assert.match(hash, /^[a-f0-9]{64}$/);
      assert.ok(!natives.has(record.nativeSha256) && !previews.has(record.webpSha256), "Duplicate existing continuation image");
      natives.add(record.nativeSha256); previews.add(record.webpSha256);
      const bytes = await fs.readFile(path.join(publicRoot, record.url));
      assert.equal(sha(bytes), record.webpSha256, "Existing continuation asset changed: " + record.url);
      const meta = await sharp(bytes).metadata();
      assert.deepEqual([meta.format, meta.width, meta.height], ["webp", record.webpWidth, record.webpHeight]);
      assert.ok(meta.width <= record.nativeWidth && meta.height <= record.nativeHeight, "Existing continuation image was upsampled");
    }
  }
}
export async function importConcepts(manifestFiles, { dryRun = true } = {}) {
  assert.ok(manifestFiles.length, "At least one reviewed manifest is required");
  const { acceptedConceptAssets, load } = await baselineProof();
  const source = await fs.readFile(path.join(root, indexFile), "utf8");
  const markerAt = source.indexOf(indexMarker); assert.ok(markerAt >= 0, "Unexpected continuation index format");
  const existing = JSON.parse(source.slice(markerAt + indexMarker.length).trim().replace(/;$/, ""));
  assert.ok(Object.keys(existing).every(slug => !acceptedConceptAssets[slug]), "Existing continuation replaces the original batch");
  await verifyContinuationAssets(existing, path.join(root, "public"));
  const catalogue = load(path.join(root, "lib/manual-catalogue.ts")).plannedShopProducts;
  const next = { ...existing }, staged = new Map(), imported = [];
  const nativeOwners = new Map(Object.entries(existing).flatMap(([slug, views]) => views.map(v => [v.nativeSha256, slug + "/" + v.view])));
  const derivativeOwners = new Map(Object.entries(existing).flatMap(([slug, views]) => views.map(v => [v.webpSha256, slug + "/" + v.view])));
  for (const value of Object.values(acceptedConceptAssets).flat()) derivativeOwners.set(value.webpSha256, "original-batch");
  const seen = new Set();
  for (const file of manifestFiles) {
    const manifestPath = await fs.realpath(file), base = path.dirname(manifestPath);
    const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
    assert.equal(manifest.schemaVersion, 1); assert.equal(manifest.classification, "AI_GENERATED_PRODUCT_CONCEPT");
    assert.equal(manifest.generationTool, "image_gen.imagegen");
    assert.equal(manifest.supplierVerified, false); assert.equal(manifest.commercialEligible, false);
    assert.ok(manifest.conceptScope === undefined || manifest.conceptScope === "closed packaging only", "Unknown concept scope");
    assert.equal(manifest.review?.status, "ACCEPTED_AS_CONCEPT", "Unreviewed set cannot be imported");
    assert.match(manifest.slug, /^nx-[a-z0-9-]+$/); assert.equal(manifest.productId, "nx-exp-" + manifest.slug.slice(3));
    assert.ok(!acceptedConceptAssets[manifest.slug], "Original accepted set cannot be replaced");
    assert.ok(!seen.has(manifest.slug), "Duplicate product manifest"); seen.add(manifest.slug);
    const product = catalogue.find(p => p.id === manifest.productId && p.slug === manifest.slug);
    assert.ok(product && product.status === "inactive" && product.unitPricePaise === null && !product.merchantListing, "Only existing unpriced planned SKUs are eligible");
    assert.deepEqual(manifest.views.map(v => v.view), conceptViews, "All five distinct ordered views are required");
    const reviewBytes = await containedFile(base, manifest.review.file);
    assert.equal(sha(reviewBytes), manifest.review.sha256, "Review receipt hash differs");
    const review = JSON.parse(reviewBytes);
    assert.equal(review.productId, product.id); assert.equal(review.acceptedAsConcept, true);
    assert.equal(review.views.length, 5);
    assert.equal(review.conceptScope === "closed packaging only", manifest.conceptScope === "closed packaging only", "Review and manifest concept scopes differ");
    const entries = [];
    for (const view of manifest.views) {
      const owner = product.slug + "/" + view.view;
      const bytes = await containedFile(base, view.file), nativeSha256 = sha(bytes);
      assert.equal(nativeSha256, view.sha256, "Native source hash differs");
      assert.equal(bytes.length, view.bytes, "Native source size differs");
      const reviewed = review.views.find(v => v.file === view.file);
      assert.ok(reviewed && reviewed.sha256 === nativeSha256 && reviewed.visualDecision === "ACCEPTED_AS_CONCEPT", "Exact native image lacks visual acceptance");
      const meta = await sharp(bytes).metadata();
      assert.equal(meta.format, "png"); assert.equal(meta.pages ?? 1, 1);
      assert.deepEqual([meta.width, meta.height], [view.width, view.height], "Native dimensions differ");
      assert.ok(meta.width >= 800 && meta.height >= 600, "Native source below existing gallery minimum");
      assert.ok(!nativeOwners.has(nativeSha256) || nativeOwners.get(nativeSha256) === owner, "Duplicate native image across views or products"); nativeOwners.set(nativeSha256, owner);
      const converted = await sharp(bytes).resize({ width: 1440, height: 1440, fit: "inside", withoutEnlargement: true }).webp({ quality: 88, effort: 4 }).toBuffer({ resolveWithObject: true });
      assert.ok(converted.info.width <= meta.width && converted.info.height <= meta.height, "Upsampling prohibited");
      const webpSha256 = sha(converted.data);
      assert.ok(!derivativeOwners.has(webpSha256) || derivativeOwners.get(webpSha256) === owner, "Duplicate gallery derivative"); derivativeOwners.set(webpSha256, owner);
      const url = "/shop/concept-reference/" + product.slug.slice(3) + "/native-" + view.view + "-" + webpSha256.slice(0, 16) + ".webp";
      entries.push({ view: view.view, url, nativeSha256, nativeWidth: meta.width, nativeHeight: meta.height, webpSha256, webpWidth: converted.info.width, webpHeight: converted.info.height, reviewSha256: manifest.review.sha256, classification: "AI_GENERATED_PRODUCT_CONCEPT", generationTool: "image_gen.imagegen", ...(manifest.conceptScope ? { conceptScope: manifest.conceptScope } : {}) });
      const target = path.join(root, "public", url);
      try { assert.equal(sha(await fs.readFile(target)), webpSha256, "Conflicting immutable asset at " + url); }
      catch (error) { if (error.code !== "ENOENT") throw error; staged.set(target, converted.data); }
    }
    if (existing[product.slug]) assert.deepEqual(entries, existing[product.slug], "Existing continuation set cannot be replaced");
    next[product.slug] = entries; imported.push(product.slug);
  }
  // All sources, reviews, catalogue identities and old assets are checked before
  // writing. The index is replaced last; interrupted immutable asset writes are
  // safe to verify/reuse on retry, and cannot activate any product.
  const sorted = Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)));
  const rendered = source.slice(0, markerAt + indexMarker.length) + JSON.stringify(sorted, null, 2) + ";\n";
  if (!dryRun) {
    for (const [target, bytes] of staged) { await fs.mkdir(path.dirname(target), { recursive: true }); await fs.writeFile(target, bytes, { flag: "wx" }); }
    if (rendered !== source) {
      const temp = path.join(root, indexFile + ".pending-" + process.pid);
      try { await fs.writeFile(temp, rendered, { flag: "wx" }); await fs.rename(temp, path.join(root, indexFile)); }
      finally { await fs.rm(temp, { force: true }); }
    }
  }
  const result = { status: dryRun ? "VALIDATED_DRY_RUN" : "IMPORTED", imported, newAssets: staged.size, continuationProducts: Object.keys(sorted).length, continuationViews: Object.values(sorted).flat().length, preservedOriginalProducts: 44, preservedOriginalViews: 220, upsampling: false, productionDatabaseWrites: 0, commercialEligibility: false };
  return result;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), dryRun = args.includes("--dry-run"), files = args.filter(arg => arg !== "--dry-run");
  process.chdir(root);
  console.log(JSON.stringify(await importConcepts(files, { dryRun })));
}
