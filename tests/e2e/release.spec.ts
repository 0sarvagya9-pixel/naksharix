import { expect, test, type Page } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const zodiacSigns = ["aries", "taurus", "gemini", "cancer", "leo", "virgo", "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces"];
const calculatorSlugs = [
  "bhakoot-calculator",
  "dasha-calculator",
  "destiny-number-calculator",
  "guna-milan-calculator",
  "lagna-calculator",
  "lo-shu-grid-calculator",
  "manglik-calculator",
  "marriage-suitability-calculator",
  "mobile-number-calculator",
  "moon-sign-calculator",
  "nadi-dosha-calculator",
  "nakshatra-calculator",
  "name-number-calculator",
  "personality-number-calculator",
  "vehicle-number-calculator",
  "yoga-calculator"
];

function absolute(pathname: string) {
  return new URL(pathname, baseURL).toString();
}

async function installRuntimeErrorGuard(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (/Failed to load resource:.*401 \(Unauthorized\)/i.test(text)) return;
    if (/Failed to fetch RSC payload for .* Falling back to browser navigation\. Error/i.test(text)) return;
    errors.push(text);
  });
  return errors;
}

async function expectNoHorizontalOverflow(page: Page) {
  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth
  }));
  const overflowNodes = await page.evaluate(() =>
    [...document.querySelectorAll("body *")]
      .filter(el => { const r=el.getBoundingClientRect();return r.right>document.documentElement.clientWidth+2 && r.width>0; })
      .slice(0,8).map(el=>({tag:el.tagName,classes:String(el.className).slice(0,140),right:Math.round(el.getBoundingClientRect().right)})));
  expect(dimensions.documentWidth, JSON.stringify({dimensions,overflowNodes})).toBeLessThanOrEqual(dimensions.viewport + 2);
  expect(dimensions.bodyWidth, JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport + 2);
}

async function expectNamedInteractiveControls(page: Page) {
  const unnamed = await page.locator("button:visible, a:visible").evaluateAll((elements) => elements
    .filter((element) => {
      const aria = element.getAttribute("aria-label")?.trim();
      const title = element.getAttribute("title")?.trim();
      const text = element.textContent?.trim();
      const imageAlt = element.querySelector("img")?.getAttribute("alt")?.trim();
      return !aria && !title && !text && !imageAlt;
    })
    .map((element) => element.outerHTML.slice(0, 240)));
  expect(unnamed, unnamed.join("\n")).toEqual([]);
}

test.describe("Naksharix release browser QA", () => {
  test("core public pages render without runtime errors", async ({ context }) => {
    const paths = [
      "/",
      "/about",
      "/contact",
      "/faq",
      "/kundli",
      "/panchang",
      "/numerology",
      "/tarot",
      "/free-calculators",
      "/horoscope",
      "/consultation",
      "/pricing",
      "/shop",
      "/ai-astrologer"
    ];

    for (const pathname of paths) {
      // Isolate each hard navigation: WebKit can report cancelled Next.js RSC prefetches
      // from the departing document as console errors during the next page load.
      // Keep the runtime-error guard strict on each newly opened page.
      const page = await context.newPage();
      try {
        const runtimeErrors = await installRuntimeErrorGuard(page);
        const response = await page.goto(absolute(pathname), { waitUntil: "domcontentloaded" });
        expect(response?.status(), pathname).toBeLessThan(400);
        await expect(page.locator("body")).toBeVisible();
        await expect(page.locator("h1").first(), pathname).toBeVisible();
        await expectNoHorizontalOverflow(page);
        await expectNamedInteractiveControls(page);
        expect(runtimeErrors, `${pathname}: ${runtimeErrors.join("\n")}`).toEqual([]);
      } finally {
        await page.close();
      }
    }
  });

  test("all zodiac, horoscope, calculator, and legal route families respond", async ({ request }) => {
    const paths = [
      ...zodiacSigns.flatMap((sign) => [
        `/horoscope/${sign}`,
        `/horoscope/${sign}/today`,
        `/yearly-horoscope-2026/${sign}`,
        `/zodiac/${sign}`
      ]),
      ...calculatorSlugs.map((slug) => `/free-calculators/${slug}`),
      "/about",
      "/contact",
      "/faq",
      "/privacy-policy",
      "/terms-and-conditions",
      "/refund-policy",
      "/delivery-policy",
      "/disclaimer",
      "/daily-horoscope",
      "/weekly-horoscope",
      "/yearly-horoscope"
    ];

    for (const pathname of paths) {
      const response = await request.get(absolute(pathname), { maxRedirects: 0 });
      expect(response.status(), pathname).toBeLessThan(400);
    }
  });

  for (const viewport of [
    { width: 320, height: 800 },
    { width: 375, height: 812 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
    { width: 1920, height: 1080 }
  ]) {
    test(`homepage and pricing fit ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      for (const pathname of ["/", "/pricing"]) {
        await page.goto(absolute(pathname), { waitUntil: "domcontentloaded" });
        await expectNoHorizontalOverflow(page);
      }
    });
  }

  test("legacy AI routes permanently resolve to the AI page", async ({ page }) => {
    for (const pathname of ["/talk-to-kundli", "/chatbot"]) {
      const response = await page.goto(absolute(pathname), { waitUntil: "domcontentloaded" });
      expect(response?.status(), pathname).toBe(200);
      await expect(page).toHaveURL(/\/ai-astrologer$/);
      await expect(page.getByRole("heading", { level: 1, name: /AI Astrologer/i })).toBeVisible();
      await expect(page.locator("textarea, input[placeholder*='AI' i]")).toHaveCount(0);
    }
  });

  test("AI remains noindex while Shop and consultation are indexable when the AI flag is off", async ({ page }) => {
    await page.goto(absolute("/ai-astrologer"), { waitUntil: "domcontentloaded" });
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/i);

    for (const pathname of ["/shop", "/consultation"]) {
      await page.goto(absolute(pathname), { waitUntil: "domcontentloaded" });
      const robots = page.locator('meta[name="robots"]');
      if (await robots.count()) await expect(robots).not.toHaveAttribute("content", /noindex/i);
    }
  });

  test("Shop catalogue is searchable and offers a real cart", async ({ page }) => {
    await page.goto(absolute("/shop"), { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1, name: /Naksharix Spiritual Catalogue/i })).toBeVisible();
    await page.getByPlaceholder("Search products...").fill("Shri Yantra");
    await expect(page.getByRole("heading", { level: 2, name: "Shri Yantra" })).toBeVisible();
    await expect(page.locator('img[alt*="Yantra"]').first()).toBeVisible();
    await expect(page.getByText(/Catalogue illustrations show the design/).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Shri Yantra", exact: true }).locator("xpath=ancestor::article[@data-product-id][1]").getByRole("button", { name: "Add to cart" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Buy Now|Pay with Razorpay/i })).toHaveCount(0);
  });

  test("Shop cart preserves SKU and requires sign-in before order checkout", async ({ page }) => {
    await page.goto(absolute("/shop"), { waitUntil: "domcontentloaded" });
    await page.getByPlaceholder("Search products...").fill("Shri Yantra");
    await expect(page.getByRole("heading", { name: "Shri Yantra", exact: true })).toBeVisible();
    await page.getByRole("heading", { name: "Shri Yantra", exact: true }).locator("xpath=ancestor::article[@data-product-id][1]").getByRole("button", { name: "Add to cart" }).click();
    await page.getByRole("link", { name: "View cart" }).first().click();
    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.getByRole("heading", { name: "Shopping cart" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Shri Yantra", exact: true })).toBeVisible();
    await expect(page.getByText("Total payable")).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign in and continue" })).toBeVisible();
    await page.getByRole("link", { name: "Sign in and continue" }).click();
    await expect(page).toHaveURL(/\/login\?redirectTo=%2Fcart/);
  });

  test("Puja calendar clearly pauses enquiry and sends visitors to service status", async ({ page }) => {
    await page.goto(absolute("/puja-calendar"), { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Upcoming Puja Calendar" })).toBeVisible();
    await expect(page.getByText(/New Naksharix Puja bookings and online Puja payments are currently paused/)).toBeVisible();
    const status = page.getByRole("link", { name: "Puja bookings currently paused" }).first();
    await expect(status).toHaveAttribute("href", "/pujas");
    await status.click();
    await expect(page).toHaveURL(/\/pujas$/);
    await expect(page.getByRole("heading", { level: 1, name: /पूजा सेवाएँ/ })).toBeVisible();
  });
  test("premium homepage shows credited real catalogue reference photography and ritual cards", async ({ page }) => {
    await page.goto(absolute("/"), { waitUntil: "domcontentloaded" });
    await expect(page.getByText("5 Mukhi Rudraksha", { exact: true })).toBeVisible();
    await expect(page.getByText("Rudrabhishek", { exact: true })).toBeVisible();
    await expect(page.locator('img[alt*="Panchamukhi Rudraksha"]').first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Explore Puja directory" }).first()).toBeVisible();
  });

  test("Puja booking pause has no purchase or enquiry controls on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(absolute("/pujas"), { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1, name: /पूजा सेवाएँ/ })).toBeVisible();
    await expect(page.getByText("Coming Soon", { exact: true })).toBeVisible();
    await expect(page.locator("#puja-directory")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Enquire", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Checkout|Book Now|Pay/i })).toHaveCount(0);
  });
  test("Puja legacy enquiry links safely redirect to paused service notice", async ({ page }) => {
    await page.goto(absolute("/puja-enquiry"), { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/pujas$/);
    await expect(page.getByRole("heading", { level: 1, name: /पूजा सेवाएँ/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /पुरानी बुकिंग देखें/i })).toHaveAttribute("href", "/puja-bookings");
  });
  test("individual Puja details cannot bypass the Coming Soon pause", async ({ page }) => {
    await page.goto(absolute("/pujas/rudrabhishek"), { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/pujas$/);
    await expect(page.getByRole("heading", { level: 1, name: /पूजा सेवाएँ/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Checkout|Book Now|Pay/i })).toHaveCount(0);
  });
  test("Shop product detail retains truthful photography disclosure and safe cart CTA", async ({ page }) => {
    await page.goto(absolute("/shop/shri-yantra"), { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Shri Yantra" })).toBeVisible();
    await expect(page.getByText(/Sample photo\. The item supplied may vary/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Add to cart" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Share Shri Yantra on WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=/);
    await expect(page.getByRole("button", { name: "Copy product link" })).toBeVisible();
    await expect(page.locator("#shop-breadcrumb-shri-yantra")).toHaveCount(1);
    // The test seed has a Wikimedia reference, not a seller-supplied SKU image.
    await expect(page.locator("#shop-product-shri-yantra")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Buy Now|Pay with Razorpay/i })).toHaveCount(0);
  });

  test("AI readiness endpoint exposes no secret details", async ({ request }) => {
    const response = await request.get(absolute("/api/ai/status"));
    expect(response.status()).toBe(200);
    const json = await response.json();
    expect(json).toEqual({ data: { enabled: false, ready: false } });
    expect(JSON.stringify(json)).not.toMatch(/key|secret|model/i);
  });

  test("readiness reports the deployment target consistently with release metadata", async ({ request }) => {
    const [release, readiness] = await Promise.all([
      request.get(absolute("/api/release")),
      request.get(absolute("/api/ops/readiness"))
    ]);
    expect(release.status()).toBe(200);
    expect(readiness.status()).toBe(200);
    const [{ data: releaseData }, { data: readinessData }] = await Promise.all([
      release.json(), readiness.json()
    ]);
    expect(readinessData.environment).toBe(releaseData.environment);
    expect(["preview", "production", "development", "test"]).toContain(readinessData.environment);
    expect(["market_priced_unpaid_order_requests","razorpay_shop_checkout"]).toContain(readinessData.capabilities.shopMode);
  });

  test("all fifteen premium report cards display fixed verified checkout prices", async ({ page }) => {
    await page.goto(absolute("/reports"), { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1, name: "Premium Astrology Reports" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Validate details INR [0-9,]+$/ })).toHaveCount(15);
    await expect(page.getByText("Fee confirmation required")).toHaveCount(0);
    await expect(page.getByText("Compare 15 personalized report topics")).toBeVisible();
    let orderRequests = 0;
    await page.route("**/api/payments/razorpay/order", async route => { orderRequests++; await route.abort(); });
    const babyCard=page.locator("#report-catalogue > *").filter({has:page.locator('a[href="/reports/baby-name-report"]')});
    await expect(babyCard).toHaveCount(1);
    await babyCard.getByRole("button", { name: "Validate details INR 399" }).click();
    await expect(page).toHaveURL(/\/login\?/);
    const loginUrl=new URL(page.url());
    expect(loginUrl.pathname).toBe("/login");
    expect(loginUrl.searchParams.get("redirectTo")).toBe("/report-request/new?reportSlug=baby-name-report&prepare=1");
    await expect(page.getByRole("heading", { name: "Sign in to Naksharix" })).toBeVisible();
    expect(orderRequests).toBe(0);
  });

  test("pricing exposes only active services", async ({ page }) => {
    await page.goto(absolute("/pricing"), { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1, name: "Services and Pricing" })).toBeVisible();
    await expect(page.getByText("Premium Digital Reports", { exact: true })).toBeVisible();
    await expect(page.getByText("Astrologer Consultations", { exact: true })).toBeVisible();
    await expect(page.getByText(/INR 499\/mo|INR 1499\/mo|Subscribe to Premium|Subscribe to VIP/i)).toHaveCount(0);
  });


  test("public report discovery is optional, priced and linked to matching detail pages", async ({ page }) => {
    await page.goto(absolute("/tarot"), { waitUntil: "domcontentloaded" });
    const discovery=page.locator('section[aria-labelledby="relevant-report-discovery-heading"]');
    await expect(discovery).toBeVisible();
    await expect(discovery.getByText("INR 499",{exact:true})).toBeVisible();
    await expect(discovery.getByText("INR 599",{exact:true})).toBeVisible();
    await expect(discovery.locator('a[href="/reports/love-report"]')).toBeVisible();
    await expect(discovery.locator('a[href="/reports/career-report"]')).toBeVisible();
    await expect(discovery.getByRole("button")).toHaveCount(0);
    await page.goto(absolute("/numerology"), {waitUntil:"domcontentloaded"});
    const num=page.locator('section[aria-labelledby="relevant-report-discovery-heading"]');
    await expect(num.getByText("INR 399",{exact:true})).toBeVisible();
    await expect(num.locator('a[href="/reports/numerology-lo-shu-report"]')).toBeVisible();
    await page.goto(absolute("/reports/love-report"), {waitUntil:"domcontentloaded"});
    const share=page.getByRole("region",{name:"Share this report"});
    await expect(share.getByRole("link",{name:/Share .* on WhatsApp/})).toBeVisible();
    const shareUrl=new URL((await share.getByRole("link",{name:/Share .* on WhatsApp/}).getAttribute("href"))!);
    expect(shareUrl.hostname).toBe("wa.me");
    const sharedText=shareUrl.searchParams.get("text") ?? "";
    expect(sharedText).toContain("/reports/love-report");
    expect(sharedText).not.toMatch(/orderId=|paymentId=|birthDate=|email=/i);
  });

  test("partnership page links current priced reports and preserves private enquiry authentication", async ({ page, request }) => {
    await page.goto(absolute("/partnerships"), { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1, name: "Explore a partnership with Naksharix" })).toBeVisible();
    const cards = page.locator('section[aria-labelledby="partner-report-heading"] article');
    await expect(cards).toHaveCount(3);
    for (const slug of ["premium-kundli", "couple-kundli", "numerology-lo-shu-report"]) {
      await expect(cards.locator('a[href="/reports/'+slug+'"]')).toBeVisible();
    }
    await expect(cards.getByText(/one-time report fee/)).toHaveCount(3);
    await expect(page.getByText("No purchase is needed to enquire.",{exact:false})).toBeVisible();
    const link = page.getByRole("link", { name: "Send a private collaboration enquiry" });
    await expect(link).toHaveAttribute("href","/support?topic=partnership");
    await link.click();
    await expect(page).toHaveURL(/\/login\?redirectTo=%2Fsupport%3Ftopic%3Dpartnership$/i);
    // Read-only GET only: close the HTTP socket, and recover at most once from
    // ECONNRESET. HTTP status failures are never retried or ignored.
    const privateResponse = await request.get(absolute("/api/support/tickets"), {maxRedirects:0,maxRetries:1,headers:{connection:"close"}});
    expect(privateResponse.status()).toBe(401);
    expect((await privateResponse.json()).error).toBe("Unauthenticated");
  });

  test("security headers are present on public pages", async ({ request }) => {
    const response = await request.get(absolute("/"));
    const headers = response.headers();
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["strict-transport-security"]).toContain("max-age=63072000");
  });

  test("desktop theme and language controls work", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(absolute("/"), { waitUntil: "domcontentloaded" });

    const themeButton = page.getByRole("button", { name: "Toggle dark and light mode" });
    await expect(themeButton).toBeVisible();
    await expect(themeButton).toBeEnabled();
    const before = await page.locator("html").evaluate((element) => element.classList.contains("dark"));
    await themeButton.click();
    const after = await page.locator("html").evaluate((element) => element.classList.contains("dark"));
    expect(after).not.toBe(before);

    const languageButton = page.getByRole("button", { name: "Language" });
    await languageButton.click();
    await page.getByRole("option", { name: /Hinglish/i }).click();
    await expect(languageButton).toHaveText("HIN");
    await expect(page.locator("html")).toHaveAttribute("lang", "hi-Latn");
  });

  test("reduced-motion preference suppresses long animations and transitions", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(absolute("/"), { waitUntil: "domcontentloaded" });
    const timing = await page.locator("button:visible").first().evaluate((element) => {
      const style = getComputedStyle(element);
      return { animationDuration: style.animationDuration, transitionDuration: style.transitionDuration };
    });
    const largestDuration = (value: string) => Math.max(...value.split(",").map((part) => Number.parseFloat(part) || 0));
    expect(largestDuration(timing.animationDuration)).toBeLessThanOrEqual(0.001);
    expect(largestDuration(timing.transitionDuration)).toBeLessThanOrEqual(0.001);
  });

  test("mobile menu opens, closes with Escape, and keeps consultation active", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(absolute("/"), { waitUntil: "domcontentloaded" });

    const menuButton = page.getByRole("button", { name: "Open navigation menu" });
    await expect(menuButton).toBeVisible();
    await menuButton.click();
    await expect(menuButton).toHaveAttribute("aria-expanded", "true");
    const availability = page.getByRole("link", { name: "Check consultation availability", exact: true }).filter({ visible: true }).first();
    await expect(availability).toBeVisible();
    await expect(availability).toHaveAttribute("href", "/consultation");
    await expect(page.getByRole("link", { name: /Book Consultation/i })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");
  });

  test("login and signup forms expose labelled fields", async ({ page }) => {
    for (const pathname of ["/login", "/signup"]) {
      await page.goto(absolute(pathname), { waitUntil: "domcontentloaded" });
      await expect(page.locator('input[type="email"]')).toBeVisible();
      await expect(page.locator('input[type="password"]')).toBeVisible();
      await expectNamedInteractiveControls(page);
    }
  });

  test("protected pages redirect logged-out visitors and unknown routes return 404", async ({ page }) => {
    await page.goto(absolute("/dashboard"), { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);

    const response = await page.goto(absolute("/definitely-not-a-real-naksharix-route"), { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(404);
    await expect(page.locator("body")).toBeVisible();
  });
});


test("email updates landing is public and does not silently subscribe a visitor", async ({ page }) => {
  const response = await page.goto(absolute("/email-updates"), { waitUntil: "domcontentloaded" });
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "Naksharix email updates" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in to subscribe" })).toHaveAttribute("href", "/login?redirectTo=%2Femail-updates");
  await expect(page.getByRole("button", { name: "Subscribe to updates" })).toHaveCount(0);
});

test("email updates POST rejects a visitor with no CSRF token", async ({ request }) => {
  const response = await request.post(absolute("/api/marketing-consent"), { data: { action: "subscribe", consent: true, interest: "kundli", locale: "en" } });
  expect(response.status()).toBe(403);
});
