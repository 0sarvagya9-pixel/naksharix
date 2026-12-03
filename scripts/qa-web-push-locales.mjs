import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { setTimeout as wait } from "node:timers/promises";

const { chromium } = createRequire(import.meta.url)("playwright");
async function until(read, description) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const value = await read();
    if (value) return value;
    await wait(50);
  }
  throw Error("Timeout waiting for " + description);
}

const server = createServer((request, response) => {
  if (request.url === "/sw.js") {
    response.setHeader("Content-Type", "application/javascript");
    response.end(readFileSync("public/sw.js"));
  } else if (request.url === "/manifest.json") {
    response.setHeader("Content-Type", "application/json");
    response.end("{}");
  } else response.end("<html><title>Local notification QA</title></html>");
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
    ? {executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH} : {}),
});
try {
  const context = await browser.newContext({permissions: ["notifications"], locale: "en-IN"});
  const page = await context.newPage();
  await page.goto(origin);
  const cdp = await context.newCDPSession(page);
  let registrationId;
  cdp.on("ServiceWorker.workerRegistrationUpdated", ({registrations}) => {
    const own = registrations.find(reg => reg.scopeURL === origin + "/" && !reg.isDeleted);
    if (own) registrationId = own.registrationId;
  });
  await cdp.send("ServiceWorker.enable");
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
  });
  for (let tries = 0; !registrationId && tries < 50; tries++) await wait(100);
  assert.ok(registrationId);
  const worker = context.serviceWorkers().find(item => item.url() === origin + "/sw.js");
  assert.ok(worker);
  // Headless Chromium does not expose an operating-system notification center.
  // Capture the arguments delivered to its real registration API by the worker.
  await worker.evaluate(() => {
    self.observedNotices = [];
    const original = self.registration.showNotification.bind(self.registration);
    self.registration.showNotification = async (title, options) => {
      self.observedNotices.push({title, ...options});
      await original(title, options);
    };
  });
  for (const [locale, expected, lang] of [
    ["en", "Naksharix account update", "en"],
    ["hi", "नक्षरिक्स खाते में नई सूचना", "hi"],
    ["invalid", "नक्षरिक्स खाते में नई सूचना", "hi"],
    ["hinglish", "Naksharix account mein naya update", "hi-Latn"],
  ]) {
    await page.evaluate(async value => {
      const reg = await navigator.serviceWorker.ready;
      reg.active.postMessage({type: "naksharix-push-locale", locale: value});
    }, locale);
    const stored = locale === "invalid" ? "hi" : locale;
    await until(() => page.evaluate(async value =>
      (await (await caches.match("/__internal/push-locale"))?.text()) === value, stored), "persisted language");
    // Chromium dispatches the actual PushEvent locally. No push provider is contacted.
    await cdp.send("ServiceWorker.deliverPushMessage", {origin, registrationId, data: "PRIVATE-FIXTURE-IGNORE"});
    const notice = await until(() => worker.evaluate(() => self.observedNotices.shift()), "notification API invocation");
    assert.equal(notice.title, expected);
    assert.equal(notice.lang, lang);
    assert.equal(notice.tag, "naksharix-account-update");
    assert.ok(notice.body && !notice.body.includes("PRIVATE-FIXTURE"));
  }
  console.log("WEB_PUSH_LOCALES_PASS 4 local Chromium PushEvents");
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
