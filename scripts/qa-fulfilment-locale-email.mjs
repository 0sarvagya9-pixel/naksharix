import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(import.meta.url),ts=require('typescript'),root=process.cwd(),cache=new Map();
let locale='en',recipient='synthetic@example.invalid',provider='accepted',lookupFails=false,bookingFails=false,bookingPartner='synthetic-pandit',bookingSchedule=new Date('2026-11-26T23:30:00Z'),bookingMissing=false,shopMissing=false,shopFails=false,revision=1,changeDuringRecipient=false,mail=[],userLookups=[],bookingLookups=[],shopLookups=[],push=[];
const when=new Date('2026-11-26T23:30:00Z'),env={NEXT_PUBLIC_APP_URL:'https://www.naksharix.com',WEB_PUSH_ENABLED:'false'};
const expectedUser='synthetic-customer',reference='synthetic-record';
function reset(){recipient='synthetic@example.invalid';provider='accepted';lookupFails=false;bookingFails=false;bookingPartner='synthetic-pandit';bookingSchedule=when;bookingMissing=false;shopMissing=false;shopFails=false;revision=1;changeDuringRecipient=false;mail=[];userLookups=[];bookingLookups=[];shopLookups=[];push=[];env.WEB_PUSH_ENABLED='false';}
const prisma={user:{findUnique:async query=>{userLookups.push(query);assert.equal(query.where.id,expectedUser);assert.deepEqual(query.select,{email:true,locale:true});if(lookupFails)throw Error('Synthetic unavailable lookup');if(changeDuringRecipient)revision++;return {email:recipient,locale};}},pujaBookingRequest:{findFirst:async query=>{bookingLookups.push(query);assert.equal(query.where.id,reference);assert.equal(query.where.userId,expectedUser);if(bookingFails)throw Error('Synthetic unavailable schedule');assert.ok(query.where.status);if(bookingMissing||query.where.version!==revision)return null;return {id:reference,scheduledAt:bookingSchedule,partnerId:bookingPartner};}},shopOrder:{findFirst:async query=>{shopLookups.push(query);assert.equal(query.where.id,reference);assert.equal(query.where.userId,expectedUser);assert.ok(query.where.status);if(shopFails)throw Error('Synthetic unavailable shop');return shopMissing||query.where.version!==revision?null:{id:reference};}}};
const overrides={'server-only':{},'@/lib/db':{prisma},'@/lib/env':{env},'@/lib/email/email-service':{sendEmail:async input=>{mail.push(input);if(provider==='throw')throw Error('Synthetic provider exception');return provider==='accepted'?{sent:true}:provider==='unavailable'?{sent:false,missing:['synthetic-configuration']}:{sent:false,missing:[]};}},'@/lib/monitoring/logger':{logger:{info(){},warn(){}}},'@/lib/notifications/web-push':{notifyAccountUpdate:async input=>{push.push(input);}}};
function resolve(name,file){const base=name.startsWith('@/')?path.join(root,name.slice(2)):path.resolve(path.dirname(file),name);const found=['','.ts','.tsx','.js'].map(ext=>base+ext).find(existsSync);if(!found)throw Error('Cannot resolve '+name);return found;}
function load(file){if(cache.has(file))return cache.get(file).exports;const loaded={exports:{}};cache.set(file,loaded);const local=name=>Object.hasOwn(overrides,name)?overrides[name]:name.startsWith('@/')||name.startsWith('.')?load(resolve(name,file)):require(name);const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;new Function('require','module','exports',code)(local,loaded,loaded.exports);return loaded.exports;}
const actual=load(path.join(root,'lib/notifications/fulfilment-updates.ts'));
const input=(kind,status,extra={})=>({kind,userId:expectedUser,reference,oldStatus:'__ISOLATED_CHANGE__',status,expectedVersion:1,...extra});
const subjects={en:{shop:'Naksharix order status updated',puja:'Naksharix Puja booking status updated'},hi:{shop:'नक्षरिक्स ऑर्डर की स्थिति बदली',puja:'नक्षरिक्स पूजा बुकिंग की स्थिति बदली'},hinglish:{shop:'Naksharix order ki status update hui',puja:'Naksharix Puja booking ki status update hui'}};
let cases=0;
for(locale of ['en','hi','hinglish'])for(const [kind,statuses] of [['shop',['CONFIRMED','PACKING','DISPATCHED','DELIVERED','CANCELED']],['puja',['CONFIRMED','SCHEDULED','IN_PROGRESS','COMPLETED','CANCELED','REJECTED']]])for(const status of statuses){
 reset();assert.equal(actual.isNotifiableFulfilmentStatus(kind,status),true);assert.deepEqual(await actual.notifyCustomerOfFulfilmentChange(input(kind,status,{locale:'en',to:'arbitrary@example.invalid'})),{outcome:'provider_accepted'});assert.equal(mail.length,1);const sent=mail[0];assert.equal(sent.to,'synthetic@example.invalid');assert.equal(sent.subject,subjects[locale][kind]);assert.ok(sent.text.includes('https://www.naksharix.com/'+(kind==='shop'?'orders':'puja-bookings')));assert.ok(sent.text.includes(reference));assert.ok(sent.text.includes('care@naksharix.com'));assert.equal(sent.html,undefined);assert.equal(sent.requireProviderReceipt,true);assert.match(sent.idempotencyKey,/^naksharix\/fulfilment\/[a-f0-9]{64}$/);assert.ok(!sent.text.includes('arbitrary@example.invalid'));assert.ok(!sent.text.includes('synthetic-customer'));assert.ok(!sent.text.includes('Synthetic private address'));
 assert.ok(sent.text.includes(locale==='en'?'not a payment receipt':locale==='hi'?'भुगतान की रसीद':'payment receipt'));
 if(kind==='puja'){assert.equal(bookingLookups.length,2);assert.ok(sent.text.includes(locale==='hi'?'27/11/2026':'27/11/2026'));assert.ok(sent.text.includes('5:00:00'));assert.ok(sent.text.includes('IST'));assert.ok(sent.text.includes(locale==='en'?'no payment is due on an initial request':locale==='hi'?'शुरुआती अनुरोध पर कोई भुगतान देय नहीं':'initial request par koi payment due nahi'));}
 cases++;
}
for(locale of [null,'unknown','HI'])for(const kind of ['shop','puja']){reset();await actual.notifyCustomerOfFulfilmentChange(input(kind,'CONFIRMED'));assert.equal(mail[0].subject,subjects.en[kind]);cases++;}
for(locale of ['en','hi','hinglish'])for(const [state,outcome] of [['unavailable','unavailable'],['failed','failed'],['throw','failed']]){reset();provider=state;assert.deepEqual(await actual.notifyCustomerOfFulfilmentChange(input('shop','CONFIRMED')),{outcome});cases++;}
for(const kind of ['shop','puja']){
 reset();recipient=null;assert.deepEqual(await actual.notifyCustomerOfFulfilmentChange(input(kind,'CONFIRMED')),{outcome:'recipient_missing'});assert.equal(mail.length,0);cases++;
 reset();lookupFails=true;assert.deepEqual(await actual.notifyCustomerOfFulfilmentChange(input(kind,'CONFIRMED')),{outcome:'failed'});assert.equal(mail.length,0);cases++;
 reset();assert.deepEqual(await actual.notifyCustomerOfFulfilmentChange(input(kind,'CONFIRMED',{oldStatus:'CONFIRMED'})),{outcome:'not_needed'});assert.equal(mail.length,0);assert.equal(userLookups.length,0);cases++;
 reset();assert.equal(actual.isNotifiableFulfilmentStatus(kind,'UNKNOWN'),false);assert.deepEqual(await actual.notifyCustomerOfFulfilmentChange(input(kind,'UNKNOWN')),{outcome:'not_needed'});assert.equal(mail.length,0);assert.equal(userLookups.length,0);cases++;
 reset();env.WEB_PUSH_ENABLED='true';await actual.notifyCustomerOfFulfilmentChange(input(kind,'CONFIRMED'));assert.deepEqual(push,[{userId:expectedUser,kind,reference,status:'CONFIRMED'}]);cases++;
}
reset();bookingFails=true;locale='hi';assert.deepEqual(await actual.notifyCustomerOfFulfilmentChange(input('puja','SCHEDULED')),{outcome:'unavailable'});assert.equal(mail.length,0);assert.equal(push.length,0);cases++;
for(const status of ['CONFIRMED','SCHEDULED','IN_PROGRESS','COMPLETED']){
 reset();bookingPartner=null;env.WEB_PUSH_ENABLED='true';assert.deepEqual(await actual.notifyCustomerOfFulfilmentChange(input('puja',status)),{outcome:'unavailable'});assert.equal(mail.length,0);assert.equal(push.length,0);assert.equal(userLookups.length,0);cases++;
}
for(const status of ['SCHEDULED','IN_PROGRESS','COMPLETED']){
 reset();bookingSchedule=null;assert.deepEqual(await actual.notifyCustomerOfFulfilmentChange(input('puja',status)),{outcome:'unavailable'});assert.equal(mail.length,0);cases++;
}
reset();bookingMissing=true;env.WEB_PUSH_ENABLED='true';assert.deepEqual(await actual.notifyCustomerOfFulfilmentChange(input('puja','CONFIRMED')),{outcome:'unavailable'});assert.equal(mail.length,0);assert.equal(push.length,0);cases++;
reset();bookingSchedule=null;assert.deepEqual(await actual.notifyCustomerOfFulfilmentChange(input('puja','CONFIRMED')),{outcome:'provider_accepted'});assert.equal(mail.length,1);cases++;

for(const kind of ['shop','puja']){
 for(const enabled of ['false','true']){
  reset();env.WEB_PUSH_ENABLED=enabled;revision=2;
  assert.deepEqual(await actual.notifyCustomerOfFulfilmentChange(input(kind,'CONFIRMED')),{outcome:'unavailable'});
  assert.equal(mail.length,0);assert.equal(push.length,0);assert.equal(userLookups.length,0);cases++;
  reset();env.WEB_PUSH_ENABLED=enabled;if(kind==='shop')shopMissing=true;else bookingMissing=true;
  assert.deepEqual(await actual.notifyCustomerOfFulfilmentChange(input(kind,'CONFIRMED')),{outcome:'unavailable'});
  assert.equal(mail.length,0);assert.equal(push.length,0);cases++;
 }
 reset();changeDuringRecipient=true;
 assert.deepEqual(await actual.notifyCustomerOfFulfilmentChange(input(kind,'CONFIRMED')),{outcome:'unavailable'});
 assert.equal(mail.length,0);cases++;
 reset();await actual.notifyCustomerOfFulfilmentChange(input(kind,'CONFIRMED'));await actual.notifyCustomerOfFulfilmentChange(input(kind,'CONFIRMED'));
 assert.equal(mail.length,2);assert.equal(mail[0].idempotencyKey,mail[1].idempotencyKey);cases++;
 revision=2;await actual.notifyCustomerOfFulfilmentChange(input(kind,'CONFIRMED',{expectedVersion:2}));
 assert.notEqual(mail[0].idempotencyKey,mail.at(-1).idempotencyKey);cases++;
 await actual.notifyCustomerOfFulfilmentChange(input(kind,'CONFIRMED',{expectedVersion:2,oldStatus:'__AUTHORIZED_ADMIN_RETRY__'}));
 assert.equal(mail.at(-1).idempotencyKey,undefined);assert.equal(mail.at(-1).requireProviderReceipt,true);cases++;
}
reset();shopFails=true;assert.deepEqual(await actual.notifyCustomerOfFulfilmentChange(input('shop','CONFIRMED')),{outcome:'unavailable'});assert.equal(mail.length,0);cases++;
const notices=load(path.join(root,'lib/puja/customer-notices.ts'));
for(const status of ['REQUESTED','CANCELED','REJECTED']){assert.equal(notices.missingPujaCoordinationEvidence({status,partnerId:null,scheduledAt:null}),false);cases++;}
assert.equal(notices.missingPujaCoordinationEvidence({status:'CONFIRMED',partnerId:'synthetic-pandit',scheduledAt:null}),false);cases++;
assert.equal(notices.missingPujaCoordinationEvidence({status:'COMPLETED',partnerId:'synthetic-pandit',scheduledAt:new Date('invalid')}),true);cases++;
for(const lang of ['en','hi','hinglish']){assert.ok(notices.PUJA_COORDINATION_REVIEW_NOTICE[lang].length>40);cases++;}
const customer=readFileSync(path.join(root,'app/puja-bookings/page.tsx'),'utf8');
assert.ok(customer.includes('needsCoordinationReview?PUJA_COORDINATION_REVIEW_NOTICE:pujaStatusNotice(row.status)'));
assert.ok(customer.includes('const canCheckout = !needsCoordinationReview'));
assert.ok(customer.includes('!needsCoordinationReview&&row.status==="COMPLETED"'));cases++;
console.log('FULFILMENT_SAVED_LOCALE_EMAIL_PASS '+JSON.stringify({cases,locales:3,knownStatuses:11,scope:'actual fulfilment notification worker, saved-user locale selector, status templates and fixed private account links; intercepted database and email/push transports; no genuine message, inbox proof or native-language approval'}));
