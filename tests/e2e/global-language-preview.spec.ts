import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, test, type Page } from "@playwright/test";

test.skip(process.env.GLOBAL_LANGUAGE_PREVIEW!=="true","Separate draft-preview server required");
async function menu(page:Page, name="Choose your language"){
  const trigger=page.locator("[data-language-trigger]").filter({visible:true});
  if(!await trigger.count()){
    await page.getByRole("button",{name:"Open navigation menu",exact:true}).click();
  }
  await trigger.first().click();
  return page.getByRole("dialog",{name,exact:true});
}

test.describe("Tamil browser locale",()=>{
 test.use({locale:"ta-IN"});
 test("Tamil regional preview is rendered in the actual header and home, with manual Arabic override",async({page,context})=>{
 await context.setExtraHTTPHeaders({"x-vercel-ip-country":"IN","x-vercel-ip-country-region":"TN"});
 await context.addCookies([{name:"naksharix-preview-language",value:"invalid-old-locale",url:process.env.PLAYWRIGHT_BASE_URL??"http://127.0.0.1:3000"}]);
 await page.goto("/");
 expect(await page.evaluate(()=>navigator.language)).toBe("ta-IN");
 await expect(page.getByText(/Draft translation preview:/)).toContainText("தமிழ்");
 await expect(page.locator(".nx-a-actions").getByRole("link").first()).toContainText("இலவச ஜாதகத்தை உருவாக்குங்கள்");
 const dialog=await menu(page,"உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்");
 await dialog.getByRole("searchbox",{name:"Search languages"}).fill("Arabic");
 await expect(dialog.locator('[data-language-option="ar"]')).toBeEnabled();
 await dialog.locator('[data-language-option="ar"]').click();
 await expect(page.getByText(/Draft translation preview:/)).toContainText("العربية");
 await expect(page.locator(".nx-a-actions").getByRole("link").first()).toContainText("إنشاء خريطة ميلاد مجانية");
 await expect(page.locator("#nx-a-heading")).toHaveText("اكتشف رحلتك الكونية.");
 await expect(page.locator("#nx-a-services")).toHaveText("خدماتنا الرئيسية");
 await expect(page.locator("footer")).toContainText("سياسة الخصوصية");
 await expect(page.locator("#nx-ed-horoscope-title")).toHaveText("اكتشف ما ترمز إليه السماء.");
 await expect(page.locator(".nx-ed-cosmos-copy .nx-ed-eyebrow")).toHaveText("اليوم ودائرة الأبراج");
 await expect(page.locator('.nx-ed-zodiac-grid a[href="/horoscope/aries"] .nx-royal-zodiac-label')).toHaveText("الحمل");
 await expect(page.locator('.nx-ed-zodiac-grid a[href="/horoscope/pisces"] .nx-royal-zodiac-label')).toHaveText("الحوت");
 await page.reload();
 await expect(page.getByText(/Draft translation preview:/)).toContainText("العربية");
 const reopened=await menu(page,"اختر لغتك");
 await expect(reopened.getByText("Draft preference on this device",{exact:true})).toBeVisible();
 await reopened.getByRole("searchbox",{name:"Search languages"}).fill("English");
 await reopened.locator('[data-language-option="en"]').click();
 await expect(page.getByText(/Draft translation preview:/)).toHaveCount(0);
 await expect(page.locator(".nx-a-actions").getByRole("link").first()).toContainText("Create Free Kundli");
 await expect(page.locator(".nx-ed-zodiac-grid a")).toHaveCount(12);
 const reset=await menu(page);
 await reset.getByRole("button",{name:"Use automatic detection",exact:true}).click();
 await expect(page.getByText(/Draft translation preview:/)).toContainText("தமிழ்");
 });
});

test("explicit Hindi SEO route is never replaced by an Arabic preference",async({page,context})=>{
 await context.addCookies([{name:"naksharix-preview-language",value:"ar",url:process.env.PLAYWRIGHT_BASE_URL??"http://127.0.0.1:3000"}]);
 await page.goto("/hi");
 await expect(page.locator("html")).toHaveAttribute("lang","hi");
 await expect(page.getByText(/Draft translation preview:/)).toHaveCount(0);
});

test("astrology pages translate without changing calculations or selected report language",async({page,context})=>{
 const url=process.env.PLAYWRIGHT_BASE_URL??"http://127.0.0.1:3011";
 await context.addCookies([{name:"naksharix-preview-language",value:"ta",url}]);
 await context.setExtraHTTPHeaders({"Accept-Language":"en-US"});
 await page.goto("/kundli");
 await expect(page.getByRole("heading",{name:"ஜாதகக் கணிப்பான்",exact:true})).toBeVisible();
 await expect(page.getByText("அறிக்கை மொழி",{exact:true})).toBeVisible();
 const reportLanguage=page.locator('select[data-field="locale"]');
 // The application, not a test-only delay, makes the select safe to interact with.
 await expect(reportLanguage).toHaveAttribute("data-report-locale-ready","true");
 await expect(reportLanguage).toBeEnabled();
 for(const language of ["hi","hinglish","en","hi"]){
  await reportLanguage.selectOption(language);
  await expect(reportLanguage).toHaveValue(language);
 }
 expect((await context.cookies(url)).find(c=>c.name==="naksharix-preview-language")?.value).toBe("ta");
 await expect(page.getByText(/Draft translation preview:/)).toContainText("தமிழ்");
 await expect(page.getByText("தற்போது அறிக்கைகள் ஆங்கிலம், இந்தி மற்றும் ஹிங்லிஷில் கிடைக்கின்றன. இணையதள மாதிரி மொழி தனியானது.")).toBeVisible();
 await page.goto("/panchang?date=2026-12-01&city=london");
 await expect(page.locator("h1")).toHaveText("இன்றைய பஞ்சாங்கம்");
 await expect(page.locator('input[name="date"]')).toHaveValue("2026-12-01");
 await expect(page.locator('select[name="city"]')).toHaveValue("london");
 const values=page.locator("[data-panchang-value]");
 await expect(values).toHaveCount(16);
 const before=await values.evaluateAll(els=>els.map(el=>({key:el.getAttribute("data-panchang-value"),value:el.textContent?.trim()})));
 await context.addCookies([{name:"naksharix-preview-language",value:"ar",url}]);
 await page.reload();
 await expect(page.locator("h1")).toHaveText("بانتشانغ اليوم");
 await expect(page.locator('select[name="city"]')).toHaveValue("london");
 const after=await values.evaluateAll(els=>els.map(el=>({key:el.getAttribute("data-panchang-value"),value:el.textContent?.trim()})));
 expect(after.map(row=>row.key)).toEqual(before.map(row=>row.key));
 // Only the explicit localized missing-value placeholder may differ.
 for(let i=0;i<before.length;i++)if(before[i].value!=="கிடைக்கவில்லை")expect(after[i].value).toEqual(before[i].value);
 await page.goto("/horoscope");
 await expect(page.locator("h1")).toHaveText("مركز الأبراج الفيدية");
 await expect(page.locator('.nx-royal-hub-grid a[href="/horoscope/aries"] .nx-royal-zodiac-label')).toHaveText("الحمل");
 await expect(page.locator(".nx-royal-hub-grid a")).toHaveCount(12);
});

test("a delayed signed-in preference cannot override an explicit draft choice",async({page,context})=>{
 const url=process.env.PLAYWRIGHT_BASE_URL??"http://127.0.0.1:3000";
 // Synthetic cookie only triggers the layout's account-preference lookup.
 // No production session, account mutation or genuine provider request.
 await context.addCookies([{name:"naksharix_session",value:"synthetic-invalid-session-for-preview-qa",url}]);
 let release!:()=>void;
 let completed!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve;});
 const settled=new Promise<void>(resolve=>{completed=resolve;});
 let accountCalls=0;
 await page.route("**/api/account/language-preference",async route=>{
  if(route.request().method()!=="GET"){await route.abort();return;}
  accountCalls++;
  await gate;
  try{await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({data:{locale:"hi"}})});}catch{/* request canceled by the component */}
  finally{completed();}
 });
 try{
  await page.goto("/");
  await expect.poll(()=>accountCalls).toBe(1);
  const dialog=await menu(page);
  await dialog.getByRole("searchbox",{name:"Search languages"}).fill("Arabic");
  await dialog.locator('[data-language-option="ar"]').click();
  await expect(page.getByText(/Draft translation preview:/)).toContainText("العربية");
  release();
  await settled;
  await page.reload();
  await expect(page.getByText(/Draft translation preview:/)).toContainText("العربية");
  const cookies=await context.cookies(url);
  expect(cookies.find(c=>c.name==="naksharix-preview-language")?.value).toBe("ar");
  expect(cookies.some(c=>c.name==="naksharix-language")).toBe(false);
 }finally{release();}
});

test("new curated German public labels render while report language remains independent",async({page,context})=>{
 const url=process.env.PLAYWRIGHT_BASE_URL??"http://127.0.0.1:3000";
 await context.addCookies([{name:"naksharix-preview-language",value:"de",url}]);
 await page.goto("/");
 await expect(page.getByText(/Draft translation preview:/)).toContainText("Deutsch");
 await expect(page.locator("#nx-a-services")).toHaveText("Unsere wichtigsten Angebote");
 await page.goto("/kundli");
 await expect(page.locator('select[data-field="locale"]')).toHaveValue("en");
 await expect(page.locator('select[data-field="locale"]')).toHaveAttribute("data-report-locale-ready","true");
 await expect(page.locator('select[data-field="locale"]')).toBeEnabled();
 await page.locator('select[data-field="locale"]').selectOption("hi");
 await expect(page.locator('select[data-field="locale"]')).toHaveValue("hi");
 await expect(page.getByText(/Draft translation preview:/)).toContainText("Deutsch");
});

test("unhydrated report language is disabled in server-rendered HTML",async({request})=>{
 const response=await request.get("/kundli");
 expect(response.ok()).toBe(true);
 const html=await response.text();
 const tag=html.match(/<select\b[^>]*data-field="locale"[^>]*>/i)?.[0]??"";
 expect(tag).toContain('data-report-locale-ready="false"');
 expect(tag).toMatch(/\bdisabled(?:=""|\s|>)/);
});

test("Hinglish public copy appears across homepage, Kundli and reports in preview",async({page,context})=>{
 const url=process.env.PLAYWRIGHT_BASE_URL??"http://127.0.0.1:3000";
 await context.addCookies([{name:"naksharix-language",value:"hinglish",url}]);
 await page.goto("/");
 await expect(page.locator("#nx-a-services")).toHaveText("Hamari mukhya services");
 await page.goto("/kundli");
 await expect(page.locator("h1")).toHaveText("Kundli Generator");
 await expect(page.locator(".nx-ed-inner-banner h2")).toHaveText("Free Kundli Generator");
 const birthPlace=page.getByRole("combobox",{name:"Janm Sthan",exact:true});
 await expect(birthPlace).toBeVisible();
 await expect(birthPlace).toHaveAttribute("data-field","birthPlace");
 await expect(birthPlace).toHaveAttribute("aria-required","true");
 const reportLanguage=page.locator('select[data-field="locale"]');
 await expect(reportLanguage).toHaveAttribute("data-report-locale-ready","true");
 await expect(reportLanguage).toHaveValue("hinglish");
 await page.goto("/reports");
 await expect(page.locator("h1")).toHaveText("Premium Jyotish Reports");
 await expect(page.getByText("Teen reports tak compare karein",{exact:true})).toBeVisible();
});

test("Spanish AI Astro preview uses actual authored interface and prompts",async({page,context})=>{
 const url=process.env.PLAYWRIGHT_BASE_URL??"http://127.0.0.1:3000";
 await context.addCookies([{name:"naksharix-preview-language",value:"es",url}]);
 await page.goto("/");
 const launcher=page.getByTestId("ask-ai-astro-launcher");
 await expect(launcher).toHaveAccessibleName("Abrir Ask AI Astro");
 await launcher.click();
 const panel=page.locator("#nx-astro-panel");
 await expect(panel).toHaveAttribute("lang","es");
 await expect(panel).toContainText("Tu guía de astrología con AI");
 await panel.getByRole("button",{name:"Análisis de Kundli",exact:true}).click();
 await expect(panel.getByRole("textbox")).toHaveValue("¿Qué datos necesitas para explicar mi Kundli?");
 await expect(panel.locator("#nx-astro-processing")).toContainText("Gemini");
 await expect(panel).toContainText("No compartas datos sensibles.");
});

for (const slug of ["kundli-matching-score", "tarot-reflection"]) {
 test(`Hindi article ${slug} has a complete text and navigable language pair`, async ({ page }) => {
  const englishPath = `/blog/${slug}`, hindiPath = `/hi/blog/${slug}`;
  await page.goto(englishPath);
  const hindiLink = page.locator(`a[hreflang="hi"][href="${hindiPath}"]`);
  await expect(hindiLink).toBeVisible();
  await hindiLink.click();
  await expect(page).toHaveURL(new RegExp(hindiPath + "$"));
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(page.locator("article > section > h2")).toHaveCount(4);
  await expect(page.locator("article > section > p")).toHaveCount(8);
  await expect(page.locator("article aside a")).toHaveCount(3);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(hindiPath + "$"));
  const englishLink = page.locator(`a[hreflang="en"][href="${englishPath}"]`);
  await englishLink.click();
  await expect(page).toHaveURL(new RegExp(englishPath + "$"));
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(`a[hreflang="hi"][href="${hindiPath}"]`)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(hindiPath + "$"));
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(page.locator("article > section > h2")).toHaveCount(4);
 });
}


test("Each attested Moon phase label reaches its published calendar explanation", async ({}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-desktop", "The server response is shared by all browser engines");
  test.setTimeout(240_000);
  // Run the shared HTTP check with Node's native ESM loader.
  const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3011";
  const { stdout } = await promisify(execFile)(process.execPath, [
    "scripts/seo/qa_moon_phase_http.mjs", base, "--preview",
  ], { timeout: 230_000 });
  console.log(stdout.trim());
});

test.describe("Bengali browser search", () => {
  test.use({ locale: "bn-BD" });

  test("site search uses the saved preview language before the browser suggestion", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "naksharix-preview-language", value: "az", url: baseURL! }]);
    await page.goto("/search?" + new URLSearchParams({ q: "oğlaq bürcü" }));
    expect(await page.evaluate(() => navigator.language)).toBe("bn-BD");
    await expect(page.locator("[data-search-results] a").first()).toHaveAttribute("href", "/horoscope/capricorn");

    await context.addCookies([{ name: "naksharix-preview-language", value: "unknown", url: baseURL! }]);
    await page.goto("/search?" + new URLSearchParams({ q: "মিথুনরাশি" }));
    await expect(page.locator("[data-search-results] a").first()).toHaveAttribute("href", "/horoscope/gemini");
  });
});
