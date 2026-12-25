import { test, expect } from "@playwright/test";

// Public synthetic questions exercise the same explanations a reader can open
// from the public guides. A real link click must reach readable page content.
// These tests make no claim about personalized calculations or report fulfilment.
const horoscopeAnswer = "A horoscope can mean an individual's natal chart or a general forecast for a sign. In this guide, Kundli means the natal chart calculated for a person's birth date, local time and place. A daily or weekly sign horoscope describes a broad group and does not recreate that person's ascendant, houses or Dasha. Use a Kundli to understand the individual chart's structure, and read a sign horoscope as a separate, general interpretation.";
const horoscopeHeading = "What does horoscope mean in a birth-chart guide?";
const horoscopeHref = "/learn/kundli-explained#answer-what-does-horoscope-mean-in-a-birth-chart-guide";

const answerJourneys = [
  {
    name: "two birth charts",
    query: "compare both birth charts online",
    href: "/kundli-matching#answer-what-does-online-horoscope-matching-compare",
    heading: "What does online horoscope matching compare?",
    answer: "In this calculator, horoscope matching compares two birth charts using the traditional Ashtakoota method. Enter each person's recorded birth date, local birth time and birthplace, with their permission. The eight-factor total uses the Moon's sign and Nakshatra in those charts; it does not compare two daily Sun-sign forecasts. Check the separate factor scores and the entered details before interpreting the total. If a birth time is unknown, do not invent one to obtain a definite result."
  },
  {
    name: "Panchang and birth-chart comparison",
    query: "panchang versus ashtakoota",
    href: "/kundli-matching#answer-does-a-panchang-replace-the-two-birth-charts",
    heading: "Does a Panchang replace the two birth charts?",
    answer: "A daily Panchang describes calendar conditions for a selected date and place, including Tithi and Nakshatra. Guna Milan instead compares the Moon's position at each person's birth. A printed almanac may contain matching tables, but today's Panchang entry does not supply the two birth positions or a personal compatibility score. Use both sets of recorded birth details in the matching calculator. Choosing a ceremony date is a separate question; the 36-point total does not select a wedding Muhurat."
  },
  {
    name: "ascendant and Guna score",
    query: "ascendant versus ashtakoota",
    href: "/kundli-matching#answer-does-matching-the-lagna-give-the-guna-score",
    heading: "Does matching the Lagna give the Guna score?",
    answer: "Lagna is the ascendant, the zodiac sign rising at the eastern horizon for a time and place. It is different from the Moon sign. This calculator's 36-point Ashtakoota total uses the two Moon signs and birth Nakshatras, so matching two ascendant names alone does not produce that total. A fuller traditional chart discussion may consider Lagna and other factors separately. Keep the recorded birth time and place accurate, and distinguish the eight-factor score from those additional interpretations."
  },
  {
    name: "Janma Patrika terminology",
    query: "kundli matching using janma patrika",
    href: "/kundli-matching#answer-what-is-a-janma-patrika-in-kundli-matching",
    heading: "What is a Janma Patrika in Kundli matching?",
    answer: "In this birth-chart context, Janma Patrika, Janam Kundali and Kundli refer to a chart prepared from birth details. A chart name is not an extra scoring factor. For a comparison, check that each person's record contains the correct date, local time and birthplace, then review the Moon sign and Nakshatra used by the calculator. A name on an invitation or a general daily horoscope cannot replace those inputs. Read the factor breakdown and treat the result as a traditional reference, not a decision about the relationship."
  },
  {
    name: "relationship between chart terms",
    query: "relationship between janam kundali and horoscope",
    href: horoscopeHref,
    heading: horoscopeHeading,
    answer: horoscopeAnswer
  },
  {
    name: "horoscope and natal-chart distinction",
    query: "difference between horoscope and janam kundli",
    href: horoscopeHref,
    heading: horoscopeHeading,
    answer: horoscopeAnswer
  },
  {
    name: "Kundli versus a general horoscope",
    query: "janam kundli versus horoscope",
    href: horoscopeHref,
    heading: horoscopeHeading,
    answer: horoscopeAnswer
  },
  {
    name: "purpose of the birth-chart record",
    query: "role of a janam kundali in vedic astrology",
    href: "/learn/kundli-explained#answer-why-do-vedic-astrology-readings-start-with-a-kundli",
    heading: "Why do Vedic astrology readings start with a Kundli?",
    answer: "In traditional Vedic astrology, a Kundli provides a shared starting record of the birth inputs, planetary positions, signs and houses. A reader uses that record when discussing the ascendant, Moon sign and Dasha, instead of treating a single sign as the whole chart. Start by checking the date, local time, birthplace and calculation settings, then read the main chart terms together. This traditional use of a chart does not make its interpretations certain."
  },
  {
    name: "personalized report explanation",
    query: "Explain a personalized astrology report",
    href: "/blog/personalized-astrology-report-delivery-guide#answer-how-personalized-astrology-reports-work",
    heading: "How personalized astrology reports work",
    answer: "Before ordering a personalized astrology report, check which question it covers. A Kundli report explains one birth chart, while a compatibility report compares two. The description lists what your chosen report includes."
  },
  {
    name: "premium report contents",
    query: "What does the premium kundli report include?",
    href: "/reports/premium-kundli",
    heading: "Premium Personalized Kundli Report",
    answer: "Explore your birth chart, planetary positions, houses, Navamsa and Vimshottari Dasha in one personalized report."
  }
] as const;

test.beforeEach(async ({ page, context, baseURL }) => {
  if (!baseURL) throw new Error("A configured public application base URL is required");
  await context.addCookies([{ name: "naksharix-language", value: "en", url: baseURL }]);
  await page.emulateMedia({ reducedMotion: "reduce" });
});

for (const journey of answerJourneys) {
  test(`public discovery opens the visible explanation: ${journey.name}`, async ({ page, baseURL }) => {
    await page.goto("/search?" + new URLSearchParams({ q: journey.query }));
    const main = page.locator("main");
    await expect(main).toHaveCount(1);
    await expect(main.getByRole("searchbox")).toHaveValue(journey.query);
    const result = main.locator("[data-search-results] > a").first();
    await expect(result).toHaveAttribute("href", journey.href);
    await expect(result).toHaveAttribute("lang", "en");
    await expect(result).toContainText(journey.heading);
    await expect(result.getByText(journey.answer, { exact: true })).toBeVisible();
    await result.scrollIntoViewIfNeeded();
    await expect(result).toBeInViewport();

    // Do not replace the click with goto(), a forced click or an assigned hash.
    await result.click();
    await expect(page).toHaveURL(new URL(journey.href, baseURL!).href);
    await expect(page.locator("main")).toHaveCount(1);
    const heading = main.getByRole("heading", { name: journey.heading, exact: true });
    await expect(heading).toBeVisible();
    const fragment = journey.href.split("#")[1];
    if (fragment) {
      const anchor = main.locator(`[id="${fragment}"]`);
      await expect(anchor).toBeVisible();
      await expect(anchor).toBeInViewport();
    } else {
      await expect(heading).toHaveJSProperty("tagName", "H1");
    }
    const paragraph = main.getByText(journey.answer, { exact: true });
    await expect(paragraph).toHaveCount(1);
    await expect(paragraph).toBeVisible();
    await paragraph.scrollIntoViewIfNeeded();
    await expect(paragraph).toBeInViewport();
  });
}

test("public learning discovery opens all four introductory lessons", async ({ page, baseURL }) => {
  const query = "free Hindu astrology lessons";
  await page.goto("/search?" + new URLSearchParams({ q: query }));
  const main = page.locator("main");
  await expect(main).toHaveCount(1);
  await expect(main.getByRole("searchbox")).toHaveValue(query);
  const result = main.locator("[data-search-results] > a").first();
  await expect(result).toHaveAttribute("href", "/learn");
  await expect(result).toHaveAttribute("lang", "en");
  await expect(result.getByText("Article", { exact: true })).toBeVisible();
  await expect(result).toContainText("Learn Vedic astrology");
  await expect(result.getByText("Start with free lessons on birth charts, Panchang, Nakshatras and Dashas.", { exact: true })).toBeVisible();
  await result.click();
  await expect(page).toHaveURL(new URL("/learn", baseURL!).href);
  await expect(main).toHaveCount(1);
  await expect(main.getByRole("heading", { name: "Understand Vedic Astrology", level: 1, exact: true })).toBeVisible();
  await expect(main.getByText("Four original, introductory lessons to help you understand the vocabulary, calculations and limitations behind common astrology tools. Work through the concepts and try the connected calculators.", { exact: true })).toBeVisible();

  const lessons = [
    ["birth-chart", "How a Janam Kundli is organized", "The birth chart places the traditional twelve houses and the positions of grahas into a structured map for interpretation.", "/learn/kundli-explained"],
    ["panchang", "Reading the Panchang", "Panchang brings together five traditional elements to describe a date and location.", "/panchang"],
    ["nakshatras", "Nakshatras, signs and the Moon", "Nakshatra and rashi are different traditional ways of dividing the sky into interpretive regions.", "/free-calculators/nakshatra-calculator"],
    ["dasha", "Understanding Dasha timelines", "Dasha frameworks organize periods for traditional chart-based reflection.", "/free-calculators/dasha-calculator"]
  ] as const;
  for (const [id, title, summary, href] of lessons) {
    const lesson = main.locator(`article[id="${id}"]`);
    await expect(lesson.getByRole("heading", { name: title, exact: true })).toBeVisible();
    const paragraph = lesson.getByText(summary, { exact: true });
    await paragraph.scrollIntoViewIfNeeded();
    await expect(paragraph).toBeVisible();
    await expect(paragraph).toBeInViewport();
    await expect(lesson.locator(`a[href="${href}"]`)).toBeVisible();
  }
});

test("ambiguous gun wording does not become a personal matching answer", async ({ page }) => {
  const query = "gun match online";
  await page.goto("/search?" + new URLSearchParams({ q: query }));
  const main = page.locator("main");
  await expect(main).toHaveCount(1);
  await expect(main.getByRole("searchbox")).toHaveValue(query);
  await expect(main.locator("[data-search-results] a")).toHaveCount(0);
  await expect(main.getByText("No matching results. Try another word, a product name or a broader topic.", { exact: true })).toBeVisible();
});
