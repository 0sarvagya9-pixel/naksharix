import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module, {createRequire} from "node:module";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";

if (!process.argv[2]) {
  // Give each locale an isolated rate-limit bucket, as separate test processes.
  for (const locale of ["en","hi","hinglish"]) {
    execFileSync(process.execPath,[fileURLToPath(import.meta.url),locale],{stdio:"inherit"});
  }
} else {
  const locale = process.argv[2];
  const require = createRequire(import.meta.url);
  const ts = require("typescript");
  const originalResolve = Module._resolveFilename;
  const originalLoad = Module._load;
  Module._resolveFilename = function(spec,...args) {
    return originalResolve.call(this,spec.startsWith("@/") ? path.resolve(spec.slice(2)) : spec,...args);
  };
  Module._load = function(spec,...args) {
    return spec === "server-only" ? {} : originalLoad.call(this,spec,...args);
  };
  require.extensions[".ts"] = function(module,file) {
    module._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{
      module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true
    }}).outputText,file);
  };
  const {NextRequest} = require("next/server");
  const {GET} = require("@/app/api/mobile/horoscope/route");
  const {POST} = require("@/app/api/horoscope/route");
  const {getHoroscopeOptions,getHoroscopeContent} = require("@/lib/horoscope/content");
  const {validateNativeHoroscope} = require("@/mobile-app/src/native/horoscope-contract");
  for (const {slug} of getHoroscopeOptions("daily")) {
    const overviews = new Set();
    for (const period of ["daily","weekly","monthly"]) {
      const selection = {sign:slug,period,locale,year:2027};
      const url = "http://localhost/api/mobile/horoscope?"+new URLSearchParams({zodiac:slug,period,locale});
      const response = await GET(new NextRequest(url));
      const post = await POST(new NextRequest("http://localhost/api/horoscope",{method:"POST",
        headers:{"Content-Type":"application/json"},body:JSON.stringify({zodiac:slug,period,locale})}));
      assert.equal(response.status,200);
      assert.equal(post.status,200);
      const data = (await response.json()).data;
      const web = (await post.json()).data.horoscope;
      const shared = getHoroscopeContent(period,slug,locale);
      const english = getHoroscopeContent(period,slug);
      assert.equal(response.headers.get("content-language"),locale==="hinglish"?"hi-Latn":locale);
      assert.equal(post.headers.get("content-language"),response.headers.get("content-language"));
      assert.equal(data.contentLocale,locale);
      assert.equal(web.contentLocale,locale);
      assert.ok(validateNativeHoroscope(data,selection));
      assert.equal(data.overview,shared.overview);
      assert.equal(web.content,data.overview);
      assert.deepEqual(web.sections,shared.sections);
      assert.equal(data.luckyNumber,english.luckyNumber);
      assert.ok(shared.luckyTime);
      overviews.add(shared.overview);
      if (locale!=="en") {
        assert.equal(validateNativeHoroscope({...data,contentLocale:"en"},selection),null);
        assert.equal(validateNativeHoroscope({...data,contentLocale:undefined},selection),null);
        for (const field of ["title","overview","subtitle","remedy"]) assert.notEqual(data[field],english[field]);
        for (const [i,section] of data.sections.entries()) {
          assert.notEqual(section.title,english.sections[i].title);
          assert.notEqual(section.body,english.sections[i].body);
          assert.equal(/\p{Script=Devanagari}/u.test(section.body),locale==="hi");
        }
      }
    }
    assert.equal(overviews.size,3);
    const love = getHoroscopeContent("weekly-love",slug,locale);
    assert.equal(love.sections.length,4);
    assert.equal(/\p{Script=Devanagari}/u.test(love.overview),locale==="hi");
  }
  // Conflicting or repeated parameters must not be silently collapsed by Object.fromEntries.
  // Keep this in the real route regression; each locale remains below the 60-request limit.
  for (const query of [
    "zodiac=taurus&zodiac=aries",
    "zodiac=aries&zodiac=aries",
    "zodiac=aries&period=weekly&period=daily",
    "zodiac=aries&locale=hi&locale=en",
    "zodiac=aries&period=yearly&year=2025&year=2027",
    "zodiac=aries&%7Aodiac=taurus",
    "zodiac=aries&locale=&locale=en"
  ]) {
    const response = await GET(new NextRequest("http://localhost/api/mobile/horoscope?"+query));
    assert.equal(response.status, 422, "Duplicate query parameter: "+query);
  }
  console.log(`MOBILE_HOROSCOPE_DUPLICATE_QUERY ${locale}: 7 rejected requests passed`);
  for (const kind of ["numerology-monthly", "chinese-2026"]) {
    const options = getHoroscopeOptions(kind);
    const titles = new Set();
    for (const option of options) {
      const reading = getHoroscopeContent(kind, option.slug, locale);
      const english = getHoroscopeContent(kind, option.slug);
      assert.equal(reading.luckyNumber, english.luckyNumber);
      assert.equal(reading.sections.length, kind === "chinese-2026" ? 5 : 4);
      assert.ok(reading.luckyColor && reading.dos.length === 3 && reading.donts.length === 3);
      assert.ok(reading.title.includes(option.labels[locale]));
      titles.add(reading.title);
      if (locale !== "en") {
        const translated = [reading.title, reading.subtitle, reading.overview, reading.remedy, ...reading.dos, ...reading.donts,
          ...reading.sections.flatMap(section => [section.title, section.body])];
        const original = new Set([english.title, english.subtitle, english.overview, english.remedy, ...english.dos, ...english.donts,
          ...english.sections.flatMap(section => [section.title, section.body])]);
        for (const text of translated) {
          assert.ok(!original.has(text), `English fallback ${kind}/${option.slug}/${locale}`);
          assert.equal(/\p{Script=Devanagari}/u.test(text), locale === "hi");
        }
      }
    }
    assert.equal(titles.size, kind === "chinese-2026" ? 12 : 9);
    assert.deepEqual(getHoroscopeContent(kind, "invalid", locale), getHoroscopeContent(kind, options[0].slug, locale));
  }
  assert.deepEqual(getHoroscopeContent("numerology-monthly", "2.5", locale), getHoroscopeContent("numerology-monthly", "1", locale));
  console.log(`ANIMAL_NUMBER_LOCALIZATION ${locale}: 12 zodiac animals and 9 monthly numbers passed`);
  console.log(`SHORT_HOROSCOPE_LOCALES ${locale}: 36 paired mobile/web responses and 12 weekly-love readings passed`);
}
