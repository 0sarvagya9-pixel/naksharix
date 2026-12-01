import assert from "node:assert/strict";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import path from "node:path";
const require = createRequire(import.meta.url), ts = require("typescript"), { chromium } = require("playwright"), { expect } = require("@playwright/test");
const root = process.cwd(), modules = new Map();
const external = new Set(["react", "@/components/ui/button", "@/components/section", "@/lib/utils", "@/lib/security/csrf", "@/lib/auth/jwt", "@/lib/auth/roles", "@/lib/business-integrations/white-label/guards", "next/navigation", "next/headers"]);
function locate(spec, from) {
  if (external.has(spec)) return "external:" + spec;
  if (spec.startsWith("@/") || spec.startsWith(".")) { const target = spec.startsWith("@/") ? path.join(root, spec.slice(2)) : path.resolve(path.dirname(from), spec); for (const file of [target, target + ".ts", target + ".tsx", target + ".js"]) if (existsSync(file)) return file; throw Error("Missing " + spec); }
  return createRequire(from).resolve(spec);
}
function bundle(file) {
  if (file.startsWith("external:") || modules.has(file)) return;
  const raw = readFileSync(file, "utf8"), source = /\.(?:tsx?|mjs)$/.test(file) ? ts.transpileModule(raw, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React, esModuleInterop: true } }).outputText : raw;
  const item = { source, deps: {} }; modules.set(file, item);
  for (const match of source.matchAll(/\brequire\(["']([^"']+)["']\)/g)) { const target = locate(match[1], file); item.deps[match[1]] = target; bundle(target); }
}
const owner = path.join(root, "app/business-workspace/branding/page.tsx"), admin = path.join(root, "app/admin/business-branding/page.tsx"), provider = path.join(root, "components/language-provider.tsx"), copy = path.join(root, "lib/business-integrations/white-label/workspace-copy.ts");
for (const file of [owner, admin, provider, copy]) bundle(file);
const definitions = [...modules].map(([id, item]) => JSON.stringify(id) + ":{deps:" + JSON.stringify(item.deps) + ",run:function(module,exports,require){" + item.source + "}}").join(",");
const now = new Date(), future = new Date(now.getTime() + 30 * 86400000).toISOString(), later = new Date(now.getTime() + 60 * 86400000).toISOString();
const logo = await require("sharp")({ create: { width: 16, height: 16, channels: 4, background: "#70283d" } }).png().toBuffer();
const document = await require("pdf-lib").PDFDocument.create(); for (let index = 0; index < 4; index++) document.addPage();
const pdfBytes = Buffer.from(await document.save()), checksum = createHash("sha256").update(pdfBytes).digest("hex");
const brand = { id: "brand", tenantId: "tenant", version: 1, displayName: "Synthetic Brand", licenceReference: "SYNTHETIC-LICENCE", assetHash: createHash("sha256").update(logo).digest("hex"), status: "APPROVED", approvedAt: now.toISOString(), revokedAt: null, createdAt: now.toISOString() };
const grant = { id: "grant", tenantId: "tenant", scope: "premium-report-branding", contractReference: "SYNTHETIC-CONTRACT", allowOwnedReportDerivatives: true, expiresAt: future, status: "ACTIVE", createdAt: now.toISOString() };
const domain = { id: "domain", tenantId: "tenant", hostname: "brand.example.com", status: "PENDING", challengeVersion: 1, challengeExpiresAt: future, verifiedAt: null, verifiedUntil: null, revokedAt: null, createdAt: now.toISOString() };
const preview = { id: "preview", tenantId: "tenant", profileId: "brand", grantId: "grant", requestId: "12345678-1234-4123-8123-123456789abc", kind: "SYNTHETIC", sourceReportId: null, sourceChecksum: null, reportSlug: "premium-kundli", language: "en", fixtureVersion: "naksharix-fictional-brand-preview-v1", asOf: now.toISOString(), status: "PENDING_REVIEW", checksum, size: pdfBytes.length, pageCount: 4, errorCode: null, approvedAt: null, expiresAt: future, createdAt: now.toISOString() };
const tenant = { id: "tenant", displayName: "Synthetic Tenant", status: "ACTIVE", contractExpiresAt: later, brands: [brand], grants: [grant], domains: [domain], previews: [] };
const fixture = { brand, grant, domain, preview, tenant, pdf: pdfBytes.toString("base64"), now: now.toISOString() };
const js = `(()=>{
  const modules={${definitions}},cache={},fixture=${JSON.stringify(fixture)};
  const box=tag=>({variant,size,...props})=>React.createElement(tag,props,props.children);
  const external={react:React,'@/components/ui/button':{Button:box('button')},'@/components/section':{Section:box('section')},'@/lib/utils':{cn:(...items)=>items.filter(Boolean).join(' ')},'@/lib/security/csrf':{secureFetch:(url,options)=>window.fetch(url,options)},'@/lib/auth/jwt':{getCurrentUser:async()=>window.r31State.authenticated===false?null:{id:'synthetic-owner'}},'@/lib/auth/roles':{requireAdminRole:async()=>{window.r31State.adminChecks++;return {id:'synthetic-admin'};}},'@/lib/business-integrations/white-label/guards':{r31ApprovalAdmin:async()=>window.r31State.approvalAdmin===false?null:{id:'synthetic-admin'}},'next/navigation':{usePathname:()=>'/business-workspace/branding',useRouter:()=>({refresh(){},push(){}}),redirect:target=>{throw Error('REDIRECT:'+target);}},'next/headers':{cookies:async()=>({get:()=>({value:window.r31State.locale})})}};
  function load(id){if(id.startsWith('external:'))return external[id.slice(9)];if(cache[id])return cache[id].exports;const item=modules[id];if(!item)throw Error('Missing browser dependency '+id);const module={exports:{}};cache[id]=module;item.run(module,module.exports,name=>load(item.deps[name]));return module.exports;}
  let root;
  function LocaleControl(){window.changeBrandingLocale=load(${JSON.stringify(provider)}).useLanguage().setLocale;return null;}
  window.mountBranding=async input=>{
    if(root){root.unmount();root=null;}
    localStorage.setItem('naksharix-language',input.locale);document.cookie='naksharix-language='+input.locale+'; path=/';
    window.r31State={...input,requests:[],pending:[],adminChecks:0};
    window.confirm=()=>input.confirm!==false;
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.r31State.copied=value;}}});
    window.fetch=async(url,options={})=>{
      const state=window.r31State,method=options.method??'GET',body=options.body?JSON.parse(options.body):null;
      state.requests.push({url,method,body,silent:options.silent});
      if(method==='GET'){
        if(url.includes('/previews/')){const bytes=Uint8Array.from(atob(fixture.pdf),value=>value.charCodeAt(0));if(state.badPdf)bytes[bytes.length-1]^=1;return new Response(bytes,{headers:{'Content-Type':'application/pdf','Content-Length':String(bytes.length),'X-Content-SHA256':fixture.preview.checksum}});}
        if(state.deferGet)return new Promise(resolve=>state.pending.push(resolve));
        return new Response(JSON.stringify(state.registry),{status:state.registryStatus??200});
      }
      await new Promise(resolve=>setTimeout(resolve,10));
      if(state.networkError)throw Error('PRIVATE_NETWORK_DETAIL');
      let data={action:body.action,tenantId:body.tenantId};
      if(url.endsWith('/previews'))data={replayed:false,preview:{...fixture.preview,tenantId:body.tenantId,profileId:body.profileId,requestId:body.requestId,kind:body.kind,...(body.kind==='SYNTHETIC'?{reportSlug:body.reportSlug,language:body.language}:{sourceReportId:body.sourceReportId,sourceChecksum:'c'.repeat(64),fixtureVersion:null})}};
      else if(body.action==='brand-draft')data.brand={...fixture.brand,status:'DRAFT',approvedAt:null,displayName:body.displayName,licenceReference:body.licenceReference};
      else if(body.action==='brand-approve')data.brand={...fixture.brand,status:'APPROVED',id:body.profileId,assetHash:body.assetHash,licenceReference:body.licenceReference};
      else if(body.action==='grant')data.grant={...fixture.grant,contractReference:body.contractReference,expiresAt:body.expiresAt,allowOwnedReportDerivatives:body.allowOwnedReportDerivatives};
      else if(body.action==='preview-review')data.preview={...fixture.preview,id:body.previewId,status:'REVIEWED',approvedAt:fixture.now,checksum:body.checksum};
      else if(body.action?.endsWith('-revoke'))data={...data,revoked:true,...(body.profileId?{profileId:body.profileId}:body.grantId?{grantId:body.grantId}:body.previewId?{previewId:body.previewId}:{claimId:body.claimId})};
      else if(body.action==='domain-verify')data={...data,verified:state.dnsVerified===true,customHostActive:false,claim:{...fixture.domain,challengeVersion:body.challengeVersion,...(state.dnsVerified?{status:'VERIFIED',verifiedAt:fixture.now,verifiedUntil:fixture.domain.challengeExpiresAt,challengeExpiresAt:null}:{})}};
      else if(body.action==='domain-claim'||body.action==='domain-challenge')data={...data,customHostActive:false,claim:{...fixture.domain,hostname:body.hostname??fixture.domain.hostname},challenge:{type:'TXT',recordName:'_naksharix-branding.'+(body.hostname??fixture.domain.hostname),value:'naksharix-r31='+'a'.repeat(43),expiresAt:fixture.domain.challengeExpiresAt}};
      if(state.replyMode==='missing')data=null;
      if(state.replyMode==='wrong-tenant'){if(data?.brand)data.brand.tenantId='other';else if(data?.preview)data.preview.tenantId='other';else data.tenantId='other';}
      if(state.replyMode==='wrong-profile'&&data?.preview)data.preview.profileId='other';
      if(state.replyMode==='wrong-grant'&&data?.preview)data.preview.grantId='other';
      if(state.replyMode==='missing-checksum'&&data?.preview)data.preview.checksum=null;
      if(state.replyMode==='wrong-checksum'&&data?.preview)data.preview.checksum='e'.repeat(64);
      if(state.replyMode==='unapproved-brand'&&data?.brand)data.brand.status='DRAFT';
      return new Response(JSON.stringify(state.status&&state.status>=400?{error:'PRIVATE_SERVICE_DETAIL'}:{data}),{status:state.status??200});
    };
    const page=load(input.admin?${JSON.stringify(admin)}:${JSON.stringify(owner)});
    window.brandingMetadata=()=>page.generateMetadata();
    const content=await page.default();root=ReactDOM.createRoot(document.getElementById('root'));
    root.render(React.createElement(load(${JSON.stringify(provider)}).LanguageProvider,{initialLocale:input.locale},React.createElement(React.Fragment,null,React.createElement(LocaleControl),content)));
  };
  window.brandingCopy=locale=>load(${JSON.stringify(copy)}).r31WorkspaceCopy[locale];
})();`;

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] }), page = await browser.newPage(), errors = [], passed = [];
page.setDefaultTimeout(10_000); page.on("pageerror", error => errors.push(error.message));
await page.route("**/*", route => {
  const url = route.request().url();
  if (url === "http://localhost/r31.fixture") return route.fulfill({ contentType: "text/html", body: '<!doctype html><html><body><main id="root"></main></body></html>' });
  if (url.startsWith("http://localhost/api/business-branding/logos/")) return route.fulfill({ contentType: "image/png", body: logo });
  return route.abort();
});
const registry = { data: { enabled: true, tenants: [tenant] } };
async function mount(locale, extra = {}) {
  await page.evaluate(value => window.mountBranding(value), { locale, registry, ...extra });
  const c = await page.evaluate(value => window.brandingCopy(value), locale);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(extra.admin ? c.adminTitle : c.title);
  await expect(page.getByText(c.loading, { exact: true })).toHaveCount(0); return c;
}
async function test(name, run) { try { await run(); passed.push(name); console.log("BRANDING_UI_PASS", name); } catch (error) { console.log("BRANDING_UI_FAILURE", name, JSON.stringify({ text: await page.locator("body").innerText(), errors })); throw error; } }
async function notice(text) { await expect(page.locator('[role="status"]')).toHaveText(text); }
async function posts() { return page.evaluate(() => window.r31State.requests.filter(row => row.method === "POST")); }
async function fillBrand(c) {
  await page.getByLabel(c.displayName, { exact: true }).fill("Synthetic Brand");
  await page.getByLabel(c.licence, { exact: true }).fill("SYNTHETIC-LICENCE");
  await page.getByLabel(c.logoFile, { exact: true }).setInputFiles({ name: "synthetic.png", mimeType: "image/png", buffer: logo });
}
async function choosePreview(c, owned = false) {
  await page.getByLabel(c.profile, { exact: true }).selectOption("brand");
  if (owned) { await page.getByLabel(c.kind, { exact: true }).selectOption("OWNED_REPORT"); await page.getByLabel(c.sourceId, { exact: true }).fill("owned-report"); await page.getByLabel(c.subjectPermission, { exact: true }).check(); await page.getByLabel(c.brandingConsent, { exact: true }).check(); }
}
async function approveBrand(c) {
  await page.getByLabel(c.licenceReviewed, { exact: true }).check(); await page.getByLabel(c.attributionConfirmed, { exact: true }).check(); await page.getByRole("button", { name: c.approveBrand, exact: true }).click();
}
const withTenant = changes => ({ data: { enabled: true, tenants: [{ ...tenant, ...changes }] } });
try {
  await page.goto("http://localhost/r31.fixture");
  await page.addScriptTag({ path: path.join(path.dirname(require.resolve("react/package.json")), "umd/react.development.js") });
  await page.addScriptTag({ path: path.join(path.dirname(require.resolve("react-dom/package.json")), "umd/react-dom.development.js") });
  await page.addScriptTag({ content: js });
  for (const locale of ["en", "hi", "hinglish"]) {
    await test(locale + " actual owner page, metadata and private/domain disclosures", async () => { const c = await mount(locale); await expect(page.getByText(c.domainDisclosure, { exact: true })).toBeVisible(); await expect(page.getByText(c.privateFiles, { exact: true })).toBeVisible(); assert.equal((await page.evaluate(() => window.brandingMetadata())).title, c.title + " | Naksharix"); assert.equal(await page.getByLabel(c.report, { exact: true }).locator("option").count(), 15); });
    await test(locale + " file upload receipt and duplicate-submit lock", async () => { const c = await mount(locale); await fillBrand(c); await page.getByRole("button", { name: c.createBrand, exact: true }).evaluate(button => { button.form.requestSubmit(); button.form.requestSubmit(); }); await notice(c.brandSaved); const sent = await posts(); assert.equal(sent.length, 1); assert.equal(sent[0].silent, true); assert.deepEqual(sent[0].body, { action: "brand-draft", tenantId: "tenant", displayName: "Synthetic Brand", licenceReference: "SYNTHETIC-LICENCE", logo: { mimeType: "image/png", base64: logo.toString("base64") } }); });
    await test(locale + " malformed acknowledgement requires a refresh", async () => { const c = await mount(locale, { replyMode: "missing" }); await fillBrand(c); await page.getByRole("button", { name: c.createBrand, exact: true }).click(); await notice(c.unconfirmed); await expect(page.getByRole("button", { name: c.createBrand, exact: true })).toHaveCount(0); await expect(page.getByRole("button", { name: c.refresh, exact: true })).toBeEnabled(); });
    await test(locale + " synthetic report exact profile language and request receipt", async () => { const c = await mount(locale); await choosePreview(c); await page.getByRole("button", { name: c.prepare, exact: true }).click(); await notice(c.prepared); const sent = (await posts())[0].body; assert.equal(sent.kind, "SYNTHETIC"); assert.equal(sent.language, locale); assert.equal(sent.profileId, "brand"); assert.match(sent.requestId, /^[a-f0-9-]{36}$/); await expect(page.getByRole("link", { name: c.open, exact: true })).toHaveCount(0); });
    await test(locale + " owned-report consent and source binding", async () => { const c = await mount(locale); await choosePreview(c, true); await page.getByRole("button", { name: c.prepare, exact: true }).click(); await notice(c.prepared); const sent = (await posts())[0].body; assert.equal(sent.subjectPermission, true); assert.equal(sent.brandingConsent, "naksharix-owned-report-branding-v1"); assert.equal(sent.sourceReportId, "owned-report"); assert.equal("language" in sent, false); await expect(page.getByText(c.sourceChecksum + ": " + "c".repeat(64), { exact: true })).toBeVisible(); });
    await test(locale + " failed DNS match never announces verified ownership", async () => { const c = await mount(locale); await page.getByRole("button", { name: c.verify, exact: true }).click(); await notice(c.dnsPending); await expect(page.getByText(c.dnsVerified, { exact: true })).toHaveCount(0); const sent = (await posts())[0].body; assert.equal(sent.challengeVersion, 1); });
    await test(locale + " one-time challenge shown only after exact receipt", async () => { const c = await mount(locale); await expect(page.getByText("naksharix-r31=" + "a".repeat(43), { exact: true })).toHaveCount(0); await page.getByLabel(c.hostname, { exact: true }).fill("brand.example.com"); await page.getByLabel(c.hostname, { exact: true }).press("Enter"); await notice(c.challengeSaved); await page.getByRole("button", { name: c.copy, exact: true }).click(); await notice(c.copied); assert.equal(await page.evaluate(() => window.r31State.copied), "naksharix-r31=" + "a".repeat(43)); });
    await test(locale + " feature off preserves revocation and denies new actions and files", async () => { const c = await mount(locale, { registry: { data: { enabled: false, tenants: [{ ...tenant, previews: [{ ...preview, status: "REVIEWED", approvedAt: now.toISOString() }] }] } } }); await expect(page.getByRole("button", { name: c.createBrand, exact: true })).toHaveCount(0); await expect(page.getByRole("link", { name: c.open, exact: true })).toHaveCount(0); await page.locator('[data-domain-id="domain"]').getByRole("button", { name: c.revoke, exact: true }).click(); await notice(c.revoked); assert.equal((await posts())[0].body.confirmed, true); });
    await test(locale + " administrator logo approval binds exact asset and licence", async () => { const c = await mount(locale, { admin: true, registry: withTenant({ brands: [{ ...brand, status: "DRAFT", approvedAt: null }] }) }); assert.equal((await page.evaluate(() => window.brandingMetadata())).title, c.adminTitle + " | Naksharix"); await approveBrand(c); await notice(c.approved); const sent = (await posts())[0].body; assert.equal(sent.assetHash, brand.assetHash); assert.equal(sent.licenceReference, brand.licenceReference); assert.equal(sent.licenceReviewed, true); assert.equal(sent.attributionConfirmed, true); });
    await test(locale + " PDF byte verification precedes explicit checksum-bound approval", async () => { const c = await mount(locale, { admin: true, registry: withTenant({ previews: [preview] }) }); await expect(page.getByRole("button", { name: c.review, exact: true })).toHaveCount(0); await page.getByRole("button", { name: c.inspect, exact: true }).click(); await expect(page.getByTitle(c.pdfTitle, { exact: true })).toBeVisible(); await page.getByLabel(c.contentReviewed, { exact: true }).check(); await page.getByRole("button", { name: c.review, exact: true }).click(); await notice(c.reviewed); const sent = (await posts())[0].body; assert.equal(sent.checksum, checksum); assert.equal(sent.previewId, preview.id); assert.equal(sent.contentAndBrandReviewed, true); });
  }
  for (const mode of ["wrong-tenant", "wrong-profile", "wrong-grant", "missing-checksum"]) await test("preview rejects " + mode, async () => { const c = await mount("en", { replyMode: mode }); await choosePreview(c); await page.getByRole("button", { name: c.prepare, exact: true }).click(); await notice(c.unconfirmed); await expect(page.getByText(c.prepared, { exact: true })).toHaveCount(0); });
  await test("brand receipt rejects a foreign tenant", async () => { const c = await mount("en", { replyMode: "wrong-tenant" }); await fillBrand(c); await page.getByRole("button", { name: c.createBrand, exact: true }).click(); await notice(c.unconfirmed); });
  await test("PDF altered bytes cannot enable approval", async () => { const c = await mount("en", { admin: true, registry: withTenant({ previews: [preview] }), badPdf: true }); await page.getByRole("button", { name: c.inspect, exact: true }).click(); await notice(c.pdfUnavailable); await expect(page.getByRole("button", { name: c.review, exact: true })).toHaveCount(0); assert.equal((await posts()).length, 0); });
  await test("a different reviewed checksum cannot announce approval", async () => { const c = await mount("en", { admin: true, registry: withTenant({ previews: [preview] }), replyMode: "wrong-checksum" }); await page.getByRole("button", { name: c.inspect, exact: true }).click(); await page.getByLabel(c.contentReviewed, { exact: true }).check(); await page.getByRole("button", { name: c.review, exact: true }).click(); await notice(c.unconfirmed); });
  await test("scope approval preserves UTC expiry and explicit permission flags", async () => { const c = await mount("en", { admin: true }); await page.getByLabel(c.contractReference, { exact: true }).fill("SYNTHETIC-CONTRACT"); const expiry = future.slice(0, 16); await page.getByLabel(c.expiry, { exact: true }).fill(expiry); await page.getByLabel(c.derivatives, { exact: true }).check(); await page.getByLabel(c.ownerConfirmed, { exact: true }).check(); await page.getByRole("button", { name: c.grant, exact: true }).click(); await notice(c.saved); const sent = (await posts())[0].body; assert.equal(sent.scope, "premium-report-branding"); assert.equal(sent.expiresAt, new Date(expiry + "Z").toISOString()); assert.equal(sent.ownerConfirmed, true); assert.equal(sent.allowOwnedReportDerivatives, true); });
  await test("late registry response cannot undo a confirmed revocation", async () => { const c = await mount("en"); await page.evaluate(() => { window.r31State.deferGet = true; }); await page.getByRole("button", { name: c.refresh, exact: true }).click(); await expect.poll(() => page.evaluate(() => window.r31State.pending.length)).toBe(1); await page.locator('[data-domain-id="domain"]').getByRole("button", { name: c.revoke, exact: true }).click(); await notice(c.revoked); await page.evaluate(value => window.r31State.pending[0](new Response(JSON.stringify(value))), registry); await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))); await expect(page.locator('[data-domain-id="domain"]').getByRole("button", { name: c.revoke, exact: true })).toHaveCount(0); });
  await test("uncertain preview retries reuse the same request identity", async () => { const c = await mount("en", { networkError: true }); await choosePreview(c); await page.getByRole("button", { name: c.prepare, exact: true }).click(); await notice(c.unconfirmed); const request = (await posts())[0].body.requestId; await page.evaluate(() => { window.r31State.networkError = false; }); await page.getByRole("button", { name: c.refresh, exact: true }).click(); await choosePreview(c); await page.getByRole("button", { name: c.prepare, exact: true }).click(); await notice(c.prepared); assert.equal((await posts())[1].body.requestId, request); });
  await test("oversized file is rejected before transport", async () => { const c = await mount("en"); await fillBrand(c); await page.getByLabel(c.logoFile, { exact: true }).setInputFiles({ name: "too-large.png", mimeType: "image/png", buffer: Buffer.alloc(1_048_577) }); await page.getByRole("button", { name: c.createBrand, exact: true }).click(); await notice(c.invalidLogo); assert.equal((await posts()).length, 0); });
  await test("foreign nested registry is not rendered", async () => { const c = await mount("en", { registry: withTenant({ brands: [{ ...brand, tenantId: "other", displayName: "PRIVATE_FOREIGN_BRAND" }] }) }); await notice(c.unavailable); await expect(page.getByText("PRIVATE_FOREIGN_BRAND", { exact: true })).toHaveCount(0); });
  await test("live language switches operational notices", async () => { const c = await mount("en"); await page.getByRole("button", { name: c.verify, exact: true }).click(); await notice(c.dnsPending); await page.evaluate(() => window.changeBrandingLocale("hi")); const hi = await page.evaluate(() => window.brandingCopy("hi")); await notice(hi.dnsPending); await expect(page.getByRole("heading", { level: 1 })).toHaveText(hi.title); });
  await test("owner and owner-admin server page access guards", async () => { await assert.rejects(() => page.evaluate(value => window.mountBranding(value), { locale: "en", registry, authenticated: false }), /REDIRECT:\/login/); await assert.rejects(() => page.evaluate(value => window.mountBranding(value), { locale: "en", registry, admin: true, approvalAdmin: false }), /REDIRECT:\/admin\/business-integrations/); });
  assert.deepEqual(errors, []);
  const result = { result: "BRANDING_UI_PASS", passed: passed.length, cases: passed, pageErrors: errors, scope: "Actual React component, locale provider and server page wrappers; isolated auth, transport and button primitive. Synthetic logo/PDF only. No DNS, provider, production or independent content/licence acceptance." };
  if (process.env.R31_UI_OUTPUT) writeFileSync(process.env.R31_UI_OUTPUT, JSON.stringify(result, null, 2)); console.log(JSON.stringify(result));
} finally { await browser.close(); }
