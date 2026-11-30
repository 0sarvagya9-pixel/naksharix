"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium, firefox, webkit, devices } = require("playwright");
const ORIGIN = "https://www.naksharix.com";
const PROMPT = "What is a Vedic birth chart? Explain in two short sentences.";
const EXPECTED = process.env.EXPECTED_SHA;
const OUT = path.resolve(".qa-astro-live");
const receipt = { expectedSha: EXPECTED, origin: ORIGIN, checks: [], paidRequests: 0, chatAttempts: 0, actualAiRequests: 0, scope: "live browser UI; synthetic intercepted 503 and answer; not live provider acceptance", blockedRequests: 0, state: "RUNNING" };

function requestClass(rawUrl, method) {
  const url = new URL(rawUrl);
  if (url.origin !== ORIGIN) return "block";
  if (method === "GET" || method === "HEAD") return "read";
  if (method === "POST" && url.pathname === "/api/ai/chat") return "chat";
  return "block";
}
function validChat(body) {
  return body?.consent === true && body?.billing === "free" &&
    !Object.prototype.hasOwnProperty.call(body, "creditRequestId") &&
    body?.language === "en" && Array.isArray(body?.messages) &&
    body.messages.length === 1 && body.messages[0]?.role === "user" &&
    body.messages[0]?.content === PROMPT && !body.kundliContext;
}
function check(name, condition, data) {
  assert.ok(condition, name);
  receipt.checks.push({ name, status: "PASS", ...(data === undefined ? {} : { data }) });
  console.log("PASS", name);
}
async function release(stage) {
  const response = await fetch(ORIGIN + "/api/release", { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200);
  const result = (await response.json()).data;
  check(stage + " exact production identity", result?.commitSha === EXPECTED && result?.branch === "complete-production-polish" && result?.environment === "production", result);
}
async function visible(locator) { await locator.waitFor({ state: "visible", timeout: 20000 }); }
async function poll(fn, message, timeout = 20000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if (await fn()) return;
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(message);
}
async function screenshot(page, name) {
  await page.screenshot({ path: path.join(OUT, name + ".png"), animations: "disabled" });
}
async function openPanel(page) {
  const launcher = page.getByTestId("ask-ai-astro-launcher");
  await visible(launcher);
  await poll(() => launcher.locator("img").evaluate(img => img.complete && img.naturalWidth > 0), "Wave asset failed to render");
  assert.equal((await launcher.innerText()).trim(), "");
  assert.equal(await launcher.getAttribute("aria-expanded"), "false");
  await launcher.click();
  const dialog = page.getByRole("dialog", { name: "ASK AI ASTRO", exact: true });
  await visible(dialog);
  await poll(() => dialog.evaluate(el => getComputedStyle(el).opacity === "1"), "Dialog animation did not settle");
  await visible(dialog.getByText("AI guidance available", { exact: true }));
  return { launcher, dialog };
}
async function contrast(dialog) {
  const samples = await dialog.locator("[data-astro-header]").evaluate(header => {
    const rgb = s => s.match(/[\d.]+/g).map(Number);
    const lum = c => c.slice(0,3).map(x => x/255).map(x => x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4).reduce((sum,x,i) => sum + x*[.2126,.7152,.0722][i],0);
    const background = getComputedStyle(header).backgroundColor;
    const alpha = Number(getComputedStyle(header.firstElementChild).opacity);
    const worst = rgb(background).slice(0,3).map(v => v*(1-alpha)+255*alpha);
    return [...header.querySelectorAll("h2,p")].map(el => {
      const color = getComputedStyle(el).color, a = lum(rgb(color)), b = lum(worst);
      return { text: el.textContent, color, background, decorativeOpacity: alpha, conservativeContrast: (Math.max(a,b)+.05)/(Math.min(a,b)+.05) };
    });
  });
  assert.equal(samples.length,2);
  assert.ok(samples.every(s => Number.isFinite(s.conservativeContrast) && s.conservativeContrast >= 4.5));
  return samples;
}
async function browserCase(engine, label, options, theme, send) {
  const browser = await engine.launch({ headless: true, ...(label === "chromium" ? { args: ["--no-sandbox"] } : {}) });
  let allowChat = false, invalid = false;
  const pageErrors = [];
  const context = await browser.newContext({ ...options, locale: "en-IN", serviceWorkers: "block", reducedMotion: "reduce" });
  try {
    await context.addInitScript(value => { localStorage.setItem("naksharix-theme",value); }, theme);
    await context.route("**/*", async route => {
      const req = route.request(), cls = requestClass(req.url(),req.method());
      if (cls === "read") return route.continue();
      if (cls === "chat") {
        if (!send || !allowChat || receipt.chatAttempts >= 2) { invalid = true; return route.abort(); }
        const body = req.postDataJSON();
        if (!validChat(body) || !req.headers()["x-csrf-token"]) { invalid = true; return route.abort(); }
        receipt.chatAttempts += 1;
        // Intercept in the browser only. Never send this POST to production.
        if(receipt.chatAttempts===1)return route.fulfill({status:503,json:{error:"Synthetic provider-unavailable fixture"}});
        return route.fulfill({status:200,json:{data:{answer:"Synthetic UI QA fixture — not an actual AI-generated answer.",creditUsed:0}}});
      }
      receipt.blockedRequests += 1;
      return route.abort();
    });
    const page = await context.newPage();
    page.on("pageerror", error => pageErrors.push(error.message));
    const initial = await page.goto(ORIGIN+"/", { waitUntil: "domcontentloaded", timeout: 30000 });
    check(label + " home HTTP 200", initial?.status() === 200);
    await poll(() => page.evaluate(t => document.documentElement.classList.contains("dark") === (t === "dark"),theme), "Theme did not settle");
    const initialLauncher = page.getByTestId("ask-ai-astro-launcher");
    await visible(initialLauncher);
    await poll(() => initialLauncher.locator("img").evaluate(img => img.complete && img.naturalWidth > 0), "Launcher image not ready");
    await screenshot(page, label+"-"+theme+"-collapsed");
    const { launcher, dialog } = await openPanel(page);
    const rect = await dialog.boundingBox(), viewport = page.viewportSize();
    check(label+"-"+theme+" panel within viewport", !!rect && !!viewport && rect.x >= 0 && rect.y >= 0 && rect.x+rect.width <= viewport.width+1 && rect.y+rect.height <= viewport.height+1, rect);
    check(label+"-"+theme+" title and subtitle contrast", true, await contrast(dialog));
    const composer = await dialog.getByRole("textbox").evaluate(el => {
      const rgb = s => s.match(/[\d.]+/g).map(Number);
      const lum = c => c.slice(0,3).map(x => x/255).map(x => x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4).reduce((sum,x,i) => sum + x*[.2126,.7152,.0722][i],0);
      const s = getComputedStyle(el), p = getComputedStyle(el,"::placeholder");
      const bg = rgb(s.backgroundColor), l = lum(bg);
      const ratio = color => (Math.max(l,lum(rgb(color)))+.05)/(Math.min(l,lum(rgb(color)))+.05);
      return {background:s.backgroundColor,foreground:s.color,placeholder:p.color,placeholderOpacity:Number(p.opacity),opaque:bg.length===3||bg[3]===1,typedContrast:ratio(s.color),placeholderContrast:ratio(p.color),colorScheme:s.colorScheme};
    });
    check(label+"-"+theme+" opaque composer and both text contrasts", composer.opaque && composer.background === (theme==="dark"?"rgb(23, 39, 64)":"rgb(255, 250, 243)") && composer.colorScheme===theme && composer.placeholderOpacity===1 && composer.typedContrast>=4.5 && composer.placeholderContrast>=4.5, composer);

    const promo = page.locator('dialog[aria-labelledby="kumbh-promo-title"]');
    check(label+" eligible existing promotion attached before delay", await promo.count()===1 && await promo.getAttribute("open")===null);
    await page.waitForTimeout(5500);
    check(label+" automatic Kumbh promotion does not interrupt active chat", await promo.getAttribute("open")===null && await dialog.isVisible() && await page.evaluate(()=>sessionStorage.getItem("naksharix:kumbh-2027:home-promo:v1"))===null);
    await dialog.getByRole("button",{name:"Close Ask AI Astro"}).click({trial:true,timeout:5000});
    await screenshot(page, label+"-"+theme+"-expanded");
    if (send) {
      const input = dialog.getByRole("textbox");
      const consent = dialog.getByRole("checkbox");
      const sendButton = dialog.getByRole("button", {name:"Send question"});
      await input.fill(PROMPT);
      await sendButton.click();
      await visible(dialog.getByRole("alert"));
      check("No request before consent", receipt.chatAttempts === 0 && !invalid && /consent/i.test(await dialog.getByRole("alert").innerText()));
      await consent.check();
      allowChat = true;
      const responsePromise = page.waitForResponse(r => r.url() === ORIGIN+"/api/ai/chat" && r.request().method() === "POST", {timeout: 45000});
      await sendButton.click();
      const response = await responsePromise;
      assert.equal(response.status(),503,"Injected failure fixture must reach the client");
      await visible(dialog.getByRole("alert"));
      check("Intercepted 503 displays recovery copy and preserves draft", /temporarily unavailable/i.test(await dialog.getByRole("alert").innerText()) && (await input.inputValue())===PROMPT && receipt.chatAttempts===1);
      await screenshot(page,"chromium-intercepted-provider-error");
      const recoveryPromise = page.waitForResponse(r => r.url() === ORIGIN+"/api/ai/chat" && r.request().method() === "POST", {timeout: 20000});
      await sendButton.click();
      const recoveredResponse = await recoveryPromise;
      allowChat = false;
      assert.equal(recoveredResponse.status(),200,"Synthetic answer fixture must reach client");
      const data = (await recoveredResponse.json()).data;
      assert.equal(data?.creditUsed,0);
      assert.ok(typeof data?.answer === "string" && data.answer.trim().length > 0);
      const answer = data.answer.trim();
      const rendered = dialog.locator('[data-astro-message="assistant"] p').last();
      await poll(async () => (await rendered.textContent({timeout: 5000})).trim() === answer,"Synthetic answer not rendered");
      check("Intercepted synthetic answer rendered; no external AI call", receipt.chatAttempts === 2 && !invalid && receipt.actualAiRequests===0, { http:recoveredResponse.status(), creditUsed:data.creditUsed, answer });
      await screenshot(page,"chromium-synthetic-ui-answer");
      await dialog.getByRole("button",{name:"Close Ask AI Astro"}).click();
      await poll(() => dialog.count().then(n => n === 0),"Panel did not minimize");
      await launcher.click(); await visible(dialog);
      await poll(async () => (await dialog.locator('[data-astro-message="assistant"] p').last().textContent({timeout:5000})).trim() === answer,"Answer lost after minimize");
      check("Minimize retains fixture conversation", await dialog.getByRole("checkbox").isChecked());
      await dialog.getByRole("link",{name:"Privacy",exact:true}).click();
      await page.waitForURL("**/privacy-policy",{timeout:20000});
      await visible(dialog);
      check("Client navigation retains conversation", (await dialog.locator('[data-astro-message="assistant"] p').last().textContent()).trim() === answer);
      await dialog.getByRole("button",{name:"New chat"}).click();
      check("New chat clears answer and processing consent", await dialog.locator('[data-astro-message]').count() === 0 && !await dialog.getByRole("checkbox").isChecked());
      for (const route of ["/cart","/login","/ai-astrologer"]) {
        const result = await page.goto(ORIGIN+route,{waitUntil:"domcontentloaded",timeout:30000});
        check("Protected surface exclusion "+route, result?.status() === 200 && await page.getByTestId("ask-ai-astro-launcher").count() === 0);
      }
      await page.goto(ORIGIN+"/hi",{waitUntil:"domcontentloaded",timeout:30000});
      await visible(page.getByRole("button",{name:"AI ज्योतिष चैट खोलें",exact:true}));
      check("Hindi public launcher", true);
    } else {
      await dialog.getByRole("button",{name:"Close Ask AI Astro"}).click();
      await poll(() => dialog.count().then(n => n === 0),"Panel did not minimize");
      check(label+" minimize", await launcher.getAttribute("aria-expanded") === "false");
    }
    check(label+" no page errors or unauthorized chat request", !pageErrors.length && !invalid, pageErrors);
  } finally { await context.close(); await browser.close(); }
}
async function main() {
  await fs.mkdir(OUT,{recursive:true});
  if (process.argv.includes("--self-test")) {
    assert.equal(requestClass(ORIGIN+"/api/ai/chat","POST"),"chat");
    assert.equal(requestClass(ORIGIN+"/api/ai/status","GET"),"read");
    assert.equal(requestClass(ORIGIN+"/api/payments/razorpay/verify","POST"),"block");
    assert.equal(requestClass("https://example.com/api/ai/chat","POST"),"block");
    const body={consent:true,billing:"free",language:"en",messages:[{role:"user",content:PROMPT}]};
    assert.equal(validChat(body),true);
    for (const changed of [{consent:false},{billing:"credit"},{creditRequestId:"x"},{messages:[]},{kundliContext:"private"}]) assert.equal(validChat({...body,...changed}),false);
    await fs.writeFile(path.join(OUT,"offline-controls.json"),JSON.stringify({ status:"PASS", scope:"request guard only; not live AI" }));
    return;
  }
  assert.match(EXPECTED,/^[a-f0-9]{40}$/);
  try {
    await release("Before");
    await browserCase(chromium,"chromium",{viewport:{width:1440,height:900}},"light",true);
    await browserCase(firefox,"firefox",{viewport:{width:1280,height:800}},"dark",false);
    await browserCase(webkit,"webkit-iphone",{...devices["iPhone 13"]},"light",false);
    // Separate clean visitor: the original promotion still works when there is no open chat.
    const promoBrowser=await chromium.launch({headless:true,args:["--no-sandbox"]});
    try{
      const context=await promoBrowser.newContext({viewport:{width:1440,height:900},serviceWorkers:"block",reducedMotion:"reduce"});
      await context.route("**/*",route=>requestClass(route.request().url(),route.request().method())==="read"?route.continue():route.abort());
      const page=await context.newPage();
      await page.goto(ORIGIN+"/",{waitUntil:"domcontentloaded"});
      const promo=page.locator('dialog[aria-labelledby="kumbh-promo-title"][open]');
      await visible(promo);
      await screenshot(page,"ordinary-kumbh-promotion");
      await promo.getByRole("button",{name:"Close Kumbh promotion"}).click();
      await poll(()=>promo.count().then(n=>n===0),"Ordinary promo did not dismiss");
      check("Ordinary Kumbh promotion remains visible and dismissible without active chat",await page.evaluate(()=>sessionStorage.getItem("naksharix:kumbh-2027:home-promo:v1"))==="shown");
      await context.close();
    }finally{await promoBrowser.close();}
    await release("After");
    check("Exactly two intercepted fixtures and zero actual AI or paid requests",receipt.chatAttempts===2 && receipt.actualAiRequests===0 && receipt.paidRequests===0);
    receipt.state="PASS";
  } catch (error) {
    receipt.state="FAIL";
    receipt.failure=String(error?.message||error);
    throw error;
  } finally {
    await fs.writeFile(path.join(OUT,"receipt.json"),JSON.stringify(receipt,null,2));
  }
}
main().catch(error=>{ console.error(error); process.exitCode=1; });
