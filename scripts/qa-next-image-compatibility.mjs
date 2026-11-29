import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Exercise installed Next's config, image props/loader and optimizer validation.
// No application server, image fetch, account or production data is involved.
const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.resolve(process.env.NEXT_IMAGE_QA_OUTPUT || path.join(os.tmpdir(), "naksharix-next-image-compatibility.json"));
const defaultDirectory = mkdtempSync(path.join(os.tmpdir(), "naksharix-image-defaults-"));
let networkAttempts = 0;
const denyNetwork = () => { networkAttempts++; throw new Error("Image compatibility QA forbids network"); };
globalThis.fetch = denyNetwork;
for (const name of ["node:http", "node:https"]) {
  require(name).request = denyNetwork;
  require(name).get = denyNetwork;
}
const net = require("node:net");
net.connect = denyNetwork;
net.createConnection = denyNetwork;
net.Socket.prototype.connect = denyNetwork;
require("node:tls").connect = denyNetwork;

const loadConfig = require("next/dist/server/config").default;
const { prepareImageConfig } = require("next/dist/shared/lib/image-config");
const { getImgProps } = require("next/dist/shared/lib/get-img-props");
const defaultLoader = require("next/dist/shared/lib/image-loader").default;
const { ImageOptimizerCache } = require("next/dist/server/image-optimizer");
const appConfig = (await import(pathToFileURL(path.join(root, "next.config.mjs")).href)).default;
const hash = file => createHash("sha256").update(readFileSync(file)).digest("hex");
const report = {
  scope: "Offline installed Next image compatibility; no image requests",
  startedAt: new Date().toISOString(),
  nextVersion: require("next/package.json").version,
  sources: Object.fromEntries(["next.config.mjs", "package-lock.json", "scripts/qa-next-image-compatibility.mjs"].map(file => [file, hash(path.join(root, file))])),
  cases: [], networkAttempts: 0, passed: false
};
const configFor = (images, directory = root) => loadConfig("phase-production-build", directory, {
  customConfig: { images }, silent: true, bundler: "webpack"
});
// This is the same getImgProps/defaultLoader pipeline used by next/image and
// public getImageProps, with the real normalized config supplied explicitly.
const propsFor = (config, src, quality = 75) => getImgProps(
  { src, alt: "Compatibility fixture", width: 384, height: 256, quality },
  { defaultLoader, imgConf: prepareImageConfig(config.images) }
).props;
const validate = (config, url, quality = 75) => ImageOptimizerCache.validateParams(
  { headers: { accept: "image/webp" } }, { url, w: "384", q: String(quality) }, config, false
);
const check = (name, run) => { run(); report.cases.push({ name, passed: true }); };

try {
  const configured = await configFor(structuredClone(appConfig.images));
  const defaultImages = structuredClone(appConfig.images);
  delete defaultImages.localPatterns;
  delete defaultImages.minimumCacheTTL;
  // Next caches configuration by directory, not by the customConfig contents.
  // Give the negative control its own empty directory to resolve real defaults.
  const defaults = await configFor(defaultImages, defaultDirectory);
  const src = "/images/naksharix-hero-right-visual.png";
  const querySrc = src + "?v=1"; // Existing accepted local-path form; no asset fetch.
  for (const quality of [72, 75, 76, 85]) {
    check(`preserved-quality-${quality}`, () => {
      const props = propsFor(configured, src, quality);
      for (const url of [props.src, ...props.srcSet.split(", ").map(entry => entry.split(" ")[0])]) {
        assert.equal(new URL(url, "https://image-qa.invalid").searchParams.get("q"), String(quality));
      }
      assert.equal(validate(configured, src, quality).quality, quality);
    });
  }
  check("unconfigured-next16-rejects-local-query", () => {
    assert.throws(() => propsFor(defaults, querySrc), /query string.*not configured/s);
    assert.equal(validate(defaults, querySrc).errorMessage, '"url" parameter is not allowed');
  });
  check("configured-local-query-preserved", () => {
    assert.equal(new URL(propsFor(configured, querySrc).src, "https://image-qa.invalid").searchParams.get("url"), querySrc);
    assert.equal(validate(configured, querySrc).href, querySrc);
  });
  check("configured-local-path-preserved", () => {
    assert.equal(new URL(propsFor(configured, src).src, "https://image-qa.invalid").searchParams.get("url"), src);
    assert.equal(validate(configured, src).href, src);
  });
  check("prior-60-second-optimizer-cache-floor", () => {
    assert.equal(defaults.images.minimumCacheTTL, 14400);
    assert.equal(validate(defaults, src).minimumCacheTTL, 14400);
    assert.equal(configured.images.minimumCacheTTL, 60);
    assert.equal(validate(configured, src).minimumCacheTTL, 60);
  });
  check("configured-remote-host-preserved", () => {
    assert.equal(validate(configured, "https://images.unsplash.com/photo-fixture").href, "https://images.unsplash.com/photo-fixture");
  });
  check("unconfigured-remote-host-still-rejected", () => {
    assert.equal(validate(configured, "https://unconfigured-image.invalid/photo.jpg").errorMessage, '"url" parameter is not allowed');
  });
  check("unsupported-direct-quality-still-rejected", () => {
    assert.match(validate(configured, src, 74).errorMessage, /quality.*not allowed/);
  });
  assert.equal(networkAttempts, 0);
  report.passed = true;
} catch (error) {
  report.error = error.stack || String(error);
  process.exitCode = 1;
} finally {
  rmSync(defaultDirectory, { recursive: true, force: true });
  report.networkAttempts = networkAttempts;
  report.finishedAt = new Date().toISOString();
  mkdirSync(path.dirname(output), { recursive: true });
  writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ passed: report.passed, cases: report.cases.length, networkAttempts, output }));
  if (report.error) console.error(report.error);
}
