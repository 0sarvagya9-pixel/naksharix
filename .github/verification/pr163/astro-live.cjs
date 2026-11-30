"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium, firefox, webkit, devices } = require("playwright");
const ORIGIN = "https://www.naksharix.com";
const PROMPT = "What is a Vedic birth chart? Explain in two short sentences.";
const EXPECTED = process.env.EXPECTED_SHA;
const OUT = path.resolve(".qa-astro-live");
const receipt = { expectedSha: EXPECTED, origin: ORIGIN, checks: [], paidRequests: 0, chatAttempts: 0, actualAiRequests: 0, scope: "deployed 3D motion and UI (intercepted fixtures), plus one separately recorded actual free provider request", blockedRequests: 0, state: "RUNNING" };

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
async function health(stage) {
  const response=await fetch(ORIGIN+"/api/health",{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)});
  const data=(await response.json()).data;
  check(stage+" production health",response.status===200&&data?.status==="ok"&&data?.checks?.app==="ok"&&data?.checks?.database==="ok"&&data?.checks?.redis!=="error",data);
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
  const wave=launcher.locator("[data-astro-wave]");
  await poll(async()=>/^(webgl|software-3d)$/.test(await wave.getAttribute("data-renderer")||"") && Number(await wave.getAttribute("data-frames"))>0, "3D mesh failed to render");
  check("Launcher has only actual ribbon mesh, no image or symbol", await launcher.locator("img, svg").count()===0 && await wave.getAttribute("data-mesh-vertices")===(await page.evaluate(()=>matchMedia("(pointer: coarse), (max-width: 600px)").matches||navigator.maxTouchPoints>0)?"820":"2052"));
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
  const context = await browser.newContext({ ...options, locale: "en-IN", serviceWorkers: "block", reducedMotion: "no-preference" });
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
    const favicon = await page.locator('link[rel="icon"]').evaluateAll(nodes => nodes.map(el=>({href:el.getAttribute("href"),type:el.getAttribute("type"),sizes:el.getAttribute("sizes")})));
    check(label+"-"+theme+" deployed branded favicon metadata",favicon.length===1&&favicon[0].href==="/brand-icon-v1.png"&&favicon[0].type==="image/png"&&favicon[0].sizes==="96x96",favicon);
    const iconResponse=await context.request.get(ORIGIN+"/brand-icon-v1.png",{timeout:20000,maxRedirects:0});
    const iconBytes=await iconResponse.body();
    check(label+"-"+theme+" actual favicon PNG 96x96",iconResponse.status()===200&&/^image\/png(?:;|$)/i.test(iconResponse.headers()["content-type"]||"")&&iconBytes.length>24&&iconBytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&iconBytes.readUInt32BE(16)===96&&iconBytes.readUInt32BE(20)===96,{http:iconResponse.status(),bytes:iconBytes.length});
    const decodedIcon=await page.evaluate(async()=>{const image=new Image();image.src="/brand-icon-v1.png";await image.decode();const canvas=document.createElement("canvas");canvas.width=96;canvas.height=96;const ctx=canvas.getContext("2d");ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,96,96).data;let visible=0,transparent=0;for(let i=3;i<pixels.length;i+=4){if(pixels[i]>0)visible++;if(pixels[i]===0)transparent++;}return {width:image.naturalWidth,height:image.naturalHeight,visible,transparent};});
    check(label+"-"+theme+" browser decodes nonblank transparent brand icon",decodedIcon.width===96&&decodedIcon.height===96&&decodedIcon.visible>0&&decodedIcon.transparent>0,decodedIcon);
    await fs.writeFile(path.join(OUT,label+"-"+theme+"-favicon.png"),iconBytes);

    await poll(() => page.evaluate(t => document.documentElement.classList.contains("dark") === (t === "dark"),theme), "Theme did not settle");
    const initialLauncher = page.getByTestId("ask-ai-astro-launcher");
    await visible(initialLauncher);
    await poll(async()=>/^(webgl|software-3d)$/.test(await initialLauncher.locator("[data-astro-wave]").getAttribute("data-renderer")||""), "3D launcher not ready");
    await screenshot(page, label+"-"+theme+"-collapsed");
    const { launcher, dialog } = await openPanel(page);
    const wave=launcher.locator("[data-astro-wave]");
    await poll(async()=>await wave.getAttribute("data-motion")==="paused","Open chat did not pause ribbon");
    check(label+" uses rendered 3D geometry with motion paused in chat", await wave.getAttribute("data-mesh-vertices")===(await page.evaluate(()=>matchMedia("(pointer: coarse), (max-width: 600px)").matches||navigator.maxTouchPoints>0)?"820":"2052") && (label!=="webkit-iphone"||await wave.getAttribute("data-renderer")==="software-3d"), {renderer:await wave.getAttribute("data-renderer"),vertices:await wave.getAttribute("data-mesh-vertices")});
    check(label+" checkbox removed and disclosed Send remains visible",await dialog.getByRole("checkbox").count()===0 && await dialog.getByText("By sending, you agree to Gemini processing your question and any attached text.",{exact:true}).isVisible());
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
      const sendButton = dialog.getByRole("button", {name:"Send question"});
      await input.fill(PROMPT);
      check("No request while typing; processing disclosure tied to Send", receipt.chatAttempts === 0 && !invalid && await sendButton.getAttribute("aria-describedby")==="nx-astro-processing");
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
      await checkMotion(page,launcher,label+"-"+theme,true);
      await launcher.click(); await visible(dialog);
      await poll(async () => (await dialog.locator('[data-astro-message="assistant"] p').last().textContent({timeout:5000})).trim() === answer,"Answer lost after minimize");
      check("Minimize retains fixture conversation without checkbox", await dialog.getByRole("checkbox").count()===0);
      await dialog.getByRole("link",{name:"Privacy",exact:true}).click();
      await page.waitForURL("**/privacy-policy",{timeout:20000});
      await visible(dialog);
      check("Client navigation retains conversation", (await dialog.locator('[data-astro-message="assistant"] p').last().textContent()).trim() === answer);
      await dialog.getByRole("button",{name:"New chat"}).click();
      check("New chat clears answer and draft", await dialog.locator('[data-astro-message]').count() === 0 && (await dialog.getByRole("textbox").inputValue())==="");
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
      await checkMotion(page,launcher,label+"-"+theme,false);
    }
    check(label+" no page errors or unauthorized chat request", !pageErrors.length && !invalid, pageErrors);
  } finally { await context.close(); await browser.close(); }
}
async function checkMotion(page,launcher,label,manualPause){
  const wave=launcher.locator("[data-astro-wave]"),canvas=wave.locator("canvas:visible");
  await poll(async()=>await wave.getAttribute("data-motion")==="running","Ribbon did not resume");
  const first=await canvas.screenshot();
  const frame=Number(await wave.getAttribute("data-frames"));
  await poll(async()=>Number(await wave.getAttribute("data-frames"))>frame+4,"Renderer frames did not advance");
  const second=await canvas.screenshot();
  check(label+" continuous 3D motion changes rendered pixels",!first.equals(second));
  await fs.writeFile(path.join(OUT,label+"-motion-frame-a.png"),first);
  await fs.writeFile(path.join(OUT,label+"-motion-frame-b.png"),second);
  if(manualPause){
    await launcher.focus();
    await page.keyboard.press("Enter");
    const panel=page.getByRole("dialog",{name:"ASK AI ASTRO",exact:true});
    await visible(panel);
    check("Keyboard opens the real Astro launcher",await launcher.getAttribute("aria-expanded")==="true");
    await panel.getByRole("button",{name:"Pause motion",exact:true}).click();
    await panel.getByRole("heading",{name:"ASK AI ASTRO"}).focus();
    await page.keyboard.press("Escape");
    await poll(()=>panel.count().then(n=>n===0),"Escape did not minimize");
    await poll(async()=>await wave.getAttribute("data-motion")==="paused","Manual pause did not persist");
    // The real launcher has a finite 180ms hover/focus filter transition.
    // Escape focus and 3D frame stability must each pass independently; sample
    // visible pixels only after that existing CSS transition has completed.
    await poll(()=>launcher.evaluate(el=>document.activeElement===el),"Escape did not restore launcher focus");
    check("Escape restores launcher focus",await launcher.evaluate(el=>document.activeElement===el));
    const pausedFrame=await wave.getAttribute("data-frames");
    await poll(()=>wave.evaluate(el=>el.getAnimations().every(a=>!a.pending&&a.playState!=="running")),"Finite launcher CSS transitions did not settle");
    const manualStill=await canvas.screenshot();
    await page.waitForTimeout(250);
    const manualAfter=await canvas.screenshot();
    check("Manual pause preserves actual renderer frame counter",await wave.getAttribute("data-frames")===pausedFrame,{before:pausedFrame,after:await wave.getAttribute("data-frames")});
    await fs.writeFile(path.join(OUT,label+"-manual-pause-a.png"),manualStill);
    await fs.writeFile(path.join(OUT,label+"-manual-pause-b.png"),manualAfter);
    check("Manual pause freezes ribbon pixels after finite focus transition",manualStill.equals(manualAfter));
    await launcher.click();
    await visible(panel);
    await panel.getByRole("button",{name:"Resume motion",exact:true}).click();
    await panel.getByRole("button",{name:"Close Ask AI Astro"}).click();
    await poll(async()=>await wave.getAttribute("data-motion")==="running","Manual resume failed");
  }
  await page.emulateMedia({reducedMotion:"reduce"});
  await poll(async()=>await wave.getAttribute("data-motion")==="paused","Reduced motion did not stop");
  const frozen=await canvas.screenshot();await page.waitForTimeout(200);
  check(label+" reduced motion freezes actual rendered pixels",frozen.equals(await canvas.screenshot()));
}
async function realProvider(){
  const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
  const context=await browser.newContext({viewport:{width:1440,height:900},locale:"en-IN",serviceWorkers:"block",reducedMotion:"reduce"});
  let allowed=false,invalid=false;
  try{
    await context.route("**/*",async route=>{
      const req=route.request(),cls=requestClass(req.url(),req.method());
      if(cls==="read")return route.continue();
      if(cls==="chat" && allowed && receipt.actualAiRequests===0 && validChat(req.postDataJSON()) && !!req.headers()["x-csrf-token"]){
        receipt.actualAiRequests++;
        return route.continue();
      }
      if(cls==="chat")invalid=true;
      return route.abort();
    });
    const page=await context.newPage();
    await page.goto(ORIGIN+"/reports",{waitUntil:"domcontentloaded",timeout:30000});
    const {dialog}=await openPanel(page);
    const input=dialog.getByRole("textbox");
    await input.fill(PROMPT);
    check("Actual provider test has no pre-send request or checkbox",receipt.actualAiRequests===0 && !invalid && await dialog.getByRole("checkbox").count()===0);
    allowed=true;
    const responsePromise=page.waitForResponse(r=>r.url()===ORIGIN+"/api/ai/chat"&&r.request().method()==="POST",{timeout:45000});
    await dialog.getByRole("button",{name:"Send question"}).click();
    const response=await responsePromise.catch(error=>{
      if(error?.name!=="TimeoutError")throw error;
      return null;
    });allowed=false;
    if(!response){
      await visible(dialog.getByRole("alert"));
      check("Actual provider response unconfirmed after one permitted free request; draft preserved",receipt.actualAiRequests===1&&!invalid&&await input.inputValue()===PROMPT);
      receipt.provider={state:"UNCONFIRMED",http:null,reason:"No HTTP response observed within 45 seconds",paidRequests:0};
      await screenshot(page,"actual-provider-unconfirmed");
      return;
    }
    const data=(await response.json().catch(()=>null))?.data;
    if(response.status()===200){
      assert.equal(data?.creditUsed,0);
      assert.ok(typeof data?.answer==="string"&&data.answer.trim());
      await poll(async()=>await dialog.locator('[data-astro-message="assistant"] p').last().textContent({timeout:5000})===data.answer.trim(),"Actual answer not rendered");
      check("Real Gemini response rendered with zero paid credits",receipt.actualAiRequests===1&&!invalid,{http:200,creditUsed:0,answer:data.answer.trim()});
      receipt.provider={state:"PASS",http:200,paidCredits:0};
      await screenshot(page,"actual-gemini-answer");
    }else{
      await visible(dialog.getByRole("alert"));
      check("Actual provider failure is visible and draft preserved",await input.inputValue()===PROMPT&&receipt.actualAiRequests===1&&!invalid,{http:response.status()});
      receipt.provider={state:"FAIL",http:response.status(),paidRequests:0};
      await screenshot(page,"actual-provider-unavailable");
    }
  }finally{await context.close();await browser.close();}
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
    await health("Before");
    const failures=[];
    const isolatedCase=async(name,fn)=>{
      try{await fn();}
      catch(error){
        const failure={case:name,error:String(error?.message||error)};
        failures.push(failure);
        receipt.checks.push({name,status:"FAIL",data:failure});
        console.error("FAIL",name,failure.error);
      }
    };
    await isolatedCase("chromium-light",()=>browserCase(chromium,"chromium",{viewport:{width:1440,height:900}},"light",true));
    await isolatedCase("firefox-dark",()=>browserCase(firefox,"firefox",{viewport:{width:1280,height:800}},"dark",false));
    await isolatedCase("webkit-iphone-light",()=>browserCase(webkit,"webkit-iphone",{...devices["iPhone 13"]},"light",false));
    await isolatedCase("webkit-iphone-dark",()=>browserCase(webkit,"webkit-iphone",{...devices["iPhone 13"]},"dark",false));
    // Separate clean visitor: the original promotion still works when there is no open chat.
    await isolatedCase("ordinary-promotion",async()=>{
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
    });
    await release("After");
    await isolatedCase("fixture-request-accounting",async()=>check("Exactly two intercepted fixtures and zero actual AI or paid requests",receipt.chatAttempts===2 && receipt.actualAiRequests===0 && receipt.paidRequests===0));
    receipt.uiState=failures.length?"FAIL":"PASS";
    // Provider acceptance is independent of UI visual failures; still allow
    // exactly one guarded free provider request, with unchanged request policy.
    assert.equal(receipt.actualAiRequests,0);
    assert.equal(receipt.paidRequests,0);
    await isolatedCase("actual-provider",realProvider);
    await release("After provider test");
    await health("After");
    receipt.failures=failures;
    receipt.state=failures.length?"FAIL":receipt.provider?.state==="PASS"?"PASS":"PROVIDER_BLOCKED";
    if(receipt.state!=="PASS")process.exitCode=2;
  } catch (error) {
    receipt.state="FAIL";
    receipt.failure=String(error?.message||error);
    throw error;
  } finally {
    await fs.writeFile(path.join(OUT,"receipt.json"),JSON.stringify(receipt,null,2));
  }
}
main().catch(error=>{ console.error(error); process.exitCode=1; });
