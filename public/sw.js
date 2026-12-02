const CACHE_NAME = "naksharix-v3";
const OFFLINE_URL = "/offline";
const PRECACHE_URLS = ["/", OFFLINE_URL, "/manifest.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))),
      self.clients.claim()
    ])
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request).catch(async () => {
      const cached = await caches.match(OFFLINE_URL);
      return cached || Response.error();
    })
  );
});

// Payloadless account-update signals. Never show private birth, payment, order,
// support or practitioner details on a lock screen. No marketing pushes.
const accountUpdateMessages = {
  title: ["Naksharix account update", "Naksharix खाते में नई सूचना", "Naksharix account mein naya update"],
  body: ["Sign in to check your account for an update.", "अपने खाते में नई सूचना देखने के लिए साइन इन करें।", "Apne account ka update dekhne ke liye sign in karein."],
};
const pushLocales = ["en", "hi", "hinglish"];
let pendingLocaleWrite = Promise.resolve();
const pushLocaleKey = new URL("/__internal/push-locale", self.location.origin).href;
// Only the released display language is persisted. Push events remain payloadless.
self.addEventListener("message", (event) => {
  const locale = event.data?.locale;
  if (event.data?.type !== "naksharix-push-locale" || !pushLocales.includes(locale)
      || !event.source?.url || new URL(event.source.url).origin !== self.location.origin) return;
  pendingLocaleWrite = pendingLocaleWrite.catch(() => undefined)
    .then(() => caches.open(CACHE_NAME))
    .then(cache => cache.put(pushLocaleKey, new Response(locale)));
  event.waitUntil(pendingLocaleWrite);
});
async function accountUpdateLanguage() {
  try {
    await pendingLocaleWrite;
    const stored = await (await caches.open(CACHE_NAME)).match(pushLocaleKey);
    const value = stored && await stored.text();
    if (pushLocales.includes(value)) return value;
  } catch { /* Storage can be unavailable while a push can still be displayed. */ }
  const language = self.navigator.language?.toLowerCase() ?? "en";
  if (/^hi-latn(?:-|$)/.test(language)) return "hinglish";
  return /^hi(?:-|$)/.test(language) ? "hi" : "en";
}
self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    const locale = await accountUpdateLanguage();
    const index = pushLocales.indexOf(locale);
    await self.registration.showNotification(accountUpdateMessages.title[index], {
      body: accountUpdateMessages.body[index],
      lang: locale === "hinglish" ? "hi-Latn" : locale,
      tag: "naksharix-account-update", renotify: false,
      icon: "/images/naksharix-final-logo-symbol.png"
    });
  })());
});
self.addEventListener("notificationclick",(event)=>{
 event.notification.close();
 const target=new URL("/dashboard",self.location.origin).href;
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
  const existing=windows.find(client=>new URL(client.url).origin===self.location.origin&&new URL(client.url).pathname==="/dashboard");
  if(existing){await existing.focus();return;}
  await self.clients.openWindow(target);
 })());
});
