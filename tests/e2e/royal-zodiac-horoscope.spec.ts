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
    await expect(art).toBeVisible();
    const sprite=await art.evaluate(el=>{const s=getComputedStyle(el);return {image:s.backgroundImage,size:s.backgroundSize,position:s.backgroundPosition,width:el.getBoundingClientRect().width}});
    expect(sprite.image).toContain("/zodiac-signs/royal-medallions-v1.jpg");
    expect(sprite.size).toBe("600% 200%");
    expect(sprite.position).toBe(`${(i%6)*20}% ${i<6?0:100}%`);
    expect(sprite.width).toBeGreaterThanOrEqual(30);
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
    const asset=await page.evaluate(async()=>{const img=new Image();img.src="/zodiac-signs/royal-medallions-v1.jpg";await img.decode();return [img.naturalWidth,img.naturalHeight]});
    expect(asset).toEqual([768,256]);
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
      await expect(root.locator(".nx-horoscope-hero .nx-royal-medallion")).toHaveAttribute("data-zodiac-sign",sign);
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
