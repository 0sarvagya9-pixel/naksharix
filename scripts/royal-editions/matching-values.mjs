// Bengali display values for the canonical classes in lib/matching/kundli-matching.ts.
// Signs, grahas, and nakshatras use the selected Royal edition's existing term catalog.
const factorClasses = new Map(Object.entries({
  varna: { Brahmin: "ব্রাহ্মণ", Kshatriya: "ক্ষত্রিয়", Vaishya: "বৈশ্য", Shudra: "শূদ্র" },
  vashya: { Chatushpada: "চতুষ্পদ", Manav: "মানব", Jalachara: "জলচর", Vanachara: "বনচর", Keeta: "কীট" },
  gana: { Deva: "দেব", Manushya: "মনুষ্য", Rakshasa: "রাক্ষস" },
  nadi: { Adi: "আদি", Madhya: "মধ্য", Antya: "অন্ত্য" },
  yoni: { Horse: "ঘোড়া", Elephant: "হাতি", Sheep: "ভেড়া", Serpent: "সাপ", Dog: "কুকুর", Cat: "বিড়াল", Rat: "ইঁদুর", Cow: "গরু", Buffalo: "মহিষ", Tiger: "বাঘ", Deer: "হরিণ", Monkey: "বানর", Mongoose: "বেজি", Lion: "সিংহ" },
}).map(([factor, classes]) => [factor, new Map(Object.entries(classes))]));

function displayValue(factor, side, term) {
  const kind = factor.kootKey;
  const key = factor[side + "Key"];
  const original = factor[side + "Value"];
  const details = factor.details ?? {};
  const classText = factorClasses.get(kind)?.get(key);
  let expected = key;
  let translated = classText;
  if (kind === "tara" || kind === "yoni") {
    const star = kind === "tara" ? key : details[side + "Nakshatra"];
    const index = details[side + "Index"];
    if (!Number.isInteger(index) || index < 1 || index > 27 || typeof star !== "string") {
      throw Error("Invalid matching nakshatra reference: " + kind);
    }
    expected = `${star} (${index})`;
    translated = `${term(star)} (${index})`;
    if (kind === "yoni") {
      if (!classText) throw Error("Unknown matching yoni: " + key);
      expected += " - " + key;
      translated += " - " + classText;
    }
  } else if (kind === "grahaMaitri") {
    const lord = details[side + "Lord"];
    expected = `${key} - ${lord}`;
    translated = `${term(key)} - ${term(lord)}`;
  } else if (kind === "bhakoot") {
    translated = term(key);
  }
  if (expected !== original || typeof translated !== "string" || /[A-Za-z]/u.test(translated)) {
    throw Error("Unresolved matching display value: " + kind + " / " + original);
  }
  return translated;
}

// Run on the completed provider result, exclusively in the staged Bengali renderer.
export function localizeMatchingValues(report, term) {
  const ashtakoot = report.gunaMilan.ashtakoot.map(factor => factor.available ? {
    ...factor,
    brideValue: displayValue(factor, "bride", term),
    groomValue: displayValue(factor, "groom", term),
  } : factor);
  return { ...report, gunaMilan: { ...report.gunaMilan, ashtakoot } };
}
