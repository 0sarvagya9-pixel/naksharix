/* Four unchanged offline timing controls; no production or external network requests. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),Module=require('node:module');
const HERE=__dirname,ROOT=process.env.QA_APP_ROOT,TOOLS=process.env.QA_TOOLS_ROOT;
assert(ROOT&&path.isAbsolute(ROOT));assert(TOOLS&&path.isAbsolute(TOOLS));
const CANDIDATE=path.join(HERE,'a17.cjs');
const argv=process.argv.slice(2),index=argv.indexOf('--output-dir');
assert(index>=0&&argv[index+1],'A new explicit offline output directory is required.');
const OUT=path.resolve(argv[index+1]);
assert.equal(OUT,path.join(ROOT,'.qa-acceptance/a17-offline-readiness'));
assert(!fs.existsSync(OUT),'Preserve previous offline controls.');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex'),fileHash=file=>hash(fs.readFileSync(file));
const write=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');
const newSource=fs.readFileSync(CANDIDATE,'utf8');
assert.equal(fileHash(path.join(HERE,'verify-a17-public.py')),'4cc0ff68f7be08595a651773d6a5261a540dad3f9830f7e7afc98543e1e0d42a');
assert.equal(fileHash(path.join(HERE,'assess-a17-rendered.py')),'705f8b314b10c10b3a5f197f95f9093c395bcd6cb647aaf874bdfb4b7b6d5d7f');
const marker='\n(async()=>{\n  const manifest=verifySource();';assert.equal(newSource.split(marker).length,2);
const compiled=new Module(CANDIDATE,module);compiled.filename=CANDIDATE;compiled.paths=Module._nodeModulePaths(HERE);
compiled._compile(newSource.slice(0,newSource.indexOf(marker))+'\nmodule.exports={waitForAppReadiness,observeCaptureErrors,verifySource,visibleContract,assess,fixture,LIVE_BINDING_READY};\n',CANDIDATE);
const tested=compiled.exports;
const manifest=tested.verifySource(),edition=manifest.editions.find(row=>row.slug==='premium-kundli'&&row.locale==='hi');assert(edition);
fs.mkdirSync(OUT,{recursive:true});
const result={startedAt:new Date().toISOString(),scope:'Synthetic offline readiness controls only; no production run and no new application acceptance.',source:{candidateRunner:{path:CANDIDATE,sha256:hash(newSource)},testRunner:{path:__filename,sha256:fileHash(__filename)},originalReadinessControlSha256:'7885ca9cad81d334916fc5c51199443ed7cdf610aef34ba9978dbb6d77913143',unchangedTestFunctionSha256:'5551ebd41c777e46e8c31a44c71a1c2bcd7808c798637460299835c092e2c3d3',sourceManifestSha256:fileHash(path.join(HERE,'a17-source-manifest.json'))},fixtureMethod:'Complete original Hindi contract fixture, with test-controlled document.readyState and existing-menu marker. The controlled state simulates streaming; actual browser DOM, selectors, frames, timers, visibility and original Python assertions are used.',tests:[],networkRequestsAttempted:0,networkRequestsSent:0,webSocketsAttempted:0,liveBindingReady:tested.LIVE_BINDING_READY,fullLiveRunPerformed:false,original24DomFixturesAnd19GuardsNotRerun:true};
const {chromium}=require(path.join(TOOLS,'playwright'));
const {browserLaunchOptions}=require('./transport/direct-tls.cjs');
async function test(browser,name,mode,wanted){
  const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block',offline:true});
  await context.route('**/*',route=>{result.networkRequestsAttempted++;return route.abort('blockedbyclient');});
  await context.routeWebSocket(/.*/,async socket=>{result.webSocketsAttempted++;await socket.close({code:1008,reason:'Offline fixture'});});
  const page=await context.newPage(),observed={at:new Date().toISOString(),pageErrors:[],pageErrorDetails:[],consoleErrors:[],consoleErrorDetails:[]};const began=Date.now();
  tested.observeCaptureErrors(page,observed);const pageErrors=observed.pageErrors,errorEvents=observed.pageErrorDetails;
  const ready=mode==='late_error';
  await page.setContent(tested.fixture(edition).replace('<body>',`<body><div id="app-marker" data-menu-ready="${ready?'true':'false'}"></div>`),{waitUntil:'domcontentloaded'});
  await page.evaluate(({early})=>{window.__fixtureReadinessState=early?'interactive':'complete';Object.defineProperty(document,'readyState',{configurable:true,get:()=>window.__fixtureReadinessState});if(early)document.documentElement.lang='en';},{early:mode==='early'||mode==='delayed'});
  const initial=await page.evaluate(()=>({lang:document.documentElement.lang,readyState:document.readyState,menuReady:document.querySelector('#app-marker').getAttribute('data-menu-ready')}));
  let proof=null,readinessError=null,settled=false,pendingObserved=false;
  if(mode==='late_error')await page.evaluate(()=>{setTimeout(()=>{throw new Error('Minified React error #418; synthetic late hydration fixture');},1000);setTimeout(()=>console.error('Synthetic late console hydration detail'),1200);});
  const pending=tested.waitForAppReadiness(page,{timeoutMs:mode==='early'||mode==='timeout'?300:2000}).then(value=>{settled=true;proof=value;},error=>{settled=true;readinessError=String(error);});
  if(mode==='delayed'){
    await page.waitForTimeout(75);assert.equal(settled,false);assert.equal(await page.evaluate(()=>document.documentElement.lang),'en');pendingObserved=true;
    await page.evaluate(()=>{setTimeout(()=>{document.documentElement.lang='hi';window.__fixtureReadinessState='complete';document.querySelector('#app-marker').setAttribute('data-menu-ready','true');},150);});
  }
  await pending;
  const dom=await page.content(),visibility=await page.evaluate(tested.visibleContract,{kind:'detail',edition});
  const final=await page.evaluate(()=>({lang:document.documentElement.lang,readyState:document.readyState,menuReady:document.querySelector('#app-marker').getAttribute('data-menu-ready')}));
  await page.close();await context.close();
  const domFile=path.join(OUT,name+'.html'),captureFile=path.join(OUT,name+'.capture.json');fs.writeFileSync(domFile,dom);
  write(captureFile,{kind:'detail',slug:edition.slug,locale:'hi',status:200,contentType:'text/html',hydratedDomFile:domFile,hydrationReady:Boolean(proof),pageErrors,visibility});
  const assessment=tested.assess(captureFile,path.join(OUT,name+'.assessment.json'));
  assert.equal(assessment.passed,wanted,name);
  if(mode==='early'){assert.equal(initial.lang,'en');assert.equal(initial.readyState,'interactive');assert(readinessError);assert(assessment.checks.some(row=>row.name==='document_language'&&!row.passed));}
  if(mode==='delayed'){assert(pendingObserved&&proof);assert(proof.elapsedMilliseconds>=5000);assert.equal(final.lang,'hi');assert.equal(pageErrors.length,0);}
  if(mode==='timeout'){assert(readinessError);assert.equal(assessment.originalAssertionsPassed,assessment.originalAssertionCount);assert.equal(assessment.visibilityGatePassed,0);}
  if(mode==='late_error'){assert(proof);assert.equal(pageErrors.length,1);assert(pageErrors[0].includes('#418'));assert.equal(assessment.originalAssertionsPassed,assessment.originalAssertionCount);assert(visibility.passed);assert.equal(assessment.visibilityGatePassed,0);assert(errorEvents[0].elapsedMilliseconds>=900);assert(errorEvents[0].stack.includes('#418'));assert.equal(errorEvents[0].pageUrl,'about:blank');assert(!Number.isNaN(Date.parse(errorEvents[0].at)));assert.equal(observed.consoleErrors.length,1);assert.equal(observed.consoleErrorDetails.length,1);assert.equal(observed.consoleErrorDetails[0].message,observed.consoleErrors[0]);assert(observed.consoleErrorDetails[0].location);}
  const row={name,passed:true,expectedAccepted:wanted,measuredAccepted:assessment.passed,initial,final,pendingBeforeReadyObserved:pendingObserved,readiness:proof,readinessError,pageErrors,errorEvents,consoleErrors:observed.consoleErrors,consoleErrorDetails:observed.consoleErrorDetails,originalAssertions:assessment.originalAssertionCount,originalAssertionsPassed:assessment.originalAssertionsPassed,visibilityGatePassed:assessment.visibilityGatePassed,failedChecks:assessment.checks.filter(item=>!item.passed).map(item=>item.name),elapsedMilliseconds:Date.now()-began};
  result.tests.push(row);write(path.join(OUT,'selftest-results.json'),result);console.log(JSON.stringify({name,passed:true,expectedAccepted:wanted,measuredAccepted:assessment.passed,failedChecks:row.failedChecks}));
}
(async()=>{
  const browser=await chromium.launch(browserLaunchOptions('chromium',{headless:true}));result.browserVersion=browser.version();
  try{
    await test(browser,'early_en_interactive_not_accepted','early',false);
    await test(browser,'delayed_readiness_is_waited_for','delayed',true);
    await test(browser,'readiness_timeout_fails_even_when_content_matches','timeout',false);
    await test(browser,'late_react_418_remains_a_failure','late_error',false);
  }finally{await browser.close();}
  assert.equal(result.networkRequestsAttempted,0);assert.equal(result.networkRequestsSent,0);assert.equal(result.webSocketsAttempted,0);assert.equal(fileHash(CANDIDATE),result.source.candidateRunner.sha256);
  result.completedAt=new Date().toISOString();result.passed=true;write(path.join(OUT,'selftest-results.json'),result);
  console.log(JSON.stringify({output:OUT,passed:true,tests:result.tests.length,networkRequestsAttempted:0,networkRequestsSent:0,liveBindingReady:tested.LIVE_BINDING_READY}));
})().catch(error=>{console.error(String(error?.stack||error));process.exitCode=1;});
