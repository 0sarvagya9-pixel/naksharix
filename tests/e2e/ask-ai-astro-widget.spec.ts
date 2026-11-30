import { writeFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function setReady(page: Page, ready = true) {
  await page.route("**/api/ai/status", route => route.fulfill({ json: { data: { enabled: ready, ready } } }));
}

test("global wave launcher has no visible text button and remains fixed during scroll", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const launcher = page.getByTestId("ask-ai-astro-launcher");
  await expect(launcher).toBeVisible();
  await expect(launcher).toHaveAttribute("aria-expanded", "false");
  await expect(launcher).toHaveText("");
  const wave = launcher.locator("[data-astro-wave]");
  await expect(wave).toHaveAttribute("data-renderer", /^(webgl|software-3d)$/);
  if(test.info().project.name==="webkit-iphone")await expect(wave).toHaveAttribute("data-renderer","software-3d");
  const compact = await page.evaluate(() => matchMedia("(pointer: coarse), (max-width: 600px)").matches || navigator.maxTouchPoints > 0);
  await expect(wave).toHaveAttribute("data-mesh-vertices", compact ? "820" : "2052");
  await writeFile(test.info().outputPath("astro-renderer.json"),JSON.stringify({renderer:await wave.getAttribute("data-renderer"),vertices:await wave.getAttribute("data-mesh-vertices")},null,2));
  await expect(launcher.locator("img, svg")).toHaveCount(0);
  const canvas = wave.locator("canvas:visible");
  await expect(canvas).toBeVisible();
  await expect.poll(() => wave.getAttribute("data-frames").then(Number)).toBeGreaterThan(2);
  const firstFrame = await canvas.screenshot();
  await expect.poll(() => wave.getAttribute("data-frames").then(Number)).toBeGreaterThan(5);
  await expect.poll(async () => !(await canvas.screenshot()).equals(firstFrame)).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(wave).toHaveAttribute("data-motion", "paused");
  const still = await canvas.screenshot();
  await page.waitForTimeout(180);
  expect((await canvas.screenshot()).equals(still)).toBe(true);
  await page.screenshot({ path: test.info().outputPath("astro-collapsed.png") });
  const before = await launcher.boundingBox();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect.poll(async () => Math.abs((await launcher.boundingBox())!.y - before!.y)).toBeLessThan(2);
  await page.goto("/reports", { waitUntil: "domcontentloaded" });
  await expect(launcher).toBeVisible();
  await page.goto("/cart", { waitUntil: "domcontentloaded" });
  await expect(launcher).toHaveCount(0);
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await expect(launcher).toHaveCount(0);
});

test("direct Send grants disclosed processing permission; preserves free API contract, draft and conversation", async ({ page, context }) => {
  await setReady(page);
  const origin = new URL(test.info().project.use.baseURL as string).origin;
  await context.addCookies([{ name: "naksharix_csrf", value: "synthetic-astro-csrf", url: origin }]);
  const requests: { body: Record<string, unknown>; csrf: string | undefined }[] = [];
  await page.route("**/api/ai/chat", async route => {
    requests.push({ body: route.request().postDataJSON(), csrf: route.request().headers()["x-csrf-token"] });
    if (requests.length === 1) return route.fulfill({ status: 503, json: { error: "synthetic unavailable" } });
    return route.fulfill({ status: 200, json: { data: { answer: "Synthetic fixture: reflective guidance.", memory: "synthetic memory", creditUsed: 0 } } });
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const launcher = page.getByTestId("ask-ai-astro-launcher");
  await launcher.click();
  const dialog = page.getByRole("dialog", { name: "ASK AI ASTRO" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("AI guidance available")).toBeVisible();
  await dialog.getByRole("button", { name: "Career & Business", exact: true }).click();
  const input = dialog.getByRole("textbox");
  await expect(input).toHaveValue("What should I reflect on in my career or business?");
  await expect(dialog.getByRole("checkbox")).toHaveCount(0);
  await expect(dialog.getByText("By sending, you agree to Gemini processing your question and any attached text.")).toBeVisible();
  expect(requests).toHaveLength(0);
  await dialog.getByRole("button", { name: "Send question" }).click();
  await expect(dialog.getByRole("alert")).toContainText("temporarily unavailable");
  await expect(input).toHaveValue("What should I reflect on in my career or business?");
  expect(requests).toHaveLength(1);
  expect(requests[0].csrf).toBe("synthetic-astro-csrf");
  expect(requests[0].body).toMatchObject({ language: "en", consent: true, billing: "free", messages: [{ role: "user", content: "What should I reflect on in my career or business?" }] });
  expect(requests[0].body).not.toHaveProperty("creditRequestId");
  await dialog.getByRole("button", { name: "Send question" }).click();
  await expect(dialog.getByText("Synthetic fixture: reflective guidance.")).toBeVisible();
  await dialog.getByRole("button", { name: "Close Ask AI Astro" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(launcher).toBeFocused();
  await launcher.click();
  await expect(dialog.getByText("Synthetic fixture: reflective guidance.")).toBeVisible();
  await expect(dialog.getByRole("checkbox")).toHaveCount(0);
  await dialog.getByRole("link", { name: "Privacy", exact: true }).click();
  await expect(page).toHaveURL(/\/privacy-policy$/);
  await expect(dialog.getByText("Synthetic fixture: reflective guidance.")).toBeVisible();
  await dialog.getByRole("button", { name: "New chat" }).click();
  await expect(dialog.getByText("Synthetic fixture: reflective guidance.")).toHaveCount(0);
  await expect(dialog.getByRole("textbox")).toHaveValue("");
  await dialog.getByRole("heading", { name: "ASK AI ASTRO" }).focus();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(requests).toHaveLength(2);
  const persisted = await page.evaluate(() => Object.values(localStorage).some(value => value.includes("synthetic memory") || value.includes("Synthetic fixture: reflective guidance.")));
  expect(persisted).toBe(false);
});

for (const theme of ["light", "dark"] as const) {
  test(theme + " floating chat fits a narrow viewport and handles unavailable provider", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.addInitScript(value => localStorage.setItem("naksharix-theme", value), theme);
    await setReady(page, false);
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.getByTestId("ask-ai-astro-launcher").click();
    const dialog = page.getByRole("dialog", { name: "ASK AI ASTRO" });
    await expect(dialog.getByText("AI guidance is temporarily unavailable. Your draft is kept.")).toBeVisible();
    await expect(page.locator("html")).toHaveClass(theme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b).*$/);
    await dialog.getByRole("textbox").fill("Synthetic draft");
    await expect(dialog.getByRole("button", { name: "Send question" })).toBeDisabled();
    const bounds = await dialog.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(375);
    expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(700);
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(() => dialog.evaluate(el => getComputedStyle(el).opacity)).toBe("1");
    const headerContrast = await dialog.locator("[data-astro-header]").evaluate(header => {
      const rgb = (color: string) => color.match(/[\d.]+/g)!.map(Number);
      const lum = (c: number[]) => c.slice(0, 3).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s,v,i) => s + v * [.2126,.7152,.0722][i], 0);
      const background = getComputedStyle(header).backgroundColor;
      const art = header.firstElementChild!;
      const alpha = Number(getComputedStyle(art).opacity);
      // Conservatively measure even a fully white decorative ribbon pixel.
      const worst = rgb(background).slice(0,3).map(v => v * (1-alpha) + 255 * alpha);
      return [...header.querySelectorAll("h2, p")].map(el => {
        const foreground = getComputedStyle(el).color;
        const a = lum(rgb(foreground)), b = lum(worst);
        return { text: el.textContent, foreground, background, decorativeOpacity: alpha, conservativeContrast: (Math.max(a,b)+.05)/(Math.min(a,b)+.05) };
      });
    });
    expect(headerContrast).toHaveLength(2);
    for (const sample of headerContrast) expect(sample.conservativeContrast, sample.text || "header").toBeGreaterThanOrEqual(4.5);
    const composerContrast = await dialog.getByRole("textbox").evaluate(el => {
      const rgb = (color: string) => color.match(/[\d.]+/g)!.map(Number);
      const lum = (c: number[]) => c.slice(0, 3).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s,v,i) => s + v * [.2126,.7152,.0722][i], 0);
      const style = getComputedStyle(el), placeholder = getComputedStyle(el, "::placeholder");
      const background = style.backgroundColor, bg = rgb(background), bgLum = lum(bg);
      const measure = (color: string) => {
        const l = lum(rgb(color));
        return (Math.max(l,bgLum)+.05)/(Math.min(l,bgLum)+.05);
      };
      return { background, foreground: style.color, placeholder: placeholder.color, placeholderOpacity: Number(placeholder.opacity), backgroundOpaque: bg.length === 3 || bg[3] === 1, typedContrast: measure(style.color), placeholderContrast: measure(placeholder.color), colorScheme: style.colorScheme };
    });
    expect(composerContrast.backgroundOpaque).toBe(true);
    expect(composerContrast.background).toBe(theme === "dark" ? "rgb(23, 39, 64)" : "rgb(255, 250, 243)");
    expect(composerContrast.colorScheme).toBe(theme);
    expect(composerContrast.placeholderOpacity).toBe(1);
    expect(composerContrast.typedContrast).toBeGreaterThanOrEqual(4.5);
    expect(composerContrast.placeholderContrast).toBeGreaterThanOrEqual(4.5);
    await writeFile(test.info().outputPath(theme + "-astro-composer-contrast.json"), JSON.stringify(composerContrast, null, 2));
    await page.screenshot({ path: test.info().outputPath(theme + "-astro-expanded.png") });
    await writeFile(test.info().outputPath(theme + "-astro-header-contrast.json"), JSON.stringify(headerContrast, null, 2));
    const audit = await new AxeBuilder({ page }).include('[data-astro-panel]').withRules(["color-contrast", "button-name", "label"]).analyze();
    await writeFile(test.info().outputPath(theme + "-astro-axe.json"), JSON.stringify({ violations: audit.violations, incomplete: audit.incomplete }, null, 2));
    expect(audit.violations, JSON.stringify(audit.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })))).toEqual([]);
    await dialog.getByRole("button", { name: "Close Ask AI Astro" }).click();
    await page.getByTestId("ask-ai-astro-launcher").click();
    await expect(dialog.getByRole("textbox")).toHaveValue("Synthetic draft");
    expect(errors).toEqual([]);
  });
}

test("plain-text attachments remain local until disclosed Send and can be removed", async ({ page, context }) => {
  await setReady(page);
  const origin = new URL(test.info().project.use.baseURL as string).origin;
  await context.addCookies([{ name: "naksharix_csrf", value: "synthetic-astro-csrf", url: origin }]);
  const requests: Record<string, unknown>[] = [];
  await page.route("**/api/ai/chat", route => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ json: { data: { answer: "Synthetic text attachment fixture.", creditUsed: 0 } } });
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByTestId("ask-ai-astro-launcher").click();
  const dialog = page.getByRole("dialog", { name: "ASK AI ASTRO" });
  await expect(dialog.getByText("AI guidance available")).toBeVisible();
  const file = dialog.locator('input[type="file"]');
  await file.setInputFiles({ name: "example.txt", mimeType: "text/plain", buffer: Buffer.from("Synthetic chart note.") });
  await expect(dialog.getByText("Text attachment: example.txt")).toBeVisible();
  expect(requests).toHaveLength(0);
  await dialog.getByRole("button", { name: "Remove attachment" }).click();
  await expect(dialog.getByText("Text attachment: example.txt")).toHaveCount(0);
  await file.setInputFiles({ name: "example.txt", mimeType: "text/plain", buffer: Buffer.from("Synthetic chart note.") });
  await expect(dialog.getByText("Text attachment: example.txt")).toBeVisible();
  await dialog.getByRole("textbox").fill("Explain the supplied note.");
  await expect(dialog.getByRole("checkbox")).toHaveCount(0);
  expect(requests).toHaveLength(0);
  await dialog.getByRole("button", { name: "Send question" }).click();
  await expect(dialog.getByText("Synthetic text attachment fixture.")).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({ consent: true, billing: "free", messages: [{ role: "user", content: "Explain the supplied note.\n\nText attachment:\nSynthetic chart note." }] });
});

test("3D software fallback animates, honors pause and theme, and remains keyboard operable", async ({page})=>{
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype,"getContext",{configurable:true,value:function(this:HTMLCanvasElement,kind:string,...args:unknown[]){
      if(kind==="webgl" && this.closest("[data-astro-wave]"))return null;
      return Reflect.apply(original,this,[kind,...args]);
    }});
  });
  await page.emulateMedia({reducedMotion:"no-preference"});
  await setReady(page);
  await page.goto("/reports",{waitUntil:"domcontentloaded"});
  const launcher=page.getByTestId("ask-ai-astro-launcher");
  const wave=launcher.locator("[data-astro-wave]");
  await expect(wave).toHaveAttribute("data-renderer","software-3d");
  await expect(wave).toHaveAttribute("data-motion","running");
  await expect.poll(()=>wave.getAttribute("data-frames").then(Number)).toBeGreaterThan(3);
  const canvas=wave.locator("canvas:visible");
  const old=await canvas.screenshot();
  await expect.poll(async()=>!(await canvas.screenshot()).equals(old)).toBe(true);
  await launcher.focus();await page.keyboard.press("Enter");
  const dialog=page.getByRole("dialog",{name:"ASK AI ASTRO"});
  await expect(dialog).toBeVisible();
  await expect(wave).toHaveAttribute("data-motion","paused");
  await dialog.getByRole("button",{name:"Pause motion",exact:true}).click();
  await dialog.getByRole("button",{name:"Close Ask AI Astro"}).click();
  await expect(wave).toHaveAttribute("data-motion","paused");
  await launcher.click();
  await dialog.getByRole("button",{name:"Resume motion",exact:true}).click();
  await dialog.getByRole("button",{name:"Close Ask AI Astro"}).click();
  await expect(wave).toHaveAttribute("data-motion","running");
  await page.emulateMedia({reducedMotion:"reduce"});
  await expect(wave).toHaveAttribute("data-motion","paused");
  const frozen=await canvas.screenshot();
  await page.waitForTimeout(180);
  expect((await canvas.screenshot()).equals(frozen)).toBe(true);
  const beforeTheme=await wave.getAttribute("data-theme");
  await page.evaluate(()=>document.documentElement.classList.toggle("dark"));
  await expect(wave).toHaveAttribute("data-theme",beforeTheme==="dark"?"light":"dark");
  expect((await canvas.screenshot()).equals(frozen)).toBe(false);
});

test("browser tab advertises the actual Naksharix brand icon across public pages", async ({ page }) => {
  for (const path of ["/", "/reports"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const icon = page.locator('link[rel="icon"]');
    await expect(icon).toHaveCount(1);
    await expect(icon).toHaveAttribute("href", "/brand-icon-v1.png");
    await expect(icon).toHaveAttribute("type", "image/png");
    await expect(icon).toHaveAttribute("sizes", "96x96");
  }
  const response = await page.request.get("/brand-icon-v1.png");
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("image/png");
  const actual = await response.body();
  const sharp = (await import("sharp")).default;
  const metadata = await sharp(actual).metadata();
  expect(metadata.format).toBe("png");
  expect(metadata.width).toBe(96);
  expect(metadata.height).toBe(96);
  const source = await page.request.get("/images/naksharix-final-logo-symbol.png");
  expect(source.ok()).toBe(true);
  const expected = await sharp(await source.body())
    .resize(96, 96, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png().toBuffer();
  expect(actual.equals(expected)).toBe(true);
  await writeFile(test.info().outputPath("naksharix-brand-icon.png"), actual);
});

test("compact 3D remains compositing-safe at wide viewport and during theme changes", async ({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(Navigator.prototype,"maxTouchPoints",{configurable:true,get:()=>1});
  });
  await page.emulateMedia({reducedMotion:"no-preference"});
  await setReady(page);
  for(const width of [390,1440]){
    await page.setViewportSize({width,height:900});
    await page.goto("/",{waitUntil:"domcontentloaded"});
    const launcher=page.getByTestId("ask-ai-astro-launcher");
    const wave=launcher.locator("[data-astro-wave]");
    await expect(wave).toHaveAttribute("data-renderer","software-3d");
    await expect(wave).toHaveAttribute("data-mesh-vertices","820");
    await expect.poll(()=>wave.getAttribute("data-frames").then(Number)).toBeGreaterThan(3);
    expect(await wave.evaluate(el=>getComputedStyle(el).filter)).toBe("none");
    expect(await launcher.evaluate(el=>getComputedStyle(el).perspective)).toBe("none");
    await page.evaluate(()=>document.documentElement.classList.toggle("dark"));
    await expect.poll(()=>wave.evaluate(el=>getComputedStyle(el).filter)).toBe("none");
    await expect.poll(()=>wave.getAttribute("data-theme")).toBe(await page.evaluate(()=>document.documentElement.classList.contains("dark")?"dark":"light"));
    const frames=Number(await wave.getAttribute("data-frames"));
    await expect.poll(()=>wave.getAttribute("data-frames").then(Number)).toBeGreaterThan(frames);
    await expect(page.locator(".nx-approved-home")).toBeVisible();
  }
});

test("reduced-motion pause and resume stay synchronized when a media change event is missed", async ({page})=>{
  // Keep the real media-query matches value but deliberately suppress the
  // notification. The old scheduler froze its frames while reporting running.
  await page.addInitScript(()=>{
    const original=window.matchMedia.bind(window);
    window.matchMedia=(query:string)=>{
      const media=original(query);
      if(query==="(prefers-reduced-motion: reduce)"){
        const add=media.addEventListener.bind(media);
        Object.defineProperty(media,"addEventListener",{configurable:true,value:(type:string,...args:unknown[])=>{
          if(type!=="change")Reflect.apply(add,media,[type,...args]);
        }});
      }
      return media;
    };
  });
  await page.emulateMedia({reducedMotion:"no-preference"});
  await setReady(page);
  await page.goto("/reports",{waitUntil:"domcontentloaded"});
  const wave=page.getByTestId("ask-ai-astro-launcher").locator("[data-astro-wave]");
  await expect(wave).toHaveAttribute("data-motion","running");
  await expect.poll(()=>wave.getAttribute("data-frames").then(Number)).toBeGreaterThan(5);
  await page.emulateMedia({reducedMotion:"reduce"});
  await expect.poll(()=>page.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
  await expect(wave).toHaveAttribute("data-motion","paused");
  const frozen=await wave.getAttribute("data-frames");
  const canvas=wave.locator("canvas:visible");
  const still=await canvas.screenshot();
  await page.waitForTimeout(400);
  await expect(wave).toHaveAttribute("data-frames",frozen!);
  expect((await canvas.screenshot()).equals(still)).toBe(true);
  await page.emulateMedia({reducedMotion:"no-preference"});
  await expect(wave).toHaveAttribute("data-motion","running");
  await expect.poll(()=>wave.getAttribute("data-frames").then(Number)).toBeGreaterThan(Number(frozen)+3);
});
