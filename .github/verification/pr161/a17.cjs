/* A17 read-only rendered-DOM qualification. Original Python assertions remain untouched. */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const ROOT=process.env.QA_APP_ROOT;
assert(ROOT&&path.isAbsolute(ROOT),'QA_APP_ROOT must explicitly name the absolute hosted checkout.');
const HERE=__dirname;
const ORIGIN='https://www.naksharix.com';
const INITIAL_RUN_SHA='73b8e6a034586bfa8413741cd0cc801de25ea48b';
const BINDING_PATH=path.join(HERE,'production-binding.json');
const SHA=fs.existsSync(BINDING_PATH)?JSON.parse(fs.readFileSync(BINDING_PATH,'utf8')).production?.sha:null;
// Prepared only: enable this reviewed flag after actual production READY, final binding and coordinator GO.
const LIVE_BINDING_READY=true;
const TREE='22ae83546ec6bbdeb27578c5d05e7ac32c79386c';
const TOOLS=process.env.QA_TOOLS_ROOT;
assert(TOOLS&&path.isAbsolute(TOOLS),'QA_TOOLS_ROOT must explicitly name the pinned node_modules directory.');
const PYTHON=process.env.QA_PYTHON;
assert(PYTHON&&path.isAbsolute(PYTHON),'QA_PYTHON must explicitly name the pinned Python executable.');
const MANIFEST=path.join(HERE,'a17-source-manifest.json');
const ORIGINAL=path.join(HERE,'verify-a17-public.py');
const ASSESSOR=path.join(HERE,'assess-a17-rendered.py');
const ORIGINAL_SHA='4cc0ff68f7be08595a651773d6a5261a540dad3f9830f7e7afc98543e1e0d42a';
const MANIFEST_SHA='09b565f823b75930e3d01977e90cdead68f0299d5e776ca0185be69c84bde50f';
const STATIC_RUN=path.join(HERE,'fixtures/initial-static-failed-results.json');
const DIAGNOSTIC=path.join(HERE,'fixtures/stream-diagnostic');
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const fileHash=file=>hash(fs.readFileSync(file));
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const write=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
const stamp=()=>new Date().toISOString();
const safeURL=value=>{try{const url=new URL(value);return url.origin+url.pathname;}catch{return String(value).slice(0,180);}};
const norm=value=>String(value||'').replace(/\s+/g,' ').trim();
const argv=process.argv.slice(2);
const opt=name=>argv.includes(name)?argv[argv.indexOf(name)+1]:null;

function verifySource(){
  assert.equal(fileHash(ORIGINAL),ORIGINAL_SHA,'Original Python assertions changed');
  assert.equal(fileHash(MANIFEST),MANIFEST_SHA,'Prepared generator manifest changed');
  const manifest=read(MANIFEST);
  assert.equal(manifest.sourceTree,TREE);
  assert.equal(manifest.editions.length,45);
  assert.equal(new Set(manifest.editions.map(row=>`${row.slug}/${row.locale}`)).size,45);
  assert.equal(new Set(manifest.editions.map(row=>row.slug)).size,15);
  assert.deepEqual(manifest.generatorChecks,{promiseChecks:135,requiredDisclosureChecks:45,depthChecks:45});
  for(const[file,digest]of Object.entries(manifest.sourceFiles))assert.equal(fileHash(path.join(ROOT,file)),digest,`Generator/source file changed: ${file}`);
  for(const name of ['playwright','playwright-core','@playwright/test'])assert.equal(require(path.join(TOOLS,name,'package.json')).version,'1.54.1');
  return manifest;
}
function guardLive(options,manifest){
  assert.equal(options.goLive,true,'Explicit coordinator GO is required; no request made.');
  assert.equal(options.expectedSha,SHA,'Only the coordinator-approved exact deployment is admitted.');
  assert.equal(options.expectedTree,TREE);assert.equal(options.expectedTree,manifest.sourceTree);
  assert(options.output&&path.isAbsolute(options.output));assert(!fs.existsSync(options.output),'Preserve previous runs; output must be new.');
  assert(/^[a-f0-9]{40}$/.test(SHA),'An actual full production merge SHA is required.');
  const binding=read(BINDING_PATH),preflight=read(path.join(ROOT,'.qa-acceptance/production-source-gate.json'));
  assert.equal(binding.schemaVersion,1);assert.equal(binding.coordinatorGo,true);
  assert.equal(binding.production.sha,SHA);assert.equal(binding.production.tree,TREE);assert.equal(binding.production.origin,ORIGIN);
  assert.equal(process.env.GITHUB_ACTIONS,'true');assert.equal(preflight.passed,true);assert.equal(preflight.suite,'a17');
  assert.deepEqual(preflight.productionSource,{sha:SHA,tree:TREE});assert.equal(preflight.operationsParent,SHA);
  assert.equal(preflight.operationsSha,process.env.GITHUB_SHA);assert.equal(preflight.productionFilesUnchanged,true);
  assert.equal(preflight.productionBindingSha256,fileHash(BINDING_PATH));
  const ready=binding.readyReceipt,identity=binding.identityReceipt;
  assert.equal(ready.deployment.state,'READY');assert.equal(ready.deployment.target,'production');assert.equal(ready.deployment.meta.githubCommitSha,SHA);assert.equal(ready.acceptedTree,TREE);
  assert.equal(identity.status,200);assert.equal(identity.body.data.commitSha,SHA);assert.equal(identity.body.data.environment,'production');assert.equal(identity.body.data.branch,'complete-production-polish');assert.equal(identity.body.data.service,'naksharix');
}
function networkDecision(method,value,type,isNavigation,currentRoute,headers={}){
  if(method!=='GET')return{allow:false,reason:'non-GET'};
  const url=new URL(value);
  if(url.origin!==ORIGIN||url.username||url.password)return{allow:false,reason:'foreign-origin'};
  if(isNavigation)return{allow:url.pathname===currentRoute&&!url.search,reason:'navigation-bound'};
  if(headers['next-router-prefetch']||headers.purpose==='prefetch'||headers['sec-purpose']==='prefetch')return{allow:false,reason:'prefetch-not-required'};
  if(url.pathname==='/api/auth/me'&&!url.search)return{allow:true,reason:'guest-identity-read'};
  const decodedPath=new URL(decodeURIComponent(url.pathname),ORIGIN).pathname;
  if(decodedPath==='/api'||decodedPath.startsWith('/api/'))return{allow:false,reason:'api-outside-exact-guest-read'};
  if(url.pathname.startsWith('/_next/static/'))return{allow:true,reason:'same-origin-build-asset'};
  const staticPath=value=>/^\/(?:[^/]+\.(?:svg|png|jpe?g|webp|avif|ico|webmanifest)|(?:assets|fonts|images|icons)\/[^?]+\.(?:js|css|woff2?|ttf|otf|svg|png|jpe?g|webp|avif|ico))$/i.test(value);
  if(url.pathname==='/_next/image'){
    const source=url.searchParams.get('url');
    if(!source)return{allow:false,reason:'missing-image-source'};
    const image=new URL(source,ORIGIN);
    return{allow:image.origin===ORIGIN&&staticPath(image.pathname),reason:'bounded-same-origin-image'};
  }
  if(['script','stylesheet','font','image','manifest'].includes(type)&&staticPath(decodedPath))return{allow:true,reason:'same-origin-static-asset'};
  return{allow:false,reason:'outside-read-only-capture-scope'};
}

// This is a separate visibility gate. The original assessor always receives full page.content().
// No filtering can hide a duplicate landmark or heading from the original Python assertions.
function visibleContract(input){
  const normal=value=>String(value||'').replace(/\s+/g,' ').trim();
  const facts=[];
  const fact=(name,passed,actual,expected)=>facts.push({name,passed:Boolean(passed),actual,expected});
  function shown(element){
    for(let node=element;node;node=node.parentElement){
      if(['SCRIPT','STYLE','TEMPLATE','NOSCRIPT'].includes(node.tagName)||node.hidden||node.getAttribute('aria-hidden')==='true')return false;
      const style=getComputedStyle(node),rect=node.getBoundingClientRect();
      if(style.display==='none'||['hidden','collapse'].includes(style.visibility)||Number(style.opacity)===0||style.contentVisibility==='hidden')return false;
      if(['absolute','fixed'].includes(style.position)&&style.clip!=='auto'){
        const numbers=style.clip.match(/-?\d+(?:\.\d+)?/g)?.map(Number);
        if(numbers?.length===4&&(numbers[1]<=numbers[3]||numbers[2]<=numbers[0]))return false;
      }
      if(style.clipPath.replace(/\s/g,'')==='inset(50%)')return false;
      const clipsX=['hidden','clip','scroll','auto'].includes(style.overflowX),clipsY=['hidden','clip','scroll','auto'].includes(style.overflowY);
      if((clipsX&&rect.width<=0)||(clipsY&&rect.height<=0))return false;
      if(['absolute','fixed'].includes(style.position)&&rect.width<=1&&rect.height<=1&&clipsX&&clipsY)return false;
    }
    return true;
  }
  function visibleText(element){
    if(!element||!shown(element))return '';
    const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT),parts=[];
    while(walker.nextNode()){
      const node=walker.currentNode;
      if(!normal(node.textContent)||!shown(node.parentElement))continue;
      const textStyle=getComputedStyle(node.parentElement);
      const alpha=color=>{
        if(!color)return 1;
        if(color.trim()==='transparent')return 0;
        const rgba=color.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\s*\)$/i);
        if(rgba)return Number(rgba[1]);
        const slash=color.match(/\/\s*([\d.]+)(%)?\s*\)$/);
        return slash?Number(slash[1])/(slash[2]?100:1):1;
      };
      const fill=textStyle.getPropertyValue('-webkit-text-fill-color');
      if(alpha(fill&&fill!=='currentcolor'?fill:textStyle.color)===0)continue;
      const range=document.createRange();range.selectNodeContents(node);
      const rects=[...range.getClientRects()].filter(rect=>rect.width>0&&rect.height>0);
      const allTextUnclipped=rects.length>0&&rects.every(rect=>{
        // Positive below-fold coordinates remain valid. Text above/left of the scroll origin is not fully readable.
        if(rect.left<-.5||rect.top<-.5)return false;
        for(let ancestor=node.parentElement;ancestor;ancestor=ancestor.parentElement){
          const style=getComputedStyle(ancestor),box=ancestor.getBoundingClientRect();
          // Merely having overflow:hidden is not enough to hide text; require its glyph bounds to be clipped.
          if(['hidden','clip'].includes(style.overflowX)&&(rect.left<box.left-.5||rect.right>box.right+.5))return false;
          if(['hidden','clip'].includes(style.overflowY)&&(rect.top<box.top-.5||rect.bottom>box.bottom+.5))return false;
        }
        return true;
      });
      if(allTextUnclipped)parts.push(node.textContent);
    }
    return normal(parts.join(' '));
  }
  const rawText=element=>{const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT),parts=[];while(walker.nextNode())parts.push(walker.currentNode.textContent);return normal(parts.join(' '));};
  const visibleBox=element=>Boolean(element&&shown(element)&&([...element.getClientRects()].some(rect=>rect.width>0&&rect.height>0)||visibleText(element)));
  const mains=[...document.querySelectorAll('main#main-content')];
  fact('visible_main',mains.length===1&&visibleBox(mains[0]),{count:mains.length,visible:mains.length===1&&visibleBox(mains[0])},{count:1,visible:true});
  if(mains.length!==1)return{passed:false,facts,hiddenStreamSegments:[...document.querySelectorAll('div[hidden][id^="S:"]')].map(node=>node.id)};
  const main=mains[0];
  function paragraph(parent,wanted,name){const candidates=[...parent.querySelectorAll('p')].filter(node=>rawText(node)===normal(wanted));const actual=candidates.map(node=>({visible:visibleBox(node),text:visibleText(node)}));fact(name,actual.some(row=>row.visible&&row.text===normal(wanted)),actual,normal(wanted));}
  function heading(parent,tag,wanted,name){const candidates=[...parent.querySelectorAll(tag)].filter(node=>rawText(node)===normal(wanted));const actual=candidates.map(node=>({visible:visibleBox(node),text:visibleText(node)}));fact(name,candidates.length===1&&actual[0].visible&&actual[0].text===normal(wanted),actual,normal(wanted));return candidates;}
  function list(parent,wanted,name){const items=[...parent.querySelectorAll(':scope > ul > li')];const actual=items.map(node=>({visible:visibleBox(node),text:visibleText(node)}));fact(name,actual.length===wanted.length&&actual.every((row,i)=>row.visible&&row.text===normal(wanted[i])),actual,wanted.map(normal));}
  if(input.kind==='detail'){
    const expected=input.edition;
    heading(main,'h1',expected.title,'visible_product_h1');
    paragraph(main,expected.summary,'visible_renderer_summary');paragraph(main,expected.price,'visible_exact_price');
    for(const[name,label,items]of[
      ['benefits',expected.labels.included,expected.features],['audience',expected.labels.whoShouldRequest,[expected.audience]],
      ['required_inputs',expected.labels.requiredDetails,expected.requiredDetails],['language_options',expected.labels.languageOptions,expected.labels.languages]]){
      const headings=heading(main,'h2',label,`visible_${name}_heading`);
      if(headings.length===1)list(headings[0].parentElement,items,`visible_${name}_items`);else fact(`visible_${name}_items`,false,null,items);
    }
    paragraph(main,expected.surface.sampleDescription,'visible_sample_description');paragraph(main,expected.surface.sampleNote,'visible_sample_note');
    paragraph(main,expected.labels.disclaimerCopy,'visible_limitations');paragraph(main,expected.surface.buyingDescription,'visible_before_purchase');
    const links=[...main.querySelectorAll('a')].filter(node=>node.getAttribute('href')===`/reports/${expected.slug}/sample`);
    fact('visible_actual_sample_link',links.length===1&&visibleBox(links[0]),{count:links.length,visible:links.length===1&&visibleBox(links[0])},{count:1,visible:true});
  }else{
    const groups=[...main.querySelectorAll('#report-catalogue')];
    fact('catalogue_inside_visible_main',groups.length===1&&visibleBox(groups[0]),{count:groups.length,visible:groups.length===1&&visibleBox(groups[0])},{count:1,visible:true});
    if(groups.length===1){
      const cards=[...groups[0].children];fact('visible_catalogue_fifteen_cards',cards.length===15,cards.length,15);
      for(const expected of input.editions){
        const matches=cards.filter(card=>[...card.querySelectorAll('a')].some(link=>link.getAttribute('href')===`/reports/${expected.slug}`));
        fact(`${expected.slug}/visible_card`,matches.length===1&&visibleBox(matches[0]),{count:matches.length,visible:matches.length===1&&visibleBox(matches[0])},{count:1,visible:true});
        if(matches.length!==1)continue;
        const card=matches[0];heading(card,'h2',expected.title,`${expected.slug}/visible_title`);paragraph(card,expected.summary,`${expected.slug}/visible_summary`);paragraph(card,expected.price,`${expected.slug}/visible_price`);
        const items=[...card.querySelectorAll('ul li')],actual=items.map(node=>({visible:visibleBox(node),text:visibleText(node)}));
        fact(`${expected.slug}/visible_benefits`,actual.length===expected.features.length&&actual.every((row,i)=>row.visible&&row.text===normal(expected.features[i])),actual,expected.features.map(normal));
      }
    }
  }
  return{passed:facts.every(row=>row.passed),facts,documentReadyState:document.readyState,hiddenStreamSegments:[...document.querySelectorAll('div[hidden][id^="S:"]')].map(node=>node.id),belowFoldContentIncluded:true,domFiltered:false};
}

function assess(captureFile,outFile){const child=spawnSync(PYTHON,[ASSESSOR,'--capture',captureFile,'--manifest',MANIFEST,'--output',outFile],{encoding:'utf8',timeout:30000});assert.equal(child.status,0,child.stderr||child.stdout);return read(outFile);}
async function waitForAppReadiness(page,{timeoutMs=20000,observationMs=5000}={}){
  const began=Date.now(),deadline=began+timeoutMs;
  const remaining=()=>{const value=deadline-Date.now();assert(value>0,'App readiness exceeded its bounded wait');return value;};
  const state=()=>page.evaluate(()=>({lang:document.documentElement.lang,documentReadyState:document.readyState,fontStatus:document.fonts.status,readyMenus:document.querySelectorAll('[data-menu-ready="true"]').length,totalMenus:document.querySelectorAll('[data-menu-ready]').length}));
  const proof={startedAt:stamp(),timeoutMs,observationMs,initial:await state()};
  await page.waitForSelector('[data-menu-ready="true"]',{state:'attached',timeout:remaining()});
  await page.waitForLoadState('load',{timeout:remaining()});
  let timer;
  try{await Promise.race([page.evaluate(()=>document.fonts.ready.then(()=>true)),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Fonts readiness exceeded its bounded wait')),remaining());})]);}
  finally{clearTimeout(timer);}
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  proof.appReady=await state();proof.appReadyAt=stamp();
  assert(proof.appReady.readyMenus>0,'Existing app hydration marker is absent');assert.equal(proof.appReady.documentReadyState,'complete');assert.equal(proof.appReady.fontStatus,'loaded');
  await page.waitForTimeout(observationMs);
  proof.final=await state();proof.completedAt=stamp();proof.elapsedMilliseconds=Date.now()-began;
  assert(proof.final.readyMenus>0,'App hydration marker disappeared during observation');assert.equal(proof.final.documentReadyState,'complete');assert.equal(proof.final.fontStatus,'loaded');
  return proof;
}
function observeCaptureErrors(page,row){
  page.on('pageerror',error=>{
    row.pageErrors.push(String(error).slice(0,1000));
    row.pageErrorDetails.push({at:stamp(),elapsedMilliseconds:Date.now()-Date.parse(row.at),pageUrl:page.url(),message:String(error),stack:typeof error.stack==='string'?error.stack:null});
  });
  page.on('console',message=>{if(message.type()==='error'){
    row.consoleErrors.push(message.text().slice(0,1000));
    row.consoleErrorDetails.push({at:stamp(),elapsedMilliseconds:Date.now()-Date.parse(row.at),pageUrl:page.url(),message:message.text(),location:message.location()});
  }});
}
function fixture(edition){
  const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const sections=[[edition.labels.included,edition.features],[edition.labels.whoShouldRequest,[edition.audience]],[edition.labels.requiredDetails,edition.requiredDetails],[edition.labels.languageOptions,edition.labels.languages]];
  return `<html lang="${edition.htmlLang}"><head><title>${escape(edition.title)} | ${edition.price}</title><meta name="description" content="${escape(edition.metadataDescription)}"><link rel="canonical" href="${ORIGIN}/reports/${edition.slug}"></head><body><main id="main-content"><h1>${escape(edition.title)}</h1><p data-summary>${escape(edition.summary)}</p><p>${edition.price}</p>${sections.map(([label,items])=>`<div><h2>${escape(label)}</h2><ul>${items.map(item=>`<li>${escape(item)}</li>`).join('')}</ul></div>`).join('')}${[edition.surface.sampleDescription,edition.surface.sampleNote,edition.labels.disclaimerCopy,edition.surface.buyingDescription].map(item=>`<p>${escape(item)}</p>`).join('')}<a href="/reports/${edition.slug}/sample">Fictional sample</a></main></body></html>`;
}

async function selfTest(manifest,out){
  assert(out&&path.isAbsolute(out)&&!fs.existsSync(out),'Self-test output must be new');fs.mkdirSync(out,{recursive:true});
  const {chromium}=require(path.join(TOOLS,'playwright'));
  const results={startedAt:stamp(),networkRequestsSent:0,networkRequestsBlocked:0,fixtureTests:[],guardTests:[],actualSavedFixture:[],originalAssessorSha256:ORIGINAL_SHA,manifestSha256:MANIFEST_SHA,runnerSha256:fileHash(__filename),adapterSha256:fileHash(ASSESSOR),liveBindingReady:LIVE_BINDING_READY};
  const original=spawnSync(PYTHON,[ORIGINAL,'--self-test'],{encoding:'utf8',timeout:30000});assert.equal(original.status,0,original.stderr);results.originalSelfTest=JSON.parse(original.stdout);
  const valid={goLive:true,expectedSha:SHA,expectedTree:TREE,output:path.join(out,'never-created-live-run')};
  assert.doesNotThrow(()=>guardLive(valid,manifest));results.guardTests.push({name:'valid_binding_admitted_without_execution',passed:true});
  for(const[name,changes]of[['missing_go',{goLive:false}],['wrong_sha',{expectedSha:'0'.repeat(40)}],['wrong_tree',{expectedTree:'0'.repeat(40)}],['existing_output',{output:out}]]){assert.throws(()=>guardLive({...valid,...changes},manifest));results.guardTests.push({name,passed:true});}
  for(const[name,input]of[['post_rejected',['POST',ORIGIN+'/reports','document',true,'/reports']],['foreign_origin_rejected',['GET','https://example.org/reports','document',true,'/reports']],['unapproved_navigation_rejected',['GET',ORIGIN+'/signup','document',true,'/reports']],['unexpected_api_rejected',['GET',ORIGIN+'/api/admin','fetch',false,'/reports']],['prefetch_rejected',['GET',ORIGIN+'/reports','fetch',false,'/reports',{'next-router-prefetch':'1'}]]]){assert.equal(networkDecision(...input).allow,false);results.guardTests.push({name,passed:true});}
  for(const[name,input]of[['document_get_admitted',['GET',ORIGIN+'/reports','document',true,'/reports']],['build_asset_get_admitted',['GET',ORIGIN+'/_next/static/chunks/app.js','script',false,'/reports']],['guest_identity_get_admitted',['GET',ORIGIN+'/api/auth/me','fetch',false,'/reports']]]){assert.equal(networkDecision(...input).allow,true);results.guardTests.push({name,passed:true});}
  for(const[name,input]of[['api_as_script_rejected',['GET',ORIGIN+'/api/admin/export.json','script',false,'/reports']],['encoded_api_as_script_rejected',['GET',ORIGIN+'/%61pi/admin/export.json','script',false,'/reports']],['api_as_image_rejected',['GET',ORIGIN+'/api/admin/export.png','image',false,'/reports']],['external_optimized_image_rejected',['GET',ORIGIN+'/_next/image?url=https%3A%2F%2Fexample.org%2Fphoto.png','image',false,'/reports']]]){assert.equal(networkDecision(...input).allow,false);results.guardTests.push({name,passed:true});}
  for(const[name,input]of[['favicon_get_admitted',['GET',ORIGIN+'/favicon.svg','image',false,'/reports']],['local_optimized_image_admitted',['GET',ORIGIN+'/_next/image?url=%2Fimages%2Flogo.png&w=3840&q=75','image',false,'/reports']]]){assert.equal(networkDecision(...input).allow,true);results.guardTests.push({name,passed:true});}
  const edition=manifest.editions[0],base=fixture(edition);
  const {browserLaunchOptions}=require('./transport/direct-tls.cjs');
  const browser=await chromium.launch(browserLaunchOptions('chromium',{headless:true}));
  try{
    const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
    await context.route('**/*',route=>{results.networkRequestsBlocked++;return route.abort('blockedbyclient');});
    const page=await context.newPage();
    const variations=[
      ['visible_baseline',base,true],
      ['below_fold_valid',base.replace('<p data-summary>','<p data-summary style="margin-top:2000px">'),true],
      ['display_contents_valid',base.replace('<p data-summary>','<p data-summary style="display:contents">'),true],
      ['inert_still_visible',base.replace('<p data-summary>','<p data-summary inert>'),true],
      ['hidden_attribute',base.replace('<p data-summary>','<p data-summary hidden>'),false],
      ['aria_hidden',base.replace('<p data-summary>','<p data-summary aria-hidden="true">'),false],
      ['display_none',base.replace('<p data-summary>','<p data-summary style="display:none">'),false],
      ['visibility_hidden',base.replace('<p data-summary>','<p data-summary style="visibility:hidden">'),false],
      ['opacity_zero',base.replace('<p data-summary>','<p data-summary style="opacity:0">'),false],
      ['transparent_text_color',base.replace('<p data-summary>','<p data-summary style="color:transparent">'),false],
      ['transparent_webkit_text_fill',base.replace('<p data-summary>','<p data-summary style="-webkit-text-fill-color:transparent">'),false],
      ['sr_only_clip',base.replace('<p data-summary>','<p data-summary style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0px,0px,0px,0px)">'),false],
      ['partially_clipped_text',base.replace('<p data-summary>','<p data-summary style="width:2px;height:2px;overflow:hidden">'),false],
      ['unreachable_negative_position',base.replace('<p data-summary>','<p data-summary style="position:absolute;left:-10000px">'),false],
      ['nested_opacity_zero',base.replace('<p data-summary>','<div style="opacity:0"><p data-summary>').replace(edition.summary+'</p>',edition.summary+'</p></div>'),false],
      ['script_only',base.replace('<p data-summary>','<script type="application/json">').replace(edition.summary+'</p>',edition.summary+'</script>'),false],
      ['duplicate_main',base.replace('</body>','<main>Duplicate main</main></body>'),false],
      ['duplicate_section_heading',base.replace('</main>',`<div><h2>${edition.labels.included}</h2></div></main>`),false],
    ];
    for(const[name,body,wanted]of variations){
      await page.setContent(body,{waitUntil:'domcontentloaded'});
      const visibility=await page.evaluate(visibleContract,{kind:'detail',edition});
      const domFile=path.join(out,name+'.html'),captureFile=path.join(out,name+'.capture.json');fs.writeFileSync(domFile,await page.content());
      write(captureFile,{kind:'detail',slug:edition.slug,locale:edition.locale,status:200,contentType:'text/html',hydratedDomFile:domFile,hydrationReady:true,pageErrors:[],visibility});
      const measured=assess(captureFile,path.join(out,name+'.assessment.json'));
      assert.equal(measured.passed,wanted,name);results.fixtureTests.push({name,passed:true,expectedAccepted:wanted,measuredAccepted:measured.passed,failedChecks:measured.checks.filter(check=>!check.passed).map(check=>check.name)});
    }
    const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
    const catalogueFixture=editions=>`<html lang="${editions[0].htmlLang}"><body><main id="main-content"><h1>Reports</h1><div id="report-catalogue">${editions.map((item,index)=>`<article><h2>${escape(item.title)}</h2><p>${escape(item.summary)}</p><p data-price-${index}>${item.price}</p><ul>${item.features.map(feature=>`<li>${escape(feature)}</li>`).join('')}</ul><a href="/reports/${item.slug}">Details</a></article>`).join('')}</div></main></body></html>`;
    const catalogueCases=['en','hi','hinglish'].map(locale=>({name:`catalogue_${locale}_valid`,locale,body:catalogueFixture(manifest.editions.filter(row=>row.locale===locale)),wanted:true}));
    const enCatalogue=catalogueCases[0].body;
    catalogueCases.push({name:'catalogue_hidden_price',locale:'en',body:enCatalogue.replace('<p data-price-0>','<p data-price-0 style="opacity:0">'),wanted:false});
    catalogueCases.push({name:'catalogue_hidden_card',locale:'en',body:enCatalogue.replace('<article>','<article style="display:none">'),wanted:false});
    catalogueCases.push({name:'catalogue_duplicate_card',locale:'en',body:enCatalogue.replace('</div></main>','<article><a href="/reports/premium-kundli">Duplicate</a></article></div></main>'),wanted:false});
    for(const item of catalogueCases){
      await page.setContent(item.body,{waitUntil:'domcontentloaded'});const editions=manifest.editions.filter(row=>row.locale===item.locale);
      const visibility=await page.evaluate(visibleContract,{kind:'catalogue',editions}),domFile=path.join(out,item.name+'.html'),captureFile=path.join(out,item.name+'.capture.json');fs.writeFileSync(domFile,await page.content());
      write(captureFile,{kind:'catalogue',locale:item.locale,status:200,contentType:'text/html',hydratedDomFile:domFile,hydrationReady:true,pageErrors:[],visibility});
      const measured=assess(captureFile,path.join(out,item.name+'.assessment.json'));assert.equal(measured.passed,item.wanted,item.name);results.fixtureTests.push({name:item.name,passed:true,expectedAccepted:item.wanted,measuredAccepted:measured.passed,failedChecks:measured.checks.filter(check=>!check.passed).map(check=>check.name)});
    }
    await context.close();
  }finally{await browser.close();}
  for(const[name,file,wanted]of[['saved_streamed_response','response-streamed.html',false],['saved_hydrated_dom','rendered-dom.html',true]]){
    const capture=path.join(out,name+'.capture.json');write(capture,{kind:'detail',slug:edition.slug,locale:edition.locale,status:200,contentType:'text/html',hydratedDomFile:path.join(DIAGNOSTIC,file),hydrationReady:false,pageErrors:[],visibility:{passed:false,facts:[{name:'visibility_not_replayed_offline',passed:false}]}});
    const measured=assess(capture,path.join(out,name+'.assessment.json'));
    assert.equal(measured.originalAssertionsPassed===measured.originalAssertionCount,wanted,name);
    results.actualSavedFixture.push({name,originalAssertions:measured.originalAssertionCount,originalPassed:measured.originalAssertionsPassed,expectedOriginalContractPass:wanted,passed:true,visibilityNotReplayed:true,sourceFile:path.join(DIAGNOSTIC,file),sourceSha256:fileHash(path.join(DIAGNOSTIC,file))});
  }
  assert.equal(results.networkRequestsBlocked,0,'Offline fixtures unexpectedly requested network');
  results.completedAt=stamp();results.passed=true;write(path.join(out,'selftest-results.json'),results);console.log(JSON.stringify({output:out,passed:true,fixtureTests:results.fixtureTests.length,guardTests:results.guardTests.length,savedProductionFixtures:results.actualSavedFixture.length,networkRequestsSent:0}));
}

async function live(manifest,options){
  guardLive(options,manifest);
  const {chromium,request}=require(path.join(TOOLS,'playwright'));
  const {browserLaunchOptions,apiRequestOptions,describeTransport,hostedOutputPath}=require('./transport/direct-tls.cjs');
  assert.equal(hostedOutputPath('a17',options.output),options.output);
  const hostedPreflightPath=path.join(ROOT,'.qa-acceptance/production-source-gate.json'),hostedPreflight=read(hostedPreflightPath);
  fs.mkdirSync(options.output,{recursive:true});fs.mkdirSync(path.join(options.output,'captures'));
  const staticHash=fileHash(STATIC_RUN);
  const provenance={runner:__filename,runnerSha256:fileHash(__filename),adapter:ASSESSOR,adapterSha256:fileHash(ASSESSOR),originalAssessor:ORIGINAL,originalAssessorSha256:ORIGINAL_SHA,transport:describeTransport(),transportHelperSha256:fileHash(path.join(HERE,'transport/direct-tls.cjs')),hostedCheckout:{appRoot:ROOT,operationsSha:hostedPreflight.operationsSha,operationsParent:hostedPreflight.operationsParent,productionSource:hostedPreflight.productionSource,productionFilesUnchanged:hostedPreflight.productionFilesUnchanged,preflightPath:hostedPreflightPath,preflightSha256:fileHash(hostedPreflightPath),productionBindingSha256:fileHash(BINDING_PATH)},manifestGenerationSourceSha:manifest.sourceSha,manifestGenerationSourceTree:manifest.sourceTree,manifestSha256:MANIFEST_SHA,sourceFilesVerified:Object.keys(manifest.sourceFiles).length,staticFailedRun:{path:STATIC_RUN,sha256:staticHash},appSourceChanged:false,readinessPolicy:{existingMarker:'[data-menu-ready="true"]',timeoutMs:20000,documentLoad:true,fontsReady:true,animationFrames:2,postReadyObservationMs:5000,languageIsNotAReadinessCondition:true,assessmentAfterContextClose:true}};
  const result={startedAt:stamp(),origin:ORIGIN,expectedSha:SHA,verifiedReleaseTree:TREE,sourceSha:SHA,sourceTree:TREE,manifestGenerationSourceSha:manifest.sourceSha,manifestGenerationSourceTree:manifest.sourceTree,manifestSha256:MANIFEST_SHA,captureMode:'hydrated-rendered-dom-with-visible-contract',method:'Sequential canonical-origin guest GET only; one active page, a fresh context and public language preference for each edition; service workers and sockets blocked; full hydrated DOM fed unchanged to original Python assertions.',runnerProvenance:provenance,limitations:['Public content/language/price contract only; no merchant delivery, independent editorial/native-language or physical-device certification.','Original static streamed-HTML failed run is preserved separately. Original Python assertions are unchanged; an additional visibility gate binds displayed copy to the actual main DOM.','Offscreen below-fold content remains eligible; display:contents and inert do not make visually rendered text hidden.'],requests:[],releaseChecks:[],pages:[],catalogues:[],errors:[],network:{browserRequests:0,allowedGETs:0,allowedMethods:{},blockedRequests:[],blockedWebSockets:[],maximumBrowserRequests:5000,maximumPerPageRequests:200}};
  const save=()=>write(path.join(options.output,'a17-results.json'),result);
  async function release(stage){
    const client=await request.newContext(apiRequestOptions({baseURL:ORIGIN,timeout:20000}));
    const row={stage,at:stamp(),path:'/api/release',method:'GET'};
    try{
      const response=await client.get('/api/release',{headers:{'Cache-Control':'no-cache','User-Agent':'Naksharix-A17-Rendered-Readonly/1.0'},maxRedirects:0});
      const bytes=await response.body();assert(bytes.length<=1_000_000);row.status=response.status();row.sha256=hash(bytes);row.data=JSON.parse(bytes.toString('utf8')).data||{};
      assert.equal(response.url(),ORIGIN+'/api/release');row.passed=row.status===200&&row.data.commitSha===SHA&&row.data.environment==='production'&&row.data.branch==='complete-production-polish'&&row.data.service==='naksharix';
      fs.writeFileSync(path.join(options.output,`release-${stage}.json`),bytes);assert.equal(row.passed,true,'Production identity changed at '+stage);
    }catch(error){row.passed=false;row.error=String(error);throw error;}
    finally{result.releaseChecks.push(row);result.requests.push(row);save();await client.dispose();}
  }
  let browser,beforePassed=false,consecutiveFailures=0;
  const started=Date.now();
  async function capture(kind,locale,edition){
    assert(Date.now()-started<20*60*1000,'Twenty-minute capture bound reached');
    const route=kind==='detail'?'/reports/'+edition.slug:'/reports';
    const number=result.pages.length+result.catalogues.length+1,stem=String(number).padStart(2,'0')+'-'+locale+'-'+(edition?.slug||'catalogue');
    const dir=path.join(options.output,'captures',stem);fs.mkdirSync(dir);
    const row={kind,path:route,slug:edition?.slug,locale,method:'GET',at:stamp(),pageErrors:[],pageErrorDetails:[],consoleErrors:[],consoleErrorDetails:[],failedRequests:[],hydrationReady:false};
    const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block',ignoreHTTPSErrors:false});
    let page,perPage=0;
    try{
      await context.route('**/*',async intercepted=>{
        const req=intercepted.request();perPage++;result.network.browserRequests++;
        const decision=networkDecision(req.method(),req.url(),req.resourceType(),req.isNavigationRequest(),route,req.headers());
        if(perPage>200||result.network.browserRequests>5000){decision.allow=false;decision.reason='request-bound';}
        if(!decision.allow){result.network.blockedRequests.push({edition:stem,method:req.method(),url:safeURL(req.url()),reason:decision.reason});return intercepted.abort('blockedbyclient');}
        const headers={...req.headers(),cookie:`naksharix-language=${locale}`};delete headers.authorization;
        result.network.allowedGETs++;result.network.allowedMethods[req.method()]=(result.network.allowedMethods[req.method()]||0)+1;return intercepted.continue({headers});
      });
      await context.routeWebSocket(/.*/,async socket=>{result.network.blockedWebSockets.push({edition:stem,url:safeURL(socket.url())});await socket.close({code:1008,reason:'Read-only A17 capture'});});
      await context.addCookies([{name:'naksharix-language',value:locale,url:ORIGIN}]);
      await context.addInitScript(value=>{localStorage.setItem('naksharix-language',value);localStorage.setItem('naksharix-theme','light');},locale);
      page=await context.newPage();observeCaptureErrors(page,row);
      page.on('requestfailed',req=>row.failedRequests.push({method:req.method(),url:safeURL(req.url()),error:req.failure()?.errorText}));
      const response=await page.goto(ORIGIN+route,{waitUntil:'domcontentloaded',timeout:30000});
      assert(response,'Navigation response absent');row.status=response.status();row.contentType=response.headers()['content-type']||'';row.finalURL=page.url();
      const raw=await response.body();assert(raw.length<=8_000_000,'Page exceeds original eight-megabyte bound');fs.writeFileSync(path.join(dir,'response-streamed.html'),raw);row.responseFile=path.join(dir,'response-streamed.html');row.responseSha256=hash(raw);row.responseBytes=raw.length;
      assert.equal(page.url(),ORIGIN+route,'Unexpected redirect/navigation');
      try{
        await page.waitForFunction(({kind,title})=>{const main=document.querySelector('main#main-content');if(!main)return false;if(kind==='catalogue')return main.querySelector('#report-catalogue')?.children.length===15;const heading=main.querySelector('h1');return heading&&heading.textContent.replace(/\s+/g,' ').trim()===title;},{kind,title:edition?.title},{timeout:20000});
        row.readiness=await waitForAppReadiness(page);row.hydrationReady=true;
      }catch(error){row.hydrationError=String(error).slice(0,1200);}
      if(kind==='catalogue'||edition?.slug==='premium-kundli'){row.screenshot=path.join(dir,'rendered.png');await page.screenshot({path:row.screenshot,fullPage:true});}
      const dom=await page.content();assert(Buffer.byteLength(dom)<=8_000_000);row.hydratedDomFile=path.join(dir,'hydrated-dom.html');fs.writeFileSync(row.hydratedDomFile,dom);row.hydratedDomSha256=hash(dom);
      row.visibility=await page.evaluate(visibleContract,{kind,edition,editions:kind==='catalogue'?manifest.editions.filter(item=>item.locale===locale):undefined});
      row.browserRequests=perPage;
      row.captureFile=path.join(dir,'capture.json');
    }catch(error){row.passed=false;row.error=String(error?.stack||error).slice(0,1800);row.checks=row.checks||[{name:'capture_completed',passed:false,actual:row.error,expected:'Complete rendered capture'}];}
    finally{if(page)await page.close();await context.close();}
    if(row.captureFile){try{write(row.captureFile,row);Object.assign(row,assess(row.captureFile,path.join(dir,'assessment.json')));}catch(error){row.passed=false;row.error=String(error?.stack||error).slice(0,1800);row.checks=[{name:'capture_completed',passed:false,actual:row.error,expected:'Complete rendered assessment'}];}}
    result.requests.push({path:route,locale,method:'GET',status:row.status,finalURL:row.finalURL});
    (kind==='detail'?result.pages:result.catalogues).push(row);save();
    console.log(JSON.stringify({kind,slug:edition?.slug,locale,passed:row.passed,assertions:row.checks.length,failed:row.checks.filter(check=>!check.passed).map(check=>check.name)}));
    consecutiveFailures=row.passed?0:consecutiveFailures+1;
    if(consecutiveFailures>=3)throw new Error('Three consecutive failing captures; stopped for inspection');
    if(perPage>200||result.network.browserRequests>5000)throw new Error('Request bound exceeded; stopped');
  }
  try{
    await release('before');beforePassed=true;browser=await chromium.launch(browserLaunchOptions('chromium',{headless:true}));result.browserVersion=browser.version();
    for(const locale of ['en','hi','hinglish'])await capture('catalogue',locale);
    for(const edition of manifest.editions)await capture('detail',edition.locale,edition);
  }catch(error){result.errors.push({type:error.name||'Error',message:String(error.message||error).slice(0,1600)});}
  finally{
    if(browser)await browser.close();
    if(beforePassed)try{await release('after');}catch(error){result.errors.push({type:error.name||'Error',message:String(error.message||error)});}
    const rows=result.pages.concat(result.catalogues);
    result.summary={productEditions:result.pages.length,editionsPassed:result.pages.filter(row=>row.passed).length,catalogueLocales:result.catalogues.length,cataloguesPassed:result.catalogues.filter(row=>row.passed).length,assertions:rows.reduce((sum,row)=>sum+row.checks.length,0),assertionsPassed:rows.reduce((sum,row)=>sum+row.checks.filter(check=>check.passed).length,0),originalAssertions:rows.reduce((sum,row)=>sum+(row.originalAssertionCount||0),0),originalAssertionsPassed:rows.reduce((sum,row)=>sum+(row.originalAssertionsPassed||0),0),visibilityGates:rows.reduce((sum,row)=>sum+(row.visibilityGateCount||0),0),visibilityGatesPassed:rows.reduce((sum,row)=>sum+(row.visibilityGatePassed||0),0),requests:result.requests.length,releaseUnchanged:result.releaseChecks.length===2&&result.releaseChecks.every(row=>row.passed)};
    assert.equal(fileHash(STATIC_RUN),staticHash,'Initial failed run changed');verifySource();
    result.network.nonGETSent=Object.entries(result.network.allowedMethods).filter(([method])=>method!=='GET').reduce((sum,[,count])=>sum+count,0);assert.equal(result.network.nonGETSent,0);
    result.passed=!result.errors.length&&result.summary.releaseUnchanged&&result.pages.length===45&&result.catalogues.length===3&&rows.every(row=>row.passed);
    result.completedAt=stamp();save();write(path.join(options.output,'runner-provenance.json'),provenance);console.log(JSON.stringify({output:options.output,passed:result.passed,...result.summary}));
  }
  if(!result.passed)process.exitCode=1;
}

(async()=>{
  const manifest=verifySource();
  if(argv.includes('--self-test'))await selfTest(manifest,path.resolve(opt('--output-dir')||''));
  else {assert.equal(LIVE_BINDING_READY,true,'Live run disabled: rebind to the next root-approved source/deployment and obtain GO first. No request made.');await live(manifest,{goLive:argv.includes('--go-live'),expectedSha:opt('--expected-sha'),expectedTree:opt('--expected-tree'),output:opt('--output-dir')&&path.resolve(opt('--output-dir'))});}
})().catch(error=>{console.error(String(error?.stack||error));process.exitCode=1;});
