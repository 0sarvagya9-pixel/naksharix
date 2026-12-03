import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import * as registry from "../lib/global-languages.mjs";
import { sourceLoader } from "./qa-browser-module-loader.mjs";

const load = sourceLoader({ "server-only": {}, "@/lib/global-languages.mjs": registry });
const { GET } = load("app/api/mobile/localization-preview/route.ts");
const { regionalPreviewRequest, loadRegionalPreview, mobileLanguageDisplay } = load("mobile-app/src/ui/regional-preview.ts");
const { computeBirthNumber, normalizeBirthDateDigits } = load("mobile-app/src/native/numerology.ts");
const { mobileWords } = load("mobile-app/src/ui/mobile-copy.ts");
const { accountExplore } = load("mobile-app/src/ui/account-explore-copy.ts");
const known = new Map([...Object.values(accountExplore), ...Object.values(mobileWords)].map(row => [row[0], row]));
const hash = value => createHash("sha256").update(value).digest("hex");
const shell = Object.entries(mobileWords).find(([, [source]]) => !Object.hasOwn(accountExplore, source));
const shared = Object.entries(mobileWords).find(([, [source]]) => Object.hasOwn(accountExplore, source));
assert.ok(shell && shared);
const [shellId, [shellText]] = shell;
const [sharedId, [sharedText]] = shared;
const accountText = Object.keys(accountExplore).find(source => !Object.values(mobileWords).some(row => row[0] === source));
const accountKey = source => "mobile.accountExplore." + hash(source);
const dir = await mkdtemp(path.join(tmpdir(), "mobile-private-localization-"));
const corpus = hash("test source");
process.env.NAKSHARIX_PRIVATE_LOCALIZATION_PREVIEW_DIR = dir;
process.env.NAKSHARIX_PRIVATE_LOCALIZATION_CORPUS_SHA256 = corpus;
process.env.NODE_ENV = "development";
delete process.env.VERCEL;
delete process.env.VERCEL_ENV;
const entries = {
  ["mobile.shell." + shellId]: [shellText, "Libellé mobile"],
  [accountKey(accountText)]: [accountText, "Compte mobile"],
  ["mobile.shell." + sharedId]: [sharedText, "Choix A"],
  [accountKey(sharedText)]: [sharedText, "Choix B"],
  [accountKey("Retired")]: ["Retired", "Ancien"],
  "mobile.shell.noSuchKey": ["Unknown source", "Ancien"],
  "public.someKey": ["Public only", "Privé"],
};
const pack = { schemaVersion: 1, locale: "fr", corpusSha256: corpus, releaseAuthorized: false,
  status: "LOCAL_UNREVIEWED_DISPLAY", entries };
let received;
const server = createServer(async (request, response) => {
  received = { url: request.url, headers: request.headers, method: request.method };
  const result = GET(new Request("http://127.0.0.1:" + server.address().port + request.url, { headers: request.headers }));
  response.writeHead(result.status, Object.fromEntries(result.headers));
  response.end(await result.text());
});
try {
  await writeFile(path.join(dir, "fr.json"), JSON.stringify(pack));
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  const req = regionalPreviewRequest(true, "fr", origin);
  assert.ok(req);
  for (const value of ["https://example.com", "https://127.0.0.1.evil.test", "http://user:pass@localhost", "http://localhost/foo"])
    assert.equal(regionalPreviewRequest(true, "fr", value), undefined);
  for (const code of ["", "en", "hi", "hinglish", "tcy", "../fr"])
    assert.equal(regionalPreviewRequest(true, code, origin), undefined);
  assert.equal(regionalPreviewRequest(false, "fr", origin), undefined);
  const result = await loadRegionalPreview(req, new AbortController().signal, known);
  assert.equal(result.nativeName, registry.findLanguage("fr").nativeName);
  assert.equal(result.direction, "ltr");
  assert.deepEqual([...result.entries.entries()].sort(), [[shellText, "Libellé mobile"], [accountText, "Compte mobile"]].sort());
  assert.equal(received.method, "GET");
  assert.equal(received.url, "/api/mobile/localization-preview?locale=fr");
  for (const header of ["authorization", "cookie", "referer"]) assert.equal(received.headers[header], undefined);
  const localWeb = await fetch(req.url, { headers: { origin: "http://localhost:8081" } });
  assert.equal(localWeb.headers.get("access-control-allow-origin"), "http://localhost:8081");
  assert.equal(localWeb.headers.get("access-control-allow-credentials"), null);
  assert.match(localWeb.headers.get("cache-control"), /no-store/);
  assert.equal((await fetch(req.url, { headers: { origin: "https://external.example" } })).status, 404);
  assert.equal(GET(new Request(req.url, { headers: { host: "external.example" } })).status, 404);
  for (const suffix of ["?locale=fr&locale=es", "?locale=fr&extra=yes", "?locale=hi", "?locale=tcy", "?locale=zz", "?locale=../fr", "?locale=de"]) {
    assert.equal((await fetch(origin + "/api/mobile/localization-preview" + suffix)).status, 404);
  }
  const rtl = "ar";
  await writeFile(path.join(dir, rtl + ".json"), JSON.stringify({ ...pack, locale: rtl,
    entries: { ["mobile.shell." + shellId]: [shellText, "نموذج"] } }));
  const rtlRequest = regionalPreviewRequest(true, rtl, origin);
  const rtlResult = await loadRegionalPreview(rtlRequest, new AbortController().signal, known);
  const arabic = mobileLanguageDisplay("hi", rtlResult, known);
  assert.equal(arabic.selectedLanguage, rtl);
  assert.equal(arabic.direction, "rtl");
  assert.equal(arabic.formatLocale, "ar");
  assert.equal(arabic.text(shellText), "نموذج");
  assert.equal(arabic.text(sharedText), sharedText);
  const restored = mobileLanguageDisplay("hi", undefined, known);
  assert.equal(restored.selectedLanguage, "hi");
  assert.equal(restored.direction, "ltr");
  assert.equal(restored.formatLocale, "hi-IN");
  assert.equal(restored.text(shellText), known.get(shellText)[1]);
  assert.equal(mobileLanguageDisplay("hinglish", undefined, known).text(shellText), known.get(shellText)[2]);
  const bengali = new Intl.NumberFormat("bn", { useGrouping: false });
  for (const birthDate of ["১৯৯৫-০৮-১২", "१९९५-०८-१२", "1995-08-12"]) {
    assert.deepEqual(computeBirthNumber(normalizeBirthDateDigits(birthDate, bengali)), { dayNumber: 3, lifePath: 8 });
  }
  assert.equal(computeBirthNumber(normalizeBirthDateDigits("১৯৯৫-০২-৩১", bengali)), null);
  await writeFile(path.join(dir, "es.json"), JSON.stringify({ ...pack, locale: "es", entries: { [accountKey("Retired")]: ["Retired", "X"] } }));
  assert.equal(await loadRegionalPreview(regionalPreviewRequest(true, "es", origin), new AbortController().signal, known), undefined);
  process.env.VERCEL_ENV = "preview";
  assert.equal((await fetch(req.url)).status, 404);
  assert.equal(await loadRegionalPreview(req, new AbortController().signal, known), undefined);
  delete process.env.VERCEL_ENV;
  process.env.NODE_ENV = "production";
  assert.equal((await fetch(req.url)).status, 404);
  process.env.NODE_ENV = "development";
  process.env.NAKSHARIX_PRIVATE_LOCALIZATION_CORPUS_SHA256 = hash("changed");
  assert.equal((await fetch(req.url)).status, 404);
  console.log("MOBILE_PRIVATE_LOCALIZATION_PASS");
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await rm(dir, { recursive: true, force: true });
}
