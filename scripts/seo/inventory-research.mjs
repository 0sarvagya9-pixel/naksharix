/** Semantic entities and search phrases derived from existing NAKSHARIX engines and pages. */

export function reachableVargaSigns(chart, coordinates) {
  // The finest equal divisions are half a degree (D60). This quarter-degree
  // sampling crosses every equal sector and each wider unequal D30 span.
  const witnesses = new Map();
  for (let step = 0; step < 1440; step++) {
    const longitude = (step + 0.5) / 4;
    const { signIndex } = coordinates(chart, longitude);
    if (!Number.isInteger(signIndex) || signIndex < 0 || signIndex >= 12) {
      throw new Error(`Invalid Varga sign reachability: ${chart}`);
    }
    if (!witnesses.has(signIndex)) witnesses.set(signIndex, longitude);
  }
  return [...witnesses].sort(([a], [b]) => a - b);
}

export function nakshatraPairs(nakshatras) {
  const names = nakshatras.map(item => item.name);
  if (new Set(names).size !== names.length) throw new Error("Nakshatra matching references must be unique");
  return nakshatras.flatMap((first, index) => nakshatras.slice(index).map(second => [first, second]));
}

export function addEngineConcepts({
  addTopic, addCandidate, topics, slug, zodiacOptions, planetIds, CLASSICAL_VARGA_KEYS, classicalVargaCoordinates,
  vargaPartitionFile, matchingEngineFile, nakshatraRefs, source, data, literalArray, staticRoutes
}) {
  const scenario = "computed_scenario";
  for (const chart of CLASSICAL_VARGA_KEYS) {
    for (const [signIndex, witnessLongitude] of reachableVargaSigns(chart, classicalVargaCoordinates)) {
      const sign = zodiacOptions[signIndex];
      if (!sign) throw new Error(`Unmapped Varga output sign ${signIndex}`);
      for (const [planet, graha] of planetIds) {
        const parent = `varga:${slug(chart)}:${slug(planet)}`;
        const chartTopic = topics.get(parent);
        addTopic(`${parent}:sign-${sign.slug}`, "varga-sign-placement",
          `${planet} in ${sign.value} in ${chart}`, vargaPartitionFile, {
            parent, availability: chartTopic.availability,
            attributes: { inventoryClass: scenario, graha, sign: `rashi:${sign.slug}`, chart, signIndex, witnessLongitude }
          });
      }
    }
  }

  for (const ref of nakshatraRefs) {
    const topic = topics.get(`nakshatra:${slug(ref.name)}`);
    if (!topic || !planetIds.has(ref.lord)) throw new Error(`Unresolved matching reference: ${ref.name}`);
    topic.attributes = { ...topic.attributes, ruler: planetIds.get(ref.lord), gana: ref.gana, nadi: ref.nadi, yoni: ref.yoni };
    addCandidate(topic, "hi", ref.hindi, "canonical", "informational", matchingEngineFile);
    for (const alias of ref.aliases ?? []) addCandidate(topic, "en", alias, "alternate_spelling", "informational", matchingEngineFile);
  }
  for (const [first, second] of nakshatraPairs(nakshatraRefs)) {
    addTopic(`nakshatra-match:${slug(first.name)}:${slug(second.name)}`, "nakshatra-comparison", `Compare ${first.name} and ${second.name}`,
      matchingEngineFile, {
        parent: "page:kundli-matching",
        attributes: {
          inventoryClass: scenario,
          nakshatras: [first, second].map(ref => `nakshatra:${slug(ref.name)}`),
          scope: "Nakshatra comparison reference; complete Guna Milan depends on both charts and participant roles."
        }
      });
  }
  for (const [first, second] of nakshatraPairs(zodiacOptions.map(item => ({ name: item.value, slug: item.slug })))) {
    addTopic(`moon-sign-match:${first.slug}:${second.slug}`, "moon-sign-comparison",
      `Compare ${first.name} and ${second.name} Moon signs in Kundli Milan`, matchingEngineFile, {
        parent: "page:kundli-matching",
        attributes: {
          inventoryClass: scenario, moonSigns: [first, second].map(sign => `rashi:${sign.slug}`),
          scope: "Moon-sign comparison only; exact degrees and the other factors need both birth charts."
        }
      });
  }

  // Only named project engine methods; no arbitrary permutations of
  // planets, years, cities, or a claim of verified chart results.
  const methods = [
    ["shadbala", "Shadbala planetary strength", "lib/astrology/strength/shadbala.ts", "getShadbalaFoundationStatus"],
    ["ashtakavarga", "Ashtakavarga planetary strength", "lib/astrology/strength/ashtakvarga.ts", "getAshtakvargaFoundationStatus"],
    ["panch-mahapurusha", "Pancha Mahapurusha Yoga", "lib/astrology/strength/traditional-patterns.ts", "DIGNITY"],
    ["aayana", "Ayana Bala", "lib/astrology/strength/temporal-components.ts", "classicalAyanaBase"],
    ["paksha-bala", "Paksha Bala", "lib/astrology/strength/temporal-components.ts", "classicalPaksha"],
    ["natonnata", "Natonnata Bala", "lib/astrology/strength/temporal-components.ts", "classicalNatonnata"],
    ["cheshta", "Cheshta Bala", "lib/astrology/strength/temporal-components.ts", "classicalCheshtaFromMeanTrue"],
    ["saptavargaja", "Saptavargaja Bala", "lib/astrology/strength/classical-components.ts", "calculateSaptavargajaEvidence"],
    ["bhava-bala", "Bhava Bala", "lib/astrology/strength/classical-components.ts", "directionalVirupas"],
    ["chalit", "Bhava Chalit", "lib/astrology/core-calculations.ts", "calculateChalitChart"],
  ];
  for (const [suffix, label, evidence, symbol] of methods) {
    if (!source(evidence).includes(symbol)) throw new Error(`Unresolved domain evidence: ${label}`);
    addTopic(`astrology-method:${suffix}`, "astrology-method", label, evidence,
      { parent: "guide:kundli-explained", availability: "held", attributes: { symbol } });
  }

  const ashtakavargaFile = "lib/astrology/strength/ashtakvarga.ts";
  const ashtakavarga = data(ashtakavargaFile);
  const probePlanets = literalArray("lib/astrology/strength/strength-total.ts", "GRAHAS").map((planet, index) =>
    ({ planet, sign: zodiacOptions[index].value }));
  const probe = ashtakavarga.calculateInternalAshtakvarga(probePlanets, "Aries");
  if (probe.publicEnabled || probe.sarva.length !== zodiacOptions.length || probe.checksums.Sarva !== 337) {
    throw new Error("Unexpected internal Ashtakavarga evidence scope");
  }
  for (const score of probe.scores) for (const [index, sign] of zodiacOptions.entries()) {
    if (!Number.isInteger(score.bhinna[index])) throw new Error("Missing Ashtakavarga Bhinna sign row");
    addTopic(`ashtakavarga:bhinna:${slug(score.planet)}:${sign.slug}`, "bhinna-sign-distribution",
      `${score.planet} Bhinna Ashtakavarga in ${sign.value}`, ashtakavargaFile, {
        parent: "astrology-method:ashtakavarga", availability: "held",
        attributes: { inventoryClass: scenario, graha: planetIds.get(score.planet), sign: `rashi:${sign.slug}`, method: probe.method }
      });
  }
  for (const sign of zodiacOptions) {
    addTopic(`ashtakavarga:sarva:${sign.slug}`, "sarva-sign-distribution", `Sarva Ashtakavarga in ${sign.value}`, ashtakavargaFile, {
      parent: "astrology-method:ashtakavarga", availability: "held",
      attributes: { inventoryClass: scenario, sign: `rashi:${sign.slug}`, method: probe.method }
    });
  }

  const annualRulesFile = "lib/horoscope/annual-rules.ts";
  const annualRules = data(annualRulesFile);
  for (const route of staticRoutes) {
    const match = /^\/yearly-horoscope-(20\d{2})$/.exec(route);
    if (!match) continue;
    const year = Number(match[1]);
    const page = `app${route}/page.tsx`;
    if (!source(page).includes(`getAnnualSnapshots(${year})`)) continue;
    for (const sign of zodiacOptions) for (const date of annualRules.annualSampleDates(year)) {
      addTopic(`yearly-guide:${year}:${sign.slug}:${date.slice(5, 7)}`, "annual-guide-month",
        `${sign.value} guide — ${annualRules.annualMonthLabel(date, "en")}`, annualRulesFile, {
          parent: `page:yearly-horoscope-${year}`, availability: "reference",
          attributes: { inventoryClass: scenario, sign: `rashi:${sign.slug}`, sampleDate: date, guidePath: route }
        });
    }
  }
}

const voiceQuestion = /^(?:what|when|where|why|how|can|could|do|does|did|is|are|should)\b/i;
const naturalPhrase = text => text.trim().split(/\s+/u).length >= 3 && text.length <= 180;
const normalize = text => text.normalize("NFKC").toLowerCase().replace(/[\p{P}\s]+/gu, " ").trim();

export function addEditorialCandidates({
  addTopic, addCandidate, topics, source, pageTopic, blogPosts, blogFile, visibleHeadings, staticRoutes,
  seasonal, seasonalFile, seasonalCopyFile, brandAnswers
}) {
  for (const { slug: post, tags, sections } of blogPosts) {
    const topic = topics.get(`article:${post}`);
    for (const tag of tags) addCandidate(topic, "en", tag, "related", "informational", blogFile);
    for (const { heading } of sections) {
      if (heading.endsWith("?") || !naturalPhrase(heading) || !/^(?:how|why|what|when|where)\b/i.test(heading)) continue;
      addCandidate(topic, "en", heading, "intent_phrase", "conversational", blogFile);
    }
  }

  for (const route of staticRoutes) {
    if (/^\/(?:hi(?:\/|$)|free-calculators\/|panchang$|shubh-muhurat$|tarot$|transits$)/.test(route)) {
      const topic = topics.get(pageTopic(route)) ?? [...topics.values()].find(entry => Object.values(entry.targets).includes(route));
      if (!topic) continue;
      const locale = route.startsWith("/hi") ? "hi" : "en";
      const file = `app${route}/page.tsx`;
      const seen = new Set();
      for (const { phrase, sourceSpelling } of visibleHeadings(file)) {
        const normalized = normalize(phrase);
        if (!naturalPhrase(phrase) || seen.has(normalized) || !phrase.endsWith("?")) continue;
        seen.add(normalized);
        addCandidate(topic, locale, phrase, "question", voiceQuestion.test(phrase) ? "voice" : "conversational", file, sourceSpelling);
      }
    }
  }

  const about = topics.get("page:about");
  for (const [locale, answers] of Object.entries(brandAnswers)) {
    for (const { question } of answers) {
      addCandidate(about, locale, question, "question", "conversational", "lib/seo-brand.ts");
    }
  }

  const hindiForecastFile = "app/hi/aaj-ka-rashifal/page.tsx";
  const hindiForecast = addTopic("page:hi:aaj-ka-rashifal", "hindi-horoscope-guide", "आज का राशिफल", hindiForecastFile, {
    parent: "page:daily-horoscope", availability: "indexed_source", targets: { hi: "/hi/aaj-ka-rashifal" }
  });
  for (const text of ["आज का राशिफल", "दैनिक राशिफल हिंदी", "आज का सामान्य राशिफल"]) {
    if (!source(hindiForecastFile).includes(text)) throw new Error(`Hindi horoscope source phrase no longer exists: ${text}`);
    addCandidate(hindiForecast, "hi", text, "intent_phrase");
  }

  const kumbh = topics.get("page:kumbh-mela-2027");
  for (const entry of seasonal.kumbhGuideDates) {
    if (!/^20\d{2}-\d{2}-\d{2}$/.test(entry.date)) throw new Error("Invalid published Kumbh observance date");
    const existing = [...topics.values()].find(topic => topic.kind === "kumbh-event" && topic.attributes.date === entry.date);
    const metadata = { localDate: entry.date, locality: entry.placeEn, localityHindi: entry.placeHi, reference: seasonal.seasonalSources.kumbhCalendar };
    if (existing) {
      existing.attributes = { ...existing.attributes, ...metadata };
    } else {
      addTopic(`kumbh-schedule:${entry.date}`, "kumbh-calendar-observance", entry.en, seasonalFile,
        { parent: kumbh.id, attributes: metadata });
    }
    const year = entry.date.slice(0, 4);
    addCandidate(kumbh, "en", `${entry.placeEn} Kumbh Mela ${year} ${entry.en.split(" — ")[0]}`,
      "intent_phrase", "regional", seasonalFile);
    addCandidate(kumbh, "hi", `${entry.placeHi} कुंभ मेला ${year} ${entry.hi.split(" — ")[0]}`,
      "intent_phrase", "regional", seasonalFile);
  }

  const sourcedPhrases = [
    ["page:free-kundli", "en", "Free Janam Kundli online", "informational", "lib/growth-pages.ts", "How can I make a free Janam Kundli online?"],
    ["page:kundli-matching", "en", "36-point Ashtakoota Guna Milan", "informational", "lib/growth-pages.ts", "36-point Ashtakoota Guna Milan"],
    ["page:free-calculators:lo-shu-grid-calculator", "en", "Lo Shu grid missing and repeated digits", "informational", "app/free-calculators/lo-shu-grid-calculator/page.tsx", "present, missing and repeated digits"],
    ["page:free-calculators:dasha-calculator", "en", "Mahadasha and Antardasha calculator", "informational", "app/free-calculators/dasha-calculator/page.tsx", "Mahadasha and Antardasha timelines"],
    ["article:lagna-vs-rashi", "en", "Difference between Lagna and Rashi", "informational", blogFile, "Lagna vs Rashi: Two Common Birth-Chart Terms Explained"],
    ["article:panchang-five-elements", "en", "Five elements of Panchang", "informational", blogFile, "Five Elements of Panchang"],
    ["page:kumbh-mela-2027", "en", "Nashik and Trimbakeshwar Amrut Snan dates", "regional", seasonalCopyFile, "separate September dates in Nashik and Trimbakeshwar"],
    ["page:festival-calendar", "en", "Hindu festival and vrat dates by local sunrise", "seasonal", seasonalCopyFile, "local sunrise for your city"],
    ["page:grahan-2027", "hi", "भारत में 2027 का आंशिक सूर्य ग्रहण", "regional", seasonalFile, "भारत में आंशिक सूर्य ग्रहण"],
  ];
  for (const [id, locale, phrase, intent, evidence, exactPassage] of sourcedPhrases) {
    const topic = topics.get(id);
    if (!topic || !source(evidence).includes(exactPassage) || !topic.targets[locale]) {
      throw new Error(`Editorial phrase has no matching source passage and locale route: ${id}`);
    }
    addCandidate(topic, locale, phrase, "intent_phrase", intent, evidence);
  }
}
