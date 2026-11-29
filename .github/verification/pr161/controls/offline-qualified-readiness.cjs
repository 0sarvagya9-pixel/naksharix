const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {toolsRoot, workspaceRoot, browserLaunchOptions} = require('../transport/direct-tls.cjs');
const ts = require(path.join(toolsRoot, 'typescript'));
const {chromium, firefox} = require(path.join(toolsRoot, 'playwright'));
const root = path.resolve(__dirname, '..');
const sourcePaths = {
  'live-navigation.mjs': path.join(__dirname, 'originals/live-navigation.mjs'),
  'live-navigation.qualified.mjs': path.join(root, 'navigation.mjs'),
  'live-browser.cjs': path.join(__dirname, 'originals/live-browser.cjs'),
  'live-browser.qualified.cjs': path.join(root, 'guest.cjs'),
};
const outputPath = path.resolve(process.env.QA_OFFLINE_OUTPUT_FILE || '');
assert(process.env.QA_OFFLINE_OUTPUT_FILE && path.isAbsolute(process.env.QA_OFFLINE_OUTPUT_FILE));
assert.equal(outputPath, path.join(workspaceRoot, '.qa-acceptance', 'offline-qualified-readiness-results.json'));
assert.equal(require(path.join(toolsRoot, 'typescript/package.json')).version, '5.9.3');
const fixtureOrigin = 'https://naksharix-offline.invalid';
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
const sourceNames = ['live-navigation.mjs', 'live-navigation.qualified.mjs', 'live-browser.cjs', 'live-browser.qualified.cjs'];
const sources = Object.fromEntries(sourceNames.map(name => [name, fs.readFileSync(sourcePaths[name], 'utf8')]));
const trees = Object.fromEntries(sourceNames.map(name => [name, ts.createSourceFile(name, sources[name], ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)]));
function nodes(name, predicate) {
  const found = [];
  function visit(node) { if (predicate(node)) found.push(node); ts.forEachChild(node, visit); }
  visit(trees[name]); return found;
}
function callback(name) {
  const matches = nodes(name, node => ts.isCallExpression(node) && node.expression.getText(trees[name]) === 'context.addInitScript');
  assert.equal(matches.length, 1);
  const text = matches[0].arguments[0].getText(trees[name]);
  return {fn: new Function('return (' + text + ')')(), sha256: sha(text)};
}
function actualFunction(name, functionName) {
  const found = nodes(name, node => ts.isFunctionDeclaration(node) && node.name?.text === functionName);
  assert.equal(found.length, 1);
  return new Function('return (' + found[0].getText(trees[name]) + ')')();
}
function assertions(name) {
  return nodes(name, node => ts.isCallExpression(node) && /^(assert(?:\.|$)|check$|expect$|expect\()/.test(node.expression.getText(trees[name])))
    .map(node => node.getText(trees[name]));
}
const waitForGuestLoginReady = actualFunction('live-navigation.qualified.mjs', 'waitForGuestLoginReady');
const waitForGuestAppReady = actualFunction('live-browser.qualified.cjs', 'waitForGuestAppReady');
const geometry = actualFunction('live-navigation.qualified.mjs', 'geometry');
const report = {
  scope: 'Offline intercepted documents; exact AST-extracted qualified runner callbacks/helpers; no live production requests',
  startedAt: new Date().toISOString(), fixtureOrigin,
  sourceHashes: Object.fromEntries(sourceNames.map(name => [name, sha(sources[name])])),
  assertionInventory: {}, cases: [],
};
for (const [oldName, newName] of [['live-navigation.mjs', 'live-navigation.qualified.mjs'], ['live-browser.cjs', 'live-browser.qualified.cjs']]) {
  const oldAssertions = assertions(oldName), newAssertions = assertions(newName);
  assert.deepEqual(newAssertions, oldAssertions, 'Every existing assertion call must remain byte-identical and in order');
  report.assertionInventory[newName] = {originalCount: oldAssertions.length, qualifiedCount: newAssertions.length, unchanged: true, sha256: sha(JSON.stringify(oldAssertions))};
}
assert(sources['live-navigation.qualified.mjs'].includes('report.pageErrors.length===0'));
assert(sources['live-navigation.qualified.mjs'].includes('report.expectedCases=phase==="all"?21:phase==="keyboard"?12:9;'));
assert(sources['live-browser.qualified.cjs'].includes('evidence.summary.cases !== 63'));
assert(sources['live-browser.qualified.cjs'].includes("assert.deepEqual(row.pageErrors, [], 'No uncaught page errors')"));

function html(body, script = '') {
  return '<!doctype html><html lang="en"><head><title>Offline qualification fixture</title></head><body style="margin:0">' + body + '<script>' + script + '</script></body></html>';
}
async function contextFor(browser, row, documentHTML, init) {
  const context = await browser.newContext({viewport: {width:1440, height:900}, serviceWorkers:'block'});
  row.pageErrors = []; row.requests = []; row.unexpectedRequests = [];
  await context.route('**/*', async route => {
    const request = route.request(); const url = new URL(request.url());
    if (request.method() !== 'GET' || url.origin !== fixtureOrigin || url.pathname !== '/fixture') {
      row.unexpectedRequests.push({method:request.method(),url:request.url()}); await route.abort('blockedbyclient'); return;
    }
    row.requests.push({method:request.method(),url:request.url(),fulfilledOffline:true});
    await route.fulfill({status:200,contentType:'text/html',body:documentHTML});
  });
  await context.routeWebSocket(/.*/, async ws => { await ws.close(); });
  context.on('page', page => page.on('pageerror', error => row.pageErrors.push({at:new Date().toISOString(),url:page.url(),message:String(error),stack:error.stack})));
  if (init) await context.addInitScript(init.fn, init.args);
  return context;
}
async function offlineCase(browser, row, documentHTML, init, test) {
  report.cases.push(row);
  const context = await contextFor(browser, row, documentHTML, init);
  try {
    const page = await context.newPage();
    await page.waitForTimeout(100);
    row.initialPageErrors = row.pageErrors.slice();
    const response = await page.goto(fixtureOrigin+'/fixture',{waitUntil:'load'});
    assert.equal(response.status(),200);
    await test(page,row);
    assert.equal(row.unexpectedRequests.length,0);
    assert.equal(row.requests.length,1);
    row.passed=true;
  } catch(error) { row.passed=false;row.error=String(error.stack||error);throw error; }
  finally {await context.close();}
}
const profilePlaceholder = '<button disabled aria-label="My Profile" style="display:inline-block;width:160px;height:40px;pointer-events:none;opacity:.5">Account loading</button>';
const guestLogin = '<a href="/login" aria-label="Login" style="display:inline-block;width:160px;height:40px">Login</a>';
const header = (ready, control) => '<header style="height:100px"><div data-nav-parent="horoscope" data-menu-ready="'+ready+'"></div><div class="nx-gallery-account" style="position:absolute;left:32px;top:20px">'+control+'</div></header><main><h1>Offline readiness fixture</h1></main>';

(async () => {
  try {
    for(const [engine,type] of [['chromium',chromium],['firefox',firefox]]) {
      const browser=await type.launch(browserLaunchOptions(engine,{headless:true}));
      try {
        for(const kind of ['language','theme']) for(const mode of ['original','qualified','qualified-app-storage-error']) {
          const oldName=kind==='language'?'live-navigation.mjs':'live-browser.cjs';
          const newName=kind==='language'?'live-navigation.qualified.mjs':'live-browser.qualified.cjs';
          const selected=callback(mode==='original'?oldName:newName);
          const value=kind==='language'?'hi':'dark';const key='naksharix-'+kind;
          const args=mode==='original'?value:{[kind==='language'?'locale':'theme']:value,origin:fixtureOrigin};
          const negative=mode==='qualified-app-storage-error';
          const script=negative?`window.fixtureInitialValue=localStorage.getItem(${JSON.stringify(key)});Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('OFFLINE_SAME_ORIGIN_STORAGE_DENIED','SecurityError')}});localStorage.getItem(${JSON.stringify(key)});`:'';
          await offlineCase(browser,{engine,kind,mode,callbackSha256:selected.sha256},html('<main><h1>Offline origin fixture</h1></main>',script),{fn:selected.fn,args},async(page,row)=>{
            await page.waitForTimeout(100);
            if(mode==='original') {
              assert.equal(row.initialPageErrors.length,engine==='chromium'?1:0);
              if(engine==='chromium') {assert.equal(row.initialPageErrors[0].url,'about:blank');assert.match(row.initialPageErrors[0].message,/SecurityError.*localStorage/);}
              assert.equal(row.pageErrors.length,row.initialPageErrors.length);
              row.storedValue=await page.evaluate(key=>localStorage.getItem(key),key);assert.equal(row.storedValue,value);
            } else if(!negative) {
              assert.equal(row.pageErrors.length,0);row.storedValue=await page.evaluate(key=>localStorage.getItem(key),key);assert.equal(row.storedValue,value);
            } else {
              assert.equal(row.initialPageErrors.length,0);assert.equal(row.pageErrors.length,1);
              assert.equal(row.pageErrors[0].url,fixtureOrigin+'/fixture');assert.match(row.pageErrors[0].message,/OFFLINE_SAME_ORIGIN_STORAGE_DENIED/);
              row.storedValueBeforeAppFailure=await page.evaluate(()=>window.fixtureInitialValue);assert.equal(row.storedValueBeforeAppFailure,value);
              row.aggregateWouldPass=row.pageErrors.length===0;assert.equal(row.aggregateWouldPass,false);
            }
          });
        }
        await offlineCase(browser,{engine,kind:'readiness',mode:'delayed-placeholder'},html(header('false',profilePlaceholder),`setTimeout(()=>document.querySelector('[data-nav-parent]').setAttribute('data-menu-ready','true'),150);setTimeout(()=>{document.querySelector('.nx-gallery-account').innerHTML=${JSON.stringify(guestLogin)};window.guestBecameReady=true;},600);`),null,async(page,row)=>{
          row.before=await geometry(page);assert.equal(row.before.controls.length,1);assert.equal(row.before.controls[0].disabled,true);assert.equal(row.before.controls[0].centerHitOwnControl,false);
          row.appReadiness=await waitForGuestAppReady(page,1500);
          row.guestReadiness=await waitForGuestLoginReady(page,1500);
          assert.equal(await page.evaluate(()=>window.guestBecameReady),true);
          row.after=await geometry(page);assert.equal(row.after.controls.length,1);assert.equal(row.after.controls[0].label,'Login');assert.equal(row.after.controls[0].centerHitOwnControl,true);assert.equal(row.pageErrors.length,0);
        });
        await offlineCase(browser,{engine,kind:'readiness',mode:'never-ready-guest-negative'},html(header('true',profilePlaceholder)),null,async(page,row)=>{
          await waitForGuestAppReady(page,300);
          await assert.rejects(()=>waitForGuestLoginReady(page,300),error=>error.name==='TimeoutError');row.boundedReadinessRejected=true;
          row.geometry=await geometry(page);assert.equal(row.geometry.controls[0].disabled,true);assert.equal(row.geometry.controls[0].centerHitOwnControl,false);assert.equal(row.pageErrors.length,0);
        });
        await offlineCase(browser,{engine,kind:'readiness',mode:'real-occlusion-negative'},html(header('true',guestLogin)+'<div id="intentional-occluder" style="position:fixed;left:0;top:0;width:500px;height:200px;z-index:10;background:#fff">Occluder</div>'),null,async(page,row)=>{
          row.guestReadiness=await waitForGuestLoginReady(page,300);
          row.geometry=await geometry(page);assert.equal(row.geometry.controls[0].disabled,false);assert.equal(row.geometry.controls[0].centerHitOwnControl,false);assert.equal(row.geometry.controls[0].centerHitElement.id,'intentional-occluder');row.originalHitTestWouldPass=row.geometry.controls.every(x=>x.centerHitOwnControl);assert.equal(row.originalHitTestWouldPass,false);assert.equal(row.pageErrors.length,0);
        });
        await offlineCase(browser,{engine,kind:'readiness',mode:'never-hydrated-app-negative'},html(header('false',guestLogin)),null,async(page,row)=>{
          await assert.rejects(()=>waitForGuestAppReady(page,300),error=>error.name==='TimeoutError');row.boundedAppReadinessRejected=true;assert.equal(row.pageErrors.length,0);
        });
      } finally {await browser.close();}
    }
    report.passed=report.cases.length===20&&report.cases.every(x=>x.passed);
  } catch(error) {report.passed=false;report.error=String(error.stack||error);process.exitCode=1;}
  finally {
    report.endedAt=new Date().toISOString();
    const output=outputPath;
    fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({passed:report.passed,cases:report.cases.length,output}));
  }
})();
