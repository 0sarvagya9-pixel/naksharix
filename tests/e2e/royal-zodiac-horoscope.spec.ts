import { writeFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const signs = ["aries","taurus","gemini","cancer","leo","virgo","libra","scorpio","sagittarius","capricorn","aquarius","pisces"];
const names = ["Daily Insight","Weekly Theme","Yearly Overview","Love & Relationships","Career & Finance","Wellbeing & Routine","Spiritual Guidance"];
const title = (s: string) => s[0].toUpperCase()+s.slice(1);

async function themeReady(page: Page, theme: "light" | "dark") {
  await expect(page.locator("html")).toHaveClass(theme==="dark"?/\bdark\b/:/^(?!.*\bdark\b).*$/);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
}
async function assertGrid(page: Page, selector: string) {
  const tiles=page.locator(selector).locator("a.nx-royal-zodiac-tile");
  await expect(tiles).toHaveCount(12);
  for(let i=0;i<signs.length;i++){
    const tile=tiles.nth(i), sign=signs[i];
    await expect(tile).toHaveAttribute("href","/horoscope/"+sign);
    await expect(tile).toHaveAccessibleName(title(sign)+" horoscope");
    const art=tile.locator(".nx-royal-medallion");
    await expect(art).toHaveAttribute("data-zodiac-sign",sign);
    // Native lazy images must intersect the viewport before requesting decode.
    // isVisible() alone does not imply an image is in the viewport. Firefox
    // rejects a premature decode, and WebKit can await a deferred request.
    // Exercise the real user scroll; do not mutate loading or src in the test.
    await art.scrollIntoViewIfNeeded();
    await expect(art).toBeVisible();
    await expect(art).toBeInViewport({ratio:0.5});
    await expect.poll(async()=>art.evaluate(el=>{
      const img=el as HTMLImageElement;
      return {complete:img.complete,width:img.naturalWidth,height:img.naturalHeight};
    }),{message:"Actual loaded image for "+sign,timeout:15000}).toEqual({complete:true,width:352,height:352});
    const image=await art.evaluate(async el=>{
      const img=el as HTMLImageElement;await img.decode();
      return {src:img.getAttribute("src"),width:img.naturalWidth,height:img.naturalHeight,rendered:img.getBoundingClientRect().width,background:getComputedStyle(img).backgroundImage};
    });
    expect(image.src).toBe("/zodiac-signs/royal-v2/"+sign+".webp");
    expect([image.width,image.height]).toEqual([352,352]);
    expect(image.background).toBe("none");
    expect(image.rendered).toBeGreaterThanOrEqual(30);
    expect(image.width/image.rendered).toBeGreaterThanOrEqual(2);
    const label=tile.locator(".nx-royal-zodiac-label");
    await expect(label).toHaveText(title(sign));
    const metrics=await label.evaluate(el=>{
      const range=document.createRange();range.selectNodeContents(el);
      const rects=Array.from(range.getClientRects()).filter(r=>r.width>0&&r.height>0);
      const tile=el.closest("a")!.getBoundingClientRect();
      return {lines:rects.length,inside:rects.every(r=>r.left>=tile.left-1&&r.right<=tile.right+1),whiteSpace:getComputedStyle(el).whiteSpace};
    });
    expect(metrics,sign).toEqual({lines:1,inside:true,whiteSpace:"nowrap"});
    expect(await tile.locator("img[src$='.svg']").count()).toBe(0);
  }
}
async function contrast(page: Page){
  return page.locator(".nx-horo-card :is(h2,p), .nx-horo-guide :is(h2,p), .nx-horoscope-disclaimer p").evaluateAll(nodes=>{
    const rgb=(v:string)=>v.match(/[\d.]+/g)!.map(Number);
    const lum=(c:number[])=>c.slice(0,3).map(n=>n/255).map(n=>n<=0.04045?n/12.92:((n+0.055)/1.055)**2.4).reduce((a,b,i)=>a+b*[.2126,.7152,.0722][i],0);
    return nodes.map(el=>{
      const front=rgb(getComputedStyle(el).color);let n:Element|null=el;let back:number[]|undefined;
      while(n){const s=getComputedStyle(n),c=rgb(s.backgroundColor),alpha=c[3]??1;if(s.backgroundImage!=="none"||(alpha!==0&&alpha!==1))throw Error("Unqualified background in horoscope content");if(alpha===1){back=c;break}n=n.parentElement}
      if(!back)throw Error("Missing opaque horoscope surface");
      const a=lum(front),b=lum(back);return {text:el.textContent?.trim(),foreground:front,background:back,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
    });
  });
}
for(const theme of ["light","dark"] as const){
  test(`royal zodiac artwork and all twelve horoscope pages remain readable in ${theme}`,async({page})=>{
    test.setTimeout(240_000);
    await page.addInitScript(value=>localStorage.setItem("naksharix-theme",value),theme);
    const errors:string[]=[];page.on("pageerror",error=>errors.push(error.message));
    expect((await page.goto("/",{waitUntil:"domcontentloaded"}))?.status()).toBe(200);
    await themeReady(page,theme);await assertGrid(page,".nx-ed-zodiac-grid");
    const asset=await page.evaluate(async()=>{const img=new Image();img.src="/zodiac-signs/royal-v2/temple.webp";await img.decode();return [img.naturalWidth,img.naturalHeight]});
    expect(asset).toEqual([1672,941]);
    const homeShot=test.info().outputPath(`royal-home-${theme}.png`);
    await page.locator(".nx-ed-cosmos-split").screenshot({path:homeShot});
    await test.info().attach("royal-home",{path:homeShot,contentType:"image/png"});
    const homeAxe=await new AxeBuilder({page}).include(".nx-ed-zodiac-grid").withRules(["color-contrast"]).analyze();
    expect(homeAxe.violations).toEqual([]);
    expect((await page.goto("/horoscope",{waitUntil:"domcontentloaded"}))?.status()).toBe(200);
    await themeReady(page,theme);await assertGrid(page,".nx-royal-hub-grid");
    const measurements:unknown[]=[];
    for(const sign of signs){
      const response=await page.goto("/horoscope/"+sign,{waitUntil:"domcontentloaded"});expect(response?.status(),sign).toBe(200);
      await themeReady(page,theme);
      const root=page.locator(".nx-horoscope-detail");
      await expect(root).toHaveAttribute("data-horoscope-sign",sign);
      await expect(root.getByRole("heading",{level:1})).toHaveText(title(sign)+" Horoscope");
      const hero=root.locator(".nx-horoscope-hero .nx-royal-medallion");
      await expect(hero).toHaveAttribute("data-zodiac-sign",sign);
      const heroImage=await hero.evaluate(async el=>{const img=el as HTMLImageElement;await img.decode();return {width:img.naturalWidth,height:img.naturalHeight,rendered:img.getBoundingClientRect().width,src:img.getAttribute("src")}});
      expect(heroImage.src).toBe("/zodiac-signs/royal-v2/"+sign+".webp");
      expect([heroImage.width,heroImage.height]).toEqual([352,352]);
      expect(heroImage.width/heroImage.rendered).toBeGreaterThanOrEqual(2);
      await expect(root.locator(".nx-horo-card")).toHaveCount(7);
      for(const name of names)await expect(root.getByRole("heading",{name,exact:true})).toBeVisible();
      await expect(root.getByRole("link",{name:"Generate Free Kundli Report"})).toHaveAttribute("href","/kundli");
      await expect(root.getByRole("link",{name:"Back to Horoscope Hub"})).toHaveAttribute("href","/horoscope");
      const samples=await contrast(page);
      expect(samples.length,sign).toBe(17);
      expect(samples.filter(s=>s.ratio<4.5),sign).toEqual([]);
      measurements.push({sign,samples});
      const dimensions=await page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));
      expect(dimensions.width,sign).toBeLessThanOrEqual(dimensions.viewport+2);
      if(sign==="gemini"){
        const audit=await new AxeBuilder({page}).include(".nx-horoscope-detail").withRules(["color-contrast"]).analyze();
        expect(audit.violations).toEqual([]);
        const shot=test.info().outputPath(`gemini-${theme}.png`);
        await root.screenshot({path:shot});
        await test.info().attach("gemini-detail",{path:shot,contentType:"image/png"});
      }
    }
    const output=test.info().outputPath(`royal-zodiac-${theme}-contrast.json`);
    await writeFile(output,JSON.stringify({theme,asset,measurements,pageErrors:errors},null,2));
    await test.info().attach("royal-zodiac-contrast",{path:output,contentType:"application/json"});
    expect(errors).toEqual([]);
  });
}

test("HD artwork and uninterrupted sign names at Full HD and narrow viewports",async({page},info)=>{
  test.setTimeout(180_000);
  await page.addInitScript(()=>localStorage.setItem("naksharix-theme","light"));
  const mobile=info.project.name==="webkit-iphone";
  const sizes=mobile?[{width:390,height:844},{width:320,height:568}]:[{width:1920,height:1080},{width:1440,height:900},{width:1280,height:720}];
  for(const size of sizes){
    await page.setViewportSize(size);
    expect((await page.goto("/",{waitUntil:"domcontentloaded"}))?.status()).toBe(200);
    await themeReady(page,"light");await assertGrid(page,".nx-ed-zodiac-grid");
    expect((await page.goto("/horoscope",{waitUntil:"domcontentloaded"}))?.status()).toBe(200);
    await themeReady(page,"light");await assertGrid(page,".nx-royal-hub-grid");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2)).toBe(true);
    if(size.width===1920){
      const shot=info.outputPath("full-hd-hub.png");
      await page.locator(".nx-royal-hub-grid").screenshot({path:shot});
      await info.attach("full-hd-zodiac-hub",{path:shot,contentType:"image/png"});
    }
  }
});
