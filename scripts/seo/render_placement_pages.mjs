// Replay the server's React streaming instructions against the captured response.
// No accounts, remote scripts, trackers, or secondary network requests are used.
import { createRequire } from "node:module";
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");

const directory = process.argv[2];
if (!directory) throw new Error("Expected captured HTML directory");
const pending = (await readdir(directory)).filter(file => /^[a-f0-9]{64}\.html$/.test(file));
const browser = await chromium.launch({
  headless: true, args: ["--no-sandbox"],
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined
});
async function worker() {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  let payload;
  await page.route("**/*", route =>
    route.request().isNavigationRequest() && route.request().frame() === page.mainFrame()
      && route.request().url() === "https://capture.invalid/"
      ? route.fulfill({ contentType: "text/html; charset=utf-8", body: payload })
      : route.abort()
  );
  try {
    while (pending.length) {
      const file = pending.pop();
      payload = await readFile(path.join(directory, file));
      try {
        await page.goto("https://capture.invalid/", { waitUntil: "domcontentloaded", timeout: 10000 });
        await page.waitForFunction(() => {
          const pendingBoundary = document.querySelector('main template[id^="B:"], article template[id^="B:"]');
          return !pendingBoundary && !!document.querySelector("main h1,article h1");
        }, undefined, { timeout: 3500 });
        await writeFile(path.join(directory, file + ".dom"), await page.content());
      } catch (err) {
        await writeFile(path.join(directory, file + ".error"), String(err).slice(0, 250));
      }
    }
  } finally {
    await context.close();
  }
}
try {
  await Promise.all([worker(), worker(), worker()]);
} finally {
  await browser.close();
}
