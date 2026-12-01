import { expect, test, type Page } from "@playwright/test";

test.skip(process.env.GLOBAL_LANGUAGE_PREVIEW!=="true","Separate draft-preview server required");
async function menu(page:Page){
  let trigger=page.getByRole("button",{name:"Language",exact:true}).filter({visible:true});
  if(!await trigger.count()){
    await page.getByRole("button",{name:"Open navigation menu",exact:true}).click();
    trigger=page.getByRole("button",{name:"Language",exact:true}).filter({visible:true});
  }
  await trigger.first().click();
  return page.getByRole("dialog",{name:"Choose your language"});
}

test("Tamil regional preview is rendered in the actual header and home, with manual Arabic override",async({page,context})=>{
 await context.setExtraHTTPHeaders({"Accept-Language":"ta-IN, en;q=0.4","x-vercel-ip-country":"IN","x-vercel-ip-country-region":"TN"});
 await page.goto("/");
 await expect(page.getByText(/Draft translation preview:/)).toContainText("தமிழ்");
 await expect(page.locator(".nx-a-actions").getByRole("link").first()).toContainText("இலவச ஜாதகத்தை உருவாக்குங்கள்");
 const dialog=await menu(page);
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
 const reopened=await menu(page);
 await reopened.getByRole("searchbox",{name:"Search languages"}).fill("English");
 await reopened.locator('[data-language-option="en"]').click();
 await expect(page.getByText(/Draft translation preview:/)).toHaveCount(0);
 await expect(page.locator(".nx-a-actions").getByRole("link").first()).toContainText("Create Free Kundli");
 await expect(page.locator(".nx-ed-zodiac-grid a")).toHaveCount(12);
});

test("explicit Hindi SEO route is never replaced by an Arabic preference",async({page,context})=>{
 await context.addCookies([{name:"naksharix-preview-language",value:"ar",url:process.env.PLAYWRIGHT_BASE_URL??"http://127.0.0.1:3000"}]);
 await page.goto("/hi");
 await expect(page.locator("html")).toHaveAttribute("lang","hi");
 await expect(page.getByText(/Draft translation preview:/)).toHaveCount(0);
});
