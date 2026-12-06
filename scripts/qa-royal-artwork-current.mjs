/* Independent current-source Royal art acceptance. No application writes.
 * Read-only page visits, local theme clicks, actual asset decoding and screenshots.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import cp from 'node:child_process';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import sharp from 'sharp';
const scriptPath=fileURLToPath(import.meta.url);
const repo=path.resolve(path.dirname(scriptPath),'..');
const out=path.resolve(process.env.ROYAL_QA_OUTPUT_DIR||'artifacts/royal-artwork-current');
const base=process.env.PLAYWRIGHT_BASE_URL||'http://127.0.0.1:3000';
const target=new URL(base);
assert(['127.0.0.1','localhost','[::1]'].includes(target.hostname),'Royal QA requires an isolated local application');
assert(!target.username&&!target.password,'No credentials in the QA URL');
const executable=process.env.REVIEW_CHROMIUM||undefined;
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
// CI switches HOME for Firefox; trust only this known checkout for read-only identity commands.
const git=(...args)=>cp.execFileSync('git',['-c',`safe.directory=${repo}`,...args],{cwd:repo}).toString().trim();
const signs=['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'];
const title=s=>s[0].toUpperCase()+s.slice(1);
const lum=rgb=>rgb.slice(0,3).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
const report={schemaVersion:1,status:'RUNNING',reviewer:'/root/recover_workflows',baseURL:base,environment:process.env.CI==='true'?'Native CI optimized compiled candidate with isolated fixtures; not live production or a physical mobile device':'Local optimized compiled candidate with isolated fixtures; not live production or a physical mobile device',scriptSha256:sha(fs.readFileSync(scriptPath)),head:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),viewportRuns:[],screenshots:[],pageErrors:[],failedRequests:[],failures:[],nativeApprovals:0,physicalDeviceAcceptance:false,productionAcceptance:false};
fs.mkdirSync(out,{recursive:true});
const staticReview={"assets":[{"sign":"aries","path":"public/zodiac-signs/royal-v2/aries.webp","sha256":"2fa36ef61556ef0cf68507bf1721765467d18856c8df3c3687e4c2efbe600860"},{"sign":"taurus","path":"public/zodiac-signs/royal-v2/taurus.webp","sha256":"237f24028c5b36755820c04e6047e3f7d3ce9f5930dd9f751926a26bea1dd25a"},{"sign":"gemini","path":"public/zodiac-signs/royal-v2/gemini.webp","sha256":"d658b39d1a447bfbf64745067f4db2c9a9c5f211bdcb670c3357acd6a673728a"},{"sign":"cancer","path":"public/zodiac-signs/royal-v2/cancer.webp","sha256":"dc054f58d948b35a748deb9bd876f9bdea827a45446dd555ee20a68fdf9818ca"},{"sign":"leo","path":"public/zodiac-signs/royal-v2/leo.webp","sha256":"ab4377f5314c98704c75db9e00200e6ce7db701e54de6a42201e6eaada9ffaeb"},{"sign":"virgo","path":"public/zodiac-signs/royal-v2/virgo.webp","sha256":"307e39e2b293f5bdca90f73a7f3450098f482fbb5b8bb637b7d00737c4f83367"},{"sign":"libra","path":"public/zodiac-signs/royal-v2/libra.webp","sha256":"53bd380b28e9eb899c446f82bb1030e7cb32959f6a67633c2f3b8cdb6333d3e4"},{"sign":"scorpio","path":"public/zodiac-signs/royal-v2/scorpio.webp","sha256":"fb43508ece954070f6c5527747ffd24d66f1a5683690fd7726b266216ba2a741"},{"sign":"sagittarius","path":"public/zodiac-signs/royal-v2/sagittarius.webp","sha256":"7e299a7a3f0a4fa1e19c9226089af2da5f0d30a482d16ff666d27c18b95a5945"},{"sign":"capricorn","path":"public/zodiac-signs/royal-v2/capricorn.webp","sha256":"b16a5ec272c361c726edaf2535416bdf571db19b500f336ef1e76b8a739d879f"},{"sign":"aquarius","path":"public/zodiac-signs/royal-v2/aquarius.webp","sha256":"5b475d9662fc8445a9194851b7acc6ec11c284eedae71b2a11d3044cf6fd84a2"},{"sign":"pisces","path":"public/zodiac-signs/royal-v2/pisces.webp","sha256":"dcbb35bcfb1ee7a4bc14d68183264014704c672f2034e087cfe2e51a4c8485f2"}],"temple":{"file":"public/zodiac-signs/royal-v2/temple.webp","sha256":"53f7d8165f15b3bc73f401759729bcfbada128596c941a3938068d8a6aa72d38"},"sourcePins":[{"file":"scripts/prepare-royal-zodiac-hd.mjs","sha256":"da0630f72d52b8061bc3a95c034526e9ade6fa5c8ee441b500750469a330f110"},{"file":"components/horoscope/royal-zodiac-medallion.tsx","sha256":"9d9df18261d0c20e50706f7dd68c53e819cc009a9cd8e31de922513c189671d7"},{"file":"components/horoscope/horoscope-page-shell.tsx","sha256":"55dfd2e8c05728f0473962b1a2bc371ac6b379f92894f82a78d503701b4c884f"},{"file":"app/horoscope/page.tsx","sha256":"ad6ff3edd1f078855f10ef3abea0f3571329eb6dc2bfcf2ebb96863554b80563"},{"file":"app/horoscope/[sign]/page.tsx","sha256":"8af59ee9cfb16323797893cd6794ad9c82dba89ffdda146dd1b8289d8cf7eb20"},{"file":"components/home/editorial-home.tsx","sha256":"fca3ff38c5fbcaa9289fd99e784eedbe6efa39edf63d8f4eaf7a1d717835e34d"},{"file":"app/royal-zodiac-horoscope.css","sha256":"b9927e33e78d20b1405a36c9c85b25708fc6d1c3b4026f845dec103029fb56f6"},{"file":"lib/zodiac.ts","sha256":"7bf4ef2fc9f4e4a523e0814ac8ebf12ff4af81e4467ae7115d9006e6ed4d117b"},{"file":"app/layout.tsx","sha256":"8882b7f1b3cd6ee1b6f60546f0babb40fd825577e2d068a3e52615cff1d8a6a8"}]};
report.nativeRun={runId:process.env.GITHUB_RUN_ID||null,runAttempt:process.env.GITHUB_RUN_ATTEMPT||null};
report.sourcePins=staticReview.sourcePins.map(p=>({file:p.file,sha256:sha(fs.readFileSync(path.join(repo,p.file)))}));
for(const p of report.sourcePins) assert.equal(p.sha256,staticReview.sourcePins.find(x=>x.file===p.file).sha256,'Royal source changed before review');

async function themeReady(page, theme, exercise=false) {
  const menu=page.getByRole('dialog',{name:'Navigation menu',exact:true});
  let toggle=page.getByRole('button',{name:'Toggle dark and light mode',exact:true});
  let openedMenu=false;
  // The compact header exposes its theme control inside the actual drawer.
  // Exercise that public interaction before measuring the unobscured page.
  if(!await toggle.isVisible()) {
    await page.locator('[data-menu-ready="true"]').first().waitFor({state:'attached'});
    await page.getByRole('button',{name:'Open navigation menu',exact:true}).click();
    await menu.waitFor({state:'visible'});
    toggle=menu.getByRole('button',{name:'Toggle dark and light mode',exact:true});
    openedMenu=true;
  }
  await toggle.waitFor({state:'visible'});
  assert.equal(await toggle.count(),1,'Exactly one accessible theme control');
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('button[aria-label="Toggle dark and light mode"]')).some(b=>!b.disabled&&b.getClientRects().length&&getComputedStyle(b).visibility==='visible'),{},{timeout:15000});
  if(exercise){
    const start=await page.locator('html').evaluate(e=>e.classList.contains('dark'));
    await toggle.click(); await page.waitForFunction(d=>document.documentElement.classList.contains('dark')===d,!start);
    await toggle.click(); await page.waitForFunction(d=>document.documentElement.classList.contains('dark')===d,start);
  }
  const dark=await page.locator('html').evaluate(e=>e.classList.contains('dark'));
  if(dark!==(theme==='dark')) await toggle.click();
  await page.waitForFunction(d=>document.documentElement.classList.contains('dark')===d,theme==='dark');
  assert.equal(await page.evaluate(()=>localStorage.getItem('naksharix-theme')),theme);
  if(openedMenu) {
    await menu.getByRole('button',{name:'Close navigation menu',exact:true}).click();
    await menu.waitFor({state:'hidden'});
  }
  await page.evaluate(()=>document.fonts.ready);
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  return {controlSurface:openedMenu?'mobile-navigation-dialog':'desktop-header',roundTripExercised:exercise,requestedTheme:theme,drawerClosedBeforeMeasurement:openedMenu};
}

async function readablePosition(page, locator) {
  // Preserve the approved fixed AI launcher. A real scroll must expose each
  // required target without the launcher or another element intercepting it.
  await locator.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const observation=await locator.evaluate(el=>{
    const box=r=>({left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height});
    const r=el.getBoundingClientRect(),launcher=document.querySelector('[data-testid="ask-ai-astro-launcher"]'),l=launcher?.getBoundingClientRect();
    const samples=[.25,.5,.75].map(f=>{
      const x=r.left+r.width*f,y=r.top+r.height*.5,hit=document.elementFromPoint(x,y);
      return {x,y,targetReceivesHit:!!hit&&(hit===el||el.contains(hit))};
    });
    return {text:el.textContent.trim(),target:box(r),launcher:l?box(l):null,viewport:{width:innerWidth,height:innerHeight},
      launcherOverlap:!!l&&r.left<l.right&&r.right>l.left&&r.top<l.bottom&&r.bottom>l.top,samples};
  });
  const r=observation.target,v=observation.viewport;
  assert.ok(r.width>0&&r.height>0&&r.left>=-1&&r.top>=-1&&r.right<=v.width+1&&r.bottom<=v.height+1,'Required target can be scrolled fully into view: '+observation.text);
  assert.equal(observation.launcherOverlap,false,'Fixed launcher must not obscure the scrolled target: '+observation.text);
  assert.ok(observation.samples.every(s=>s.targetReceivesHit),'Required scrolled target must receive actual browser hit tests: '+observation.text);
  return observation;
}

async function grid(page, selector) {
  const tiles=page.locator(selector+' a.nx-royal-zodiac-tile');
  assert.equal(await tiles.count(),12);
  const rows=[];
  for(let i=0;i<12;i++) {
    const tile=tiles.nth(i), image=tile.locator('img');
    await image.scrollIntoViewIfNeeded();
    await image.evaluate(async img=>{if(!img.complete)await new Promise((res,rej)=>{img.onload=res;img.onerror=()=>rej(Error('image failed'));});await img.decode()});
    const readable=await readablePosition(page,tile);
    const record=await tile.evaluate(el=>{
      const img=el.querySelector('img'),label=el.querySelector('.nx-royal-zodiac-label'),box=el.getBoundingClientRect(),r=document.createRange();r.selectNodeContents(label);
      const lines=Array.from(r.getClientRects()).filter(b=>b.width&&b.height);
      return {href:el.getAttribute('href'),accessibleLabel:el.getAttribute('aria-label'),label:label.textContent.trim(),sign:img.dataset.zodiacSign,src:img.getAttribute('src'),natural:[img.naturalWidth,img.naturalHeight],rendered:[img.getBoundingClientRect().width,img.getBoundingClientRect().height],alt:img.alt,decorative:img.getAttribute('aria-hidden'),labelLines:lines.length,labelInsideTile:lines.every(r=>r.left>=box.left-1&&r.right<=box.right+1),background:getComputedStyle(img).backgroundImage};
    });
    assert.equal(record.href,'/horoscope/'+signs[i]);assert.equal(record.label,title(signs[i]));assert.equal(record.accessibleLabel,title(signs[i])+' horoscope');assert.equal(record.sign,signs[i]);
    assert.equal(record.src,'/zodiac-signs/royal-v2/'+signs[i]+'.webp');assert.deepEqual(record.natural,[352,352]);
    assert.equal(record.alt,'');assert.equal(record.decorative,'true');assert.equal(record.background,'none');assert.equal(record.labelLines,1);assert.equal(record.labelInsideTile,true);
    assert.ok(record.rendered[0]>=30&&352/record.rendered[0]>=2-1e-9);
    rows.push({...record,readable});
  }
  // A real keyboard-focused tile retains an explicit focus indication.
  const first=tiles.first();await first.focus();await page.keyboard.press('Tab');
  const focused=tiles.nth(1);
  const focus=await focused.evaluate(e=>({width:getComputedStyle(e).outlineWidth,style:getComputedStyle(e).outlineStyle,color:getComputedStyle(e).outlineColor,active:document.activeElement===e}));
  assert.equal(focus.active,true);assert.notEqual(focus.style,'none');assert.ok(parseFloat(focus.width)>=2);
  await focused.evaluate(e=>e.blur());
  return {rows,focus};
}

async function solidContrast(page, selector) {
  const readable=[];
  const targets=page.locator(selector);
  for(let i=0;i<await targets.count();i++) readable.push(await readablePosition(page,targets.nth(i)));
  const rows=await page.locator(selector).evaluateAll(nodes=>nodes.map(el=>{
    const parse=s=>(s.match(/[\d.]+/g)||[]).map(Number);
    const fg=parse(getComputedStyle(el).color); let bg;
    for(let n=el;n;n=n.parentElement){const s=getComputedStyle(n),c=parse(s.backgroundColor),a=c[3]??1;if(s.backgroundImage!=='none'||(a!==0&&a!==1))throw Error('Non-solid background requires raster check: '+el.textContent);if(a===1){bg=c;break;}}
    if(!bg)throw Error('No solid background');
    return {text:el.textContent.trim(),foreground:fg,background:bg,fontSize:getComputedStyle(el).fontSize};
  }));
  for(const [i,r] of rows.entries()){r.ratio=ratio(r.foreground,r.background);r.required=4.5;r.readable=readable[i];}
  const failure=rows.find(r=>r.ratio<r.required);
  if(failure){report.failedMeasurement={url:page.url(),kind:'solid-background-contrast',rows};await screenshot(page,'main','failed-solid-contrast');throw Error('Contrast '+failure.ratio+' '+failure.text);}
  return rows;
}

async function rasterHeroContrast(page) {
  const hero=page.locator('.nx-horoscope-hero');
  const readable=await readablePosition(page,hero);
  const measures=await hero.evaluate(el=>{
    const root=el.getBoundingClientRect(),walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);const rows=[];let n;
    while(n=walker.nextNode()) {
      if(!n.textContent.trim()||n.parentElement.closest('[aria-hidden="true"]'))continue;
      const p=n.parentElement,s=getComputedStyle(p);if(s.visibility!=='visible'||s.display==='none')continue;
      const r=document.createRange();r.selectNodeContents(n);
      const rects=Array.from(r.getClientRects()).filter(x=>x.width&&x.height).map(x=>({x:x.left-root.left,y:x.top-root.top,width:x.width,height:x.height}));
      if(!rects.length)continue;
      rows.push({text:n.textContent.trim(),foreground:(s.color.match(/[\d.]+/g)||[]).map(Number),fontSize:parseFloat(s.fontSize),fontWeight:parseInt(s.fontWeight)||400,rects});
      p.setAttribute('data-independent-contrast-text','');
    }
    return {width:root.width,height:root.height,rows};
  });
  const style=await page.addStyleTag({content:'[data-independent-contrast-text]{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}'});
  let bytes;
  try {bytes=await hero.screenshot({animations:'disabled'});}finally{await style.evaluate(e=>e.remove());await hero.evaluate(e=>e.querySelectorAll('[data-independent-contrast-text]').forEach(x=>x.removeAttribute('data-independent-contrast-text')));}
  const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const sx=info.width/measures.width,sy=info.height/measures.height;
  for(const r of measures.rows) {
    let min=Infinity,pixels=0;
    for(const b of r.rects) for(let y=Math.max(0,Math.floor(b.y*sy));y<Math.min(info.height,Math.ceil((b.y+b.height)*sy));y++) for(let x=Math.max(0,Math.floor(b.x*sx));x<Math.min(info.width,Math.ceil((b.x+b.width)*sx));x++) {
      const p=(y*info.width+x)*4,bg=[data[p],data[p+1],data[p+2]];const a=r.foreground[3]??1;const fg=r.foreground.slice(0,3).map((v,i)=>v*a+bg[i]*(1-a));
      min=Math.min(min,ratio(fg,bg));pixels++;
    }
    r.minimumRatio=min;r.backgroundPixels=pixels;r.required=(r.fontSize>=24||(r.fontWeight>=700&&r.fontSize>=18.6666666667))?3:4.5;
    assert.ok(pixels>0);
  }
  const failure=measures.rows.find(r=>r.minimumRatio<r.required);
  if(failure){report.failedMeasurement={url:page.url(),kind:'hero-raster-contrast',rows:measures.rows};fs.writeFileSync(path.join(out,'failed-hero-background.png'),bytes);await screenshot(page,'.nx-horoscope-hero','failed-hero-contrast');throw Error('Hero raster contrast '+failure.minimumRatio+' required '+failure.required+' '+failure.text);}
  return {method:'Conservative minimum over all pixels behind actual text line boxes, with foreground text hidden temporarily for background capture. Temple image/gradient remains rendered. Browser fixture DOM restored after capture.',readable,rows:measures.rows};
}

async function screenshot(page,selector,name) {
  const p=path.join(out,name+'.png');
  if(selector)await page.locator(selector).screenshot({path:p,animations:'disabled'});
  else await page.screenshot({path:p,animations:'disabled',fullPage:false});
  const m=await sharp(p).metadata();report.screenshots.push({file:p,sha256:sha(fs.readFileSync(p)),width:m.width,height:m.height,capture:selector?'element':'actual-viewport'});
}
async function checkAssets(context) {
  for(const r of [...staticReview.assets,{path:staticReview.temple.file,sha256:staticReview.temple.sha256}]) {
    const response=await context.request.get(base+'/'+r.path.slice(7));assert.equal(response.status(),200);
    assert.equal(sha(await response.body()),r.sha256,'Served image bytes differ');
  }
}
async function main() {
  const browser=await chromium.launch({headless:true,executablePath:executable,args:['--no-sandbox','--disable-dev-shm-usage']});
  report.browserVersion=browser.version();report.browserExecutable=executable;
  try {
    for(const device of [{name:'desktop',width:1440,height:900,isMobile:false},{name:'mobile',width:390,height:844,isMobile:true}]) {
      const context=await browser.newContext({viewport:{width:device.width,height:device.height},deviceScaleFactor:1,isMobile:device.isMobile,hasTouch:device.isMobile,locale:'en-IN',reducedMotion:'reduce'});
      const page=await context.newPage();page.setDefaultTimeout(15000);
      page.on('pageerror',e=>report.pageErrors.push({device:device.name,url:page.url(),error:e.message}));
      page.on('requestfailed',r=>{if(r.url().startsWith(base))report.failedRequests.push({url:r.url(),error:r.failure()?.errorText})});
      await checkAssets(context);
      for(const theme of ['light','dark']) {
        const routes=['/','/horoscope','/horoscope/gemini','/horoscope/virgo'];
        if(device.name==='desktop'&&theme==='light')for(const sign of signs)if(!['gemini','virgo'].includes(sign))routes.push('/horoscope/'+sign);
        for(const route of routes) {
          const response=await page.goto(base+route,{waitUntil:'load'});assert.equal(response.status(),200,route);
          const themeInteraction=await themeReady(page,theme,route==='/'&&theme==='light');
          const entry={device,theme,route,status:response.status(),themeInteraction,hydratedTheme:await page.evaluate(()=>({dark:document.documentElement.classList.contains('dark'),stored:localStorage.getItem('naksharix-theme')}))};
          if(route==='/'||route==='/horoscope') {
            const selector=route==='/'?'.nx-ed-zodiac-grid':'.nx-royal-hub-grid';
            entry.grid=await grid(page,selector);
            entry.contrast=await solidContrast(page,selector+' .nx-royal-zodiac-label,'+selector+' .nx-royal-zodiac-element,'+selector+' .nx-royal-zodiac-action');
            if(route==='/horoscope') {
              entry.piscesReadable=await readablePosition(page,page.locator(selector+' a.nx-royal-zodiac-tile').last());
              await screenshot(page,null,device.name+'-'+theme+'-pisces-unobscured');
            }
            await screenshot(page,route==='/'?'.nx-ed-cosmos-split':'.nx-royal-hub-grid',device.name+'-'+theme+(route==='/'?'-home':'-hub'));
          } else {
            const sign=route.split('/').pop();
            assert.equal(await page.locator('.nx-horoscope-detail').getAttribute('data-horoscope-sign'),sign);
            assert.equal((await page.locator('.nx-horoscope-detail h1').textContent()).trim(),title(sign)+' Horoscope');
            const img=page.locator('.nx-horoscope-hero img[data-zodiac-sign]');await img.evaluate(i=>i.decode());
            entry.hero=await img.evaluate(i=>({sign:i.dataset.zodiacSign,src:i.getAttribute('src'),natural:[i.naturalWidth,i.naturalHeight],rendered:i.getBoundingClientRect().width}));
            assert.equal(entry.hero.sign,sign);assert.equal(entry.hero.src,'/zodiac-signs/royal-v2/'+sign+'.webp');assert.deepEqual(entry.hero.natural,[352,352]);assert.ok(352/entry.hero.rendered>=2-1e-9);
            assert.equal(await page.locator('.nx-horo-card').count(),7);
            entry.contrast=await solidContrast(page,'.nx-horo-card h2,.nx-horo-card p,.nx-horo-card a,.nx-horo-guide h2,.nx-horo-guide p,.nx-horoscope-disclaimer p');
            if(sign==='gemini') {
              entry.heroRasterContrast=await rasterHeroContrast(page);
              entry.spiritualReadable=await readablePosition(page,page.locator('.nx-horo-card').filter({has:page.getByRole('heading',{name:'Spiritual Guidance',exact:true})}));
              await screenshot(page,null,device.name+'-'+theme+'-spiritual-unobscured');
              await screenshot(page,'.nx-horoscope-detail',device.name+'-'+theme+'-gemini');
            }
          }
          entry.overflow=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth}));
          assert.ok(entry.overflow.scroll<=entry.overflow.viewport+1,route+' horizontal overflow');
          report.viewportRuns.push(entry);console.log(JSON.stringify({device:device.name,theme,route,status:'PASS',contrast:entry.contrast.length}));
        }
      }
      await context.close();
    }
    for(const p of report.sourcePins)assert.equal(sha(fs.readFileSync(path.join(repo,p.file))),p.sha256,'Royal source changed during review');
    assert.equal(report.pageErrors.length,0,'Browser runtime error');
    report.status='PASS_CURRENT_COMPILED_ROYAL_ARTWORK_REVIEW';
  } catch(e) {report.status='FAIL';report.failures.push(e.stack);throw e;}
  finally {
    await browser.close();report.finishedUTC=new Date().toISOString();
    report.standard='https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html';
    report.fixedWidgetReadingRule='The approved fixed AI launcher remains present and is never hidden or altered by this review. Large element captures can include its normal viewport overlay. Each required tile, solid-text target and sampled hero separately passes a real-scroll rectangle and browser hit-test check at an unobscured viewport position; actual viewport images also record Pisces and Spiritual Guidance.';
    fs.writeFileSync(path.join(out,'review.json'),JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({status:report.status,runs:report.viewportRuns.length,screenshots:report.screenshots.length,errors:report.pageErrors.length,output:path.join(out,'review.json'),sha256:sha(fs.readFileSync(path.join(out,'review.json')))}));
  }
}
main().catch(e=>{if(report.status==='RUNNING'){report.status='ENVIRONMENT_LAUNCH_FAILURE';report.failures.push(e.stack);fs.writeFileSync(path.join(out,'review.json'),JSON.stringify(report,null,2)+'\n');}console.error(e);process.exitCode=1});
