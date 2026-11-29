import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Regression for React react#35494: a microtask-resolved lazy child model must
// not replay its host against the wrong hydration cursor. Test the renderer
// shipped by installed Next, independently of the root React 18 UMD fixtures.
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const nextRoot = path.dirname(require.resolve("next/package.json"));
const compiled = path.join(nextRoot, "dist/compiled");
const directory = path.dirname(fileURLToPath(import.meta.url));
const fixtureDirectory = path.join(directory, "qa-runtime");
const output = path.resolve(process.env.RENDERER_QA_OUTPUT || path.join(os.tmpdir(), "naksharix-renderer-hydration.json"));
const temporary = mkdtempSync(path.join(os.tmpdir(), "naksharix-renderer-hydration-"));
const origin = "https://naksharix-renderer-fixture.invalid";
const modes = ["production", "development"];
const variants = [
  { name: "direct-host-microtask", boundary: false, transition: true, timing: "microtask" },
  { name: "function-boundary-microtask", boundary: true, transition: true, timing: "microtask" },
  { name: "direct-host-no-transition", boundary: false, transition: false, timing: "microtask" },
  { name: "direct-host-late-resolution", boundary: false, transition: true, timing: "late" }
];
const sha256 = value => createHash("sha256").update(value).digest("hex");
const fileHash = file => sha256(readFileSync(file));
const report = {
  scope: "Offline installed Next renderer regression; no application or production requests",
  startedAt: new Date().toISOString(),
  nextVersion: require(path.join(nextRoot, "package.json")).version,
  playwrightVersion: require("playwright/package.json").version,
  nextRoot,
  sources: {},
  builds: [],
  cases: [],
  passed: false
};

function save() {
  mkdirSync(path.dirname(output), { recursive: true });
  writeFileSync(output + ".tmp", JSON.stringify(report, null, 2) + "\n");
  renameSync(output + ".tmp", output);
}

async function build(mode) {
  const ssr = JSON.parse(execFileSync(process.execPath,
    [path.join(fixtureDirectory, "renderer-hydration-ssr.mjs"), compiled],
    { env: { ...process.env, NODE_ENV: mode }, encoding: "utf8", timeout: 30000 }));
  assert.equal(ssr.directHost, ssr.functionBoundary);
  const bundledWebpack = require(path.join(compiled, "webpack/webpack.js"));
  // Next 15 initializes this facade explicitly; Next 16 exports it initialized.
  if (typeof bundledWebpack.init === "function") bundledWebpack.init();
  const destination = path.join(temporary, mode);
  const compiler = bundledWebpack.webpack({
    mode,
    context: fixtureDirectory,
    entry: "./renderer-hydration-client.mjs",
    target: "web",
    devtool: false,
    cache: false,
    resolve: { alias: {
      "react$": path.join(compiled, "react"),
      "react-dom$": path.join(compiled, "react-dom"),
      "react-dom/client$": path.join(compiled, "react-dom/client"),
      "scheduler$": path.join(compiled, "scheduler")
    } },
    output: { path: destination, filename: "fixture.js" },
    optimization: { minimize: false },
    performance: { hints: false }
  });
  try {
    const stats = await new Promise((resolve, reject) => compiler.run((error, result) => error ? reject(error) : resolve(result)));
    const summary = stats.toJson({ all: false, errors: true, warnings: true, modules: true });
    assert.equal(stats.hasErrors(), false, JSON.stringify(summary.errors));
    const clientRenderer = path.join(compiled, `react-dom/cjs/react-dom-client.${mode}.js`);
    assert.ok(summary.modules.some(module => module.nameForCondition === clientRenderer), "Bundle must contain the installed Next client renderer");
    const bundle = readFileSync(path.join(destination, "fixture.js"));
    report.builds.push({ mode, rendererVersion: ssr.rendererVersion, bundleSha256: sha256(bundle), ssr, errors: summary.errors, warnings: summary.warnings });
    return { ssr, bundle };
  } finally {
    await new Promise((resolve, reject) => compiler.close(error => error ? reject(error) : resolve()));
  }
}

async function runCase(browser, mode, config, ssr, bundle) {
  const row = { mode, variant: config.name, config, startedAt: new Date().toISOString(), requests: [], blockedRequests: [], blockedWebSockets: [], pageErrors: [], consoleErrors: [] };
  report.cases.push(row);
  const document = '<!doctype html><html lang="en"><head><title>Offline renderer hydration</title></head><body><div id="container">' + ssr.directHost + '</div><script>window.fixtureConfig=' + JSON.stringify(config) + ';window.serverNodes={outer:document.getElementById("outer"),target:document.getElementById("target"),child:document.getElementById("child")};window.initialSSRHTML=document.getElementById("container").innerHTML;</script><script src="/fixture.js"></script></body></html>';
  const context = await browser.newContext({ serviceWorkers: "block", ignoreHTTPSErrors: false });
  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() !== "GET" || url.origin !== origin || !["/", "/fixture.js"].includes(url.pathname) || url.search) {
      row.blockedRequests.push({ method: request.method(), url: request.url() });
      await route.abort();
      return;
    }
    row.requests.push({ method: request.method(), url: request.url(), fulfilledOffline: true });
    await route.fulfill({ status: 200, contentType: url.pathname === "/" ? "text/html" : "application/javascript", body: url.pathname === "/" ? document : bundle });
  });
  await context.routeWebSocket(/.*/, async socket => {
    row.blockedWebSockets.push(socket.url());
    await socket.close();
  });
  const page = await context.newPage();
  page.on("pageerror", error => row.pageErrors.push({ at: new Date().toISOString(), message: error.message, stack: error.stack }));
  page.on("console", message => {
    if (message.type() === "error") row.consoleErrors.push({ at: new Date().toISOString(), message: message.text() });
  });
  try {
    await page.goto(origin + "/", { waitUntil: "load", timeout: 10000 });
    await page.waitForFunction(() => window.rendererProbe?.committed === true, null, { timeout: 5000 });
    // Keep a bounded post-commit observation window; never clear earlier errors.
    await page.waitForTimeout(100);
    row.result = await page.evaluate(() => window.rendererSnapshot());
    assert.equal(row.result.rendererVersion, ssr.rendererVersion, "Server and browser must use the same vendored React");
    assert.equal(row.result.initialHTML, row.result.finalHTML, "Hydration must retain identical SSR markup");
    assert.deepEqual(row.pageErrors, [], "Page errors must remain visible to this gate");
    assert.deepEqual(row.consoleErrors, [], "Console errors must remain visible to this gate");
    assert.deepEqual(row.blockedRequests, [], "Unexpected requests fail the offline fixture");
    assert.deepEqual(row.blockedWebSockets, [], "WebSockets are forbidden in the offline fixture");
    assert.equal(row.requests.length, 2, "Only the offline document and fixture bundle may load");
    const events = row.result.events.map(event => event.name);
    assert.ok(events.includes("lazy-child-model-read"), "Exercise the lazy model, not an empty shell");
    assert.ok(events.indexOf("lazy-child-model-read") < events.indexOf("chunk-fulfilled"));
    assert.ok(events.indexOf("chunk-fulfilled") < events.indexOf("committed"));
    assert.equal(events.includes("function-boundary"), config.boundary, "The direct-host regression must have no protective component boundary");
    assert.deepEqual(row.result.recoverableErrors, [], "Host replay must not produce a recoverable hydration error");
    assert.equal(row.result.outerIdentityPreserved, true, "Keep the original server outer node");
    assert.equal(row.result.targetIdentityPreserved, true, "Keep the original server host node");
    assert.equal(row.result.childIdentityPreserved, true, "Keep the original server lazy child node");
    row.passed = true;
  } catch (error) {
    row.passed = false;
    row.error = error.stack || String(error);
    if (!row.result) row.result = await page.evaluate(() => window.rendererSnapshot?.()).catch(() => null);
  } finally {
    row.completedAt = new Date().toISOString();
    await context.close();
    save();
  }
  console.log(JSON.stringify({ mode, variant: config.name, passed: row.passed, recoverableErrors: row.result?.recoverableErrors.length, targetIdentityPreserved: row.result?.targetIdentityPreserved, error: row.error }));
}

let browser;
try {
  const inputFiles = [path.join(nextRoot, "package.json"), fileURLToPath(import.meta.url), ...["fixture", "client", "ssr"].map(name => path.join(fixtureDirectory, `renderer-hydration-${name}.mjs`)),
    ...modes.flatMap(mode => ["react/cjs/react.", "react-dom/cjs/react-dom-client.", "react-dom/cjs/react-dom-server-legacy.node."].map(prefix => path.join(compiled, prefix + mode + ".js")))];
  for (const file of inputFiles) report.sources[file] = fileHash(file);
  const builds = new Map();
  for (const mode of modes) builds.set(mode, await build(mode));
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox"], ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
  report.browserVersion = browser.version();
  for (const mode of modes) for (const config of variants) {
    const { ssr, bundle } = builds.get(mode);
    await runCase(browser, mode, config, ssr, bundle);
  }
  for (const [file, digest] of Object.entries(report.sources)) assert.equal(fileHash(file), digest, "Input changed during the renderer qualification");
  report.inputHashesVerified = true;
  report.passed = report.cases.length === 8 && report.cases.every(row => row.passed);
} catch (error) {
  report.fatalError = error.stack || String(error);
} finally {
  try {
    if (browser) await browser.close();
  } catch (error) {
    report.cleanupError = error.stack || String(error);
    report.passed = false;
  }
  report.completedAt = new Date().toISOString();
  save();
  rmSync(temporary, { recursive: true, force: true });
}
console.log(JSON.stringify({ passed: report.passed, cases: report.cases.length, nextVersion: report.nextVersion, output }));
if (!report.passed) process.exitCode = 1;
