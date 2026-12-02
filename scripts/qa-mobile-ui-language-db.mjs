import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Module, {createRequire} from "node:module";
import ts from "typescript";
const root=process.cwd(),req=createRequire(path.join(root,'package.json')),resolve=Module._resolveFilename,load=Module._load;
const target=new URL(process.env.DATABASE_URL);
if(!['localhost','127.0.0.1','[::1]'].includes(target.hostname))throw Error('Run this fixture only on a local disposable PostgreSQL database.');
let websiteToken;
Module._resolveFilename=function(n,...args){return resolve.call(this,n.startsWith('@/')?path.join(root,n.slice(2)):n,...args);};
Module._load=function(n,...args){
 if(n==='server-only')return {};
 // Only the Next request cookie context is supplied. Website verification,
 // session revocation, scope checks and all PostgreSQL reads/writes are real.
 if(n==='next/headers' && args[0]?.filename.endsWith('/lib/auth/jwt.ts'))return {cookies:async()=>({get:()=>websiteToken?{value:websiteToken}:undefined})};
 if(n==='@/auth')return {auth:async()=>null};
 return load.call(this,n,...args);
};
req.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {NextRequest}=req('next/server'), {prisma}=req('@/lib/db'), pairing=req('@/lib/mobile/account-link'), {createSession}=req('@/lib/auth/session');
const mobile=req('@/app/api/mobile/account/route'),web=req('@/app/api/account/language-preference/route'),{AppLanguageSync}=req('@/mobile-app/src/ui/language-sync');
const records=[];const equal=(id,got,expected)=>{assert.deepEqual(got,expected,id);records.push({id,passed:true})};
const run=crypto.randomUUID();const uid=[];
async function api(mod,method,url,payload,token,headers={}){
 const request=new NextRequest('http://localhost'+url,{method,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{}),...headers},...(payload?{body:JSON.stringify(payload)}:{})});
 const response=await mod[method](request);return {status:response.status,body:await response.json()};
}
async function link(user){
 const pair=await pairing.beginMobilePair();const ticket=new URL(pair.approvalUrl).searchParams.get('ticket');
 assert.ok(await pairing.approveMobilePair(ticket,user.id));const issued=await pairing.pollMobilePair(pair.deviceCode);assert.equal(issued.state,'linked');return issued.accessToken;
}
const pref='/api/mobile/account?view=ui-language',webPath='/api/account/language-preference';
const needed=async(r)=>{const response=await r;if(response.status!==200)throw Object.assign(Error('fixture endpoint '+response.status),{status:response.status});return response.body.data.locale;};
(async()=>{
 const cluster=await prisma.$queryRaw`select current_setting('cluster_name') as name`;equal('isolated-cluster',cluster[0].name,'naksharix_ui_prefs_fixture');
 const a=await prisma.user.create({data:{name:'UI fixture A',email:'a-'+run+'@example.invalid',locale:'en'}});uid.push(a.id);
 const b=await prisma.user.create({data:{name:'UI fixture B',email:'b-'+run+'@example.invalid',locale:'hinglish'}});uid.push(b.id);
 const claims=({id,name,email,role})=>({id,name,email,role});
 const tokenA=await link(a),tokenB=await link(b),cookieA=await createSession(claims(a)),cookieB=await createSession(claims(b));
 websiteToken=cookieA;equal('website-patch',await needed(api(web,'PATCH',webPath,{locale:'hi'})),'hi');
 equal('website-to-signed-device',await needed(api(mobile,'GET',pref,null,tokenA)),'hi');
 equal('second-account-preference-isolated',await needed(api(mobile,'GET',pref,null,tokenB)),null);
 const thin=await api(mobile,'GET',pref,null,tokenA);equal('preference-only-fields',Object.keys(thin.body.data),['locale']);
 const anonymous=await api(mobile,'GET',pref,null,null,{cookie:'naksharix_token='+cookieA});equal('website-cookie-cannot-authorize-mobile',anonymous.status,401);
 const wrongToken=await api(mobile,'GET',pref,null,cookieA);equal('website-signature-does-not-link-phone',wrongToken.status,401);
 equal('mobile-to-shared-record',await needed(api(mobile,'PATCH',pref,{preferredUiLocale:'hinglish'},tokenA)),'hinglish');
 equal('website-reads-mobile-selection',await needed(api(web,'GET',webPath)),'hinglish');
 for(const [name,body] of [['unknown-locale',{preferredUiLocale:'fr'}],['profile-field-mixing',{preferredUiLocale:'hi',locale:'hi'}],['foreign-id',{preferredUiLocale:'hi',userId:b.id}],['malformed',{preferredUiLocale:7}]]){
  const res=await api(mobile,'PATCH',pref,body,tokenA);assert.ok([400,422].includes(res.status));records.push({id:'strict-'+name,passed:true});
 }
 const unchanged=await prisma.user.findUnique({where:{id:a.id},select:{name:true,locale:true,role:true,preferredUiLocale:true}});
 equal('communications-and-role-preserved',unchanged,{name:'UI fixture A',locale:'en',role:'USER',preferredUiLocale:'hinglish'});
 const copied=await api(mobile,'PATCH','/api/mobile/account',{name:'Profiles updated',locale:'hi',preferredUiLocale:'en'},tokenA);assert.ok([400,422].includes(copied.status));records.push({id:'existing-profile-remains-strict',passed:true});
 websiteToken=cookieB;equal('website-second-account-alone',await needed(api(web,'GET',webPath)),null);
 const local=new Map();let sessionListener;let token=tokenA;
 const phone=new AppLanguageSync('en',{local:async()=>local.get('pin')??null,store:async v=>{if(v===null)local.delete('pin');else local.set('pin',v);},session:async()=>token,onSession:fn=>{sessionListener=fn;return ()=>{};},
 read:key=>needed(api(mobile,'GET',pref,null,key)),write:(key,v)=>needed(api(mobile,'PATCH',pref,{preferredUiLocale:v},key))});
 const stop=phone.start();await phone.refresh();equal('phone-restores-website-on-new-device',phone.snapshot().locale,'hinglish');
 await phone.select('hi');websiteToken=cookieA;equal('device-control-persisted-for-website',await needed(api(web,'GET',webPath)),'hi');
 await needed(api(web,'PATCH',webPath,{locale:'en'}));await phone.refresh();equal('manual-device-wins',phone.snapshot().locale,'hi');
 await phone.useAccountDefault();equal('explicit-follow-account',phone.snapshot().locale,'en');equal('follow-account-unpins',local.has('pin'),false);
 websiteToken=cookieB;await needed(api(web,'PATCH',webPath,{locale:'hinglish'}));token=tokenB;sessionListener(tokenB);await phone.refresh();equal('relink-restores-new-owner',phone.snapshot().locale,'hinglish');
 await pairing.revokeMobileSession(new Request('http://localhost',{headers:{authorization:'Bearer '+tokenB}}));const dead=await api(mobile,'PATCH',pref,{preferredUiLocale:'hi'},tokenB);equal('revoked-token-denied',dead.status,401);
 await phone.refresh();equal('revoked-token-not-connected',phone.snapshot().connected,false);equal('revoked-remote-default-cleared',phone.snapshot().locale,'en');
 sessionListener(null);await phone.refresh();equal('signout-normal-device-fallback',phone.snapshot().locale,'en');
 const nulled=await api(mobile,'PATCH',pref,{preferredUiLocale:null},tokenA);equal('clear-ui-preference',nulled.body.data.locale,null);websiteToken=cookieA;equal('website-reads-cleared-choice',await needed(api(web,'GET',webPath)),null);
 stop();
} )().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{
 if(uid.length)await prisma.user.deleteMany({where:{id:{in:uid}}});
 await prisma.$disconnect();
 if(process.env.MOBILE_UI_TEST_OUTPUT)fs.writeFileSync(process.env.MOBILE_UI_TEST_OUTPUT,JSON.stringify({cases:records.length,results:records,scope:'Ephemeral PostgreSQL, actual signed and database-backed website and paired-mobile sessions for distinct users, normal Next route handlers; device states exercised with AppLanguageSync and synthetic local store. No physical-device certification.'},null,2));
 console.log('SIGNED_UI_LANGUAGE_RESULTS',records.length);
});
