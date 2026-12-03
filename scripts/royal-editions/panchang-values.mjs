// Private Bengali report display. Source names come from panchang-lunar.ts and
// panchang-solar.ts. Bengali calendar usage: https://www.drikpanchang.com/panchang/month-panchang.html?lang=bn
// Karana spelling variants: https://www.adityadrishti.com/bn/karana
import { pathToFileURL } from "node:url";

const termsByField = {
  tithi: {
    Pratipada: "প্রতিপদ", Dwitiya: "দ্বিতীয়া", Tritiya: "তৃতীয়া", Chaturthi: "চতুর্থী",
    Panchami: "পঞ্চমী", Shashthi: "ষষ্ঠী", Saptami: "সপ্তমী", Ashtami: "অষ্টমী",
    Navami: "নবমী", Dashami: "দশমী", Ekadashi: "একাদশী", Dwadashi: "দ্বাদশী",
    Trayodashi: "ত্রয়োদশী", Chaturdashi: "চতুর্দশী", Purnima: "পূর্ণিমা", Amavasya: "অমাবস্যা",
  },
  paksha: { "Shukla Paksha": "শুক্লপক্ষ", "Krishna Paksha": "কৃষ্ণপক্ষ" },
  vaar: {
    Sunday: "রবিবার", Monday: "সোমবার", Tuesday: "মঙ্গলবার", Wednesday: "বুধবার",
    Thursday: "বৃহস্পতিবার", Friday: "শুক্রবার", Saturday: "শনিবার",
  },
  yoga: {
    Vishkambha: "বিষ্কম্ভ", Priti: "প্রীতি", Ayushman: "আয়ুষ্মান", Saubhagya: "সৌভাগ্য",
    Shobhana: "শোভন", Atiganda: "অতিগণ্ড", Sukarma: "সুকর্মা", Dhriti: "ধৃতি", Shoola: "শূল",
    Ganda: "গণ্ড", Vriddhi: "বৃদ্ধি", Dhruva: "ধ্রুব", Vyaghata: "ব্যাঘাত", Harshana: "হর্ষণ",
    Vajra: "বজ্র", Siddhi: "সিদ্ধি", Vyatipata: "ব্যতিপাত", Variyana: "বরীয়ান", Parigha: "পরিঘ",
    Shiva: "শিব", Siddha: "সিদ্ধ", Sadhya: "সাধ্য", Shubha: "শুভ", Shukla: "শুক্ল",
    Brahma: "ব্রহ্মা", Indra: "ইন্দ্র", Vaidhriti: "বৈধৃতি",
  },
  karan: {
    Bava: "বব", Balava: "বালব", Kaulava: "কৌলব", Taitila: "তৈতিল", Garaja: "গর",
    Vanija: "বণিজ", Vishti: "বিষ্টি", Kimstughna: "কিংস্তুঘ্ন", Shakuni: "শকুনি",
    Chatushpada: "চতুষ্পাদ", Naga: "নাগ",
  },
  choghadiya: {
    Udveg: "উদ্বেগ", Chal: "চল", Labh: "লাভ", Amrit: "অমৃত",
    Kaal: "কাল", Shubh: "শুভ", Rog: "রোগ",
  },
};

const values = new Map(Object.values(termsByField).flatMap(group => Object.entries(group)));

export function bengaliPanchangValue(value) {
  return values.get(value);
}

// Run this module directly with --check to compare the English inventory with
// the chart provider. No provider or filesystem access is needed when rendering.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href && process.argv.includes("--check")) {
  const { default: assert } = await import("node:assert/strict");
  const { readFile } = await import("node:fs/promises");
  const { createHash } = await import("node:crypto");
  const directory = new URL("../../lib/astrology/own-engine/", import.meta.url);
  const [lunar, solar] = await Promise.all(["panchang-lunar.ts", "panchang-solar.ts"].map(file => readFile(new URL(file, directory), "utf8")));
  function sourceArray(source, declaration) {
    const match = source.match(new RegExp("const " + declaration + "\\s*=\\s*(\\[[^\\]]+\\])"));
    assert.ok(match, "Missing canonical provider array " + declaration);
    return JSON.parse(match[1]);
  }
  const quoted = source => Array.from(source.matchAll(/"([^"]+)"/g), match => match[1]);
  const fixed = Array.from(lunar.matchAll(/if\s*\(halfTithi[^)]+\)\s*return\s+"([^"]+)"/g), match => match[1]);
  const canonical = {
    tithi: sourceArray(lunar, "tithis"),
    paksha: quoted(lunar.match(/const paksha\s*=[^;]+/)[0]),
    vaar: sourceArray(solar, "weekdays"),
    yoga: sourceArray(lunar, "yogas"),
    karan: [...sourceArray(lunar, "repeatingKaranas"), ...fixed],
    choghadiya: [...sourceArray(solar, "daySequence"), ...sourceArray(solar, "nightSequence")],
  };
  const inventory = Object.fromEntries(Object.entries(canonical).map(([field, words]) => [field, [...new Set(words)].sort()]));
  for (const [field, words] of Object.entries(inventory)) {
    assert.deepEqual(words, Object.keys(termsByField[field]).sort(), field);
    for (const word of words) {
      const translated = bengaliPanchangValue(word);
      assert.match(translated, /^[\p{Script=Bengali}]+$/u, word);
      assert.equal(translated, translated.normalize("NFC"), word);
    }
  }
  for (const unknown of [null, "", "Saturday ", "navami", "Ma", "Mi", "Arjun", "__proto__", "constructor"]) {
    assert.equal(bengaliPanchangValue(unknown), undefined);
  }
  const digest = createHash("sha256").update(JSON.stringify(inventory)).digest("hex");
  assert.equal(digest, "dd98c6639225c4df059e8d299cd9de08ed405e614de38d22dc96f953f531de56", "Canonical Panchang inventory changed");
  console.log("Verified", values.size, "canonical Panchang display values. Source inventory SHA256", digest);
}
