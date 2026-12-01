import { expect, test, type Page } from "@playwright/test";

// Browser locale controls the real Accept-Language header and navigator.language.
test.use({ locale: "hi-IN" });

async function openLanguage(page:Page) {
  let trigger=page.getByRole("button",{name:"Language",exact:true}).filter({visible:true});
  if(!await trigger.count()) {
    const opener=page.locator("header button[aria-expanded='false']").filter({visible:true});
    const menu=page.getByRole("button",{name:/open menu|open navigation|menu/i}).filter({visible:true});
    if(await menu.count()) await menu.first().click();
    else if(await opener.count()) await opener.first().click();
    trigger=page.getByRole("button",{name:"Language",exact:true}).filter({visible:true});
  }
  await trigger.first().click();
  return page.getByRole("dialog",{name:"Choose your language",exact:true});
}

test("regional recommendation, complete catalog, manual override and persistence",async({page,context})=>{
  await context.setExtraHTTPHeaders({"x-vercel-ip-country":"IN","x-vercel-ip-country-region":"MP"});
  await page.goto("/reports");
  expect(await page.evaluate(()=>navigator.language)).toBe("hi-IN");
  const dialog=await openLanguage(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("144 languages • Unreleased translations are clearly marked.",{exact:true})).toBeVisible();
  await expect(dialog.getByRole("option")).toHaveCount(144);
  await expect(dialog.locator('[data-language-option="hi"]')).toHaveAttribute("aria-selected","true");
  const search=dialog.getByRole("searchbox",{name:"Search languages"});
  await search.fill("Tamil");
  await expect(dialog.locator('[data-language-option="ta"]')).toBeDisabled();
  await search.fill("Arabic");
  await expect(dialog.locator('[data-language-option="ar"]')).toBeDisabled();
  await search.fill("");
  await dialog.locator('[data-language-option="en"]').click();
  await expect.poll(async()=>page.evaluate(()=>document.cookie.includes("naksharix-language=en"))).toBe(true);
  await page.reload();
  const reopened=await openLanguage(page);
  await expect(reopened.locator('[data-language-option="en"]')).toHaveAttribute("aria-selected","true");
  await reopened.getByRole("button",{name:"Use automatic detection"}).click();
  await expect.poll(async()=>page.evaluate(()=>document.cookie.includes("naksharix-language="))).toBe(false);
  await expect.poll(async()=>page.evaluate(()=>document.documentElement.lang)).toBe("hi");
});

test("zodiac artwork retains its full original image and uses artwork extension instead of flat bands",async({page},info)=>{
  await page.goto("/");
  const panel=page.locator(".nx-ed-cosmos-photo");
  await panel.scrollIntoViewIfNeeded();
  const img=panel.locator("img");
  await expect.poll(()=>img.evaluate(e=>(e as HTMLImageElement).complete&&(e as HTMLImageElement).naturalWidth>0)).toBe(true);
  const state=await panel.evaluate(el=>{
    const img=el.querySelector("img")!,label=el.querySelector(".nx-ed-cosmos-photo-label")!;
    const p=el.getBoundingClientRect(),l=label.getBoundingClientRect();
    return {fit:getComputedStyle(img).objectFit,extension:getComputedStyle(el,"::before").backgroundImage,within:l.left>=p.left-2&&l.right<=p.right+2&&l.top>=p.top-2&&l.bottom<=p.bottom+2};
  });
  expect(state.fit).toBe("contain");
  expect(state.extension).toContain("zodiac-wheel-gold.jpg");
  expect(state.within).toBe(true);
  await expect(page.locator(".nx-ed-zodiac-grid .nx-royal-medallion")).toHaveCount(12);
  await info.attach("zodiac-panel",{body:await panel.screenshot(),contentType:"image/png"});
});

test("Hindi zodiac section changes labels but preserves all sign destinations",async({page})=>{
  await page.goto("/");
  expect(await page.evaluate(()=>navigator.language)).toBe("hi-IN");
  const grid=page.locator(".nx-ed-zodiac-grid");
  await expect(grid.locator('a[href="/horoscope/aries"]')).toHaveAccessibleName("मेष राशिफल");
  await expect(grid.locator('a[href="/horoscope/pisces"]')).toHaveAccessibleName("मीन राशिफल");
  await expect(grid.locator("a.nx-royal-zodiac-tile")).toHaveCount(12);
});
