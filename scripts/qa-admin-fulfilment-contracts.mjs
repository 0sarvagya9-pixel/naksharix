import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(import.meta.url),ts=require('typescript'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');globalThis.React=React;
const root=process.cwd(),cache=new Map(),clone=value=>structuredClone(value);
let admin=true,locale='en',userRole='SUPER_ADMIN',paid=false,openPayment=false,collision=false,dbUnavailable=false,notification='provider_accepted';
let shop,puja,consultation,partner,audits=[],notices=[],locks=0,transactionDepth=0,pujaLocked=false,pendingAfterLock=false,badCapture=false;
const user={id:'synthetic-admin',role:'SUPER_ADMIN'},now=new Date(),future=new Date(Date.now()+2*86400000);
const baseShop={id:'synthetic-order-1',userId:'synthetic-customer',items:[],customerName:'Synthetic Customer',customerPhone:'0000000000',deliveryCity:'Delhi',deliveryState:'Delhi',deliveryAddress:'Synthetic private address',deliveryCountry:'IN',postalCode:'110001',shippingQuote:null,subtotalPaise:100000,shippingPaise:0,taxPaise:0,totalPaise:100000,status:'CONFIRMED',paymentStatus:'PAID',trackingReference:null,fulfillmentEvidenceUrl:null,adminNote:'',version:3,createdAt:now,updatedAt:now};
const basePuja={id:'synthetic-puja-1',userId:'synthetic-customer',topicId:'rudrabhishek',quotedPricePaise:110000,preferredDate:future,city:'Delhi',devoteeName:'Synthetic Devotee',gotra:null,sankalpNote:'Synthetic private note',customerPhone:'0000000000',status:'REQUESTED',partnerId:null,scheduledAt:null,adminNote:'',evidenceUrl:null,version:4,createdAt:now,updatedAt:now};
const baseConsultation={id:'synthetic-consultation-1',updatedAt:now,mode:'AUDIO',status:'REQUESTED',scheduledAt:future,durationMins:30,birthName:'Synthetic',birthDate:new Date('1990-01-01T00:00:00Z'),birthTime:'12:00',birthPlace:'Delhi',question:'Synthetic question',paymentStatus:'PAID',amount:1500,metadata:{retained:true,astrologerNote:'Private practitioner note'},user:{name:'Synthetic User',email:'synthetic@example.invalid'},astrologerProfile:{displayName:'Synthetic Professional'}};
const basePartner={id:'synthetic-pandit-1',name:'Synthetic Pandit',region:'Delhi',traditions:['rudrabhishek'],reviewStatus:'VERIFIED',reviewedAt:now,evidenceUrl:'https://example.invalid/synthetic-evidence'};
const jsonRow=row=>JSON.parse(JSON.stringify(row));
function reset(){shop=clone(baseShop);puja=clone(basePuja);consultation=clone(baseConsultation);partner=clone(basePartner);audits=[];notices=[];locks=0;paid=false;openPayment=false;collision=false;admin=true;userRole='SUPER_ADMIN';dbUnavailable=false;notification='provider_accepted';transactionDepth=0;pujaLocked=false;pendingAfterLock=false;badCapture=false;}
function update(row,where,data){if(collision||!row||Object.entries(where).some(([key,value])=>row[key]!==value))return 0;Object.assign(row,data,{version:row.version+(data.version?.increment??0),updatedAt:new Date()});return 1;}
const prisma={
 shopOrder:{findMany:async()=>shop?[clone(shop)]:[],findUnique:async({where})=>shop?.id===where.id?clone(shop):null,findUniqueOrThrow:async()=>clone(shop),updateMany:async({where,data})=>({count:update(shop,where,data)})},
 pujaBookingRequest:{findMany:async()=>puja?[clone(puja)]:[],findUnique:async({where})=>puja?.id===where.id?clone(puja):null,findUniqueOrThrow:async()=>clone(puja),updateMany:async({where,data})=>({count:update(puja,where,data)})},
 pujaPartner:{findUnique:async({where})=>partner?.id===where.id?clone(partner):null,findMany:async()=>partner?[clone(partner)]:[]},
 payment:{findFirst:async({where})=>{
  if(where.purpose!=='PUJA_BOOKING')return paid||openPayment?{id:'synthetic-payment-not-real'}:null;
  assert.ok(transactionDepth>0&&pujaLocked,'Puja ledger checks must occur after the booking row lock');
  const states=typeof where.status==='string'?[where.status]:where.status?.in??[];
  if(where.provider){
   assert.equal(where.provider,'RAZORPAY');assert.equal(where.currency,'INR');
   assert.equal(where.amount,puja.quotedPricePaise/100);assert.equal(where.userId,puja.userId);
   assert.deepEqual(where.providerOrderId,{not:null});assert.deepEqual(where.providerPaymentId,{not:null});
   assert.deepEqual(where.AND,[{metadata:{path:['pujaBookingId'],equals:puja.id}},{metadata:{path:['pujaTopicId'],equals:puja.topicId}},{metadata:{path:['gatewayStatus'],equals:'captured'}}]);
   if(badCapture)return null;
  }else assert.deepEqual(where.metadata,{path:['pujaBookingId'],equals:puja.id});
  return paid&&states.includes('PAID')?{id:'synthetic-payment-not-real',status:'PAID'}:openPayment&&states.includes('PENDING')?{id:'synthetic-pending-not-real',status:'PENDING'}:null;
 }},
 consultationBooking:{findMany:async()=>{if(dbUnavailable)throw Error('Synthetic isolated database outage');return consultation?[clone(consultation)]:[];},findUnique:async({where})=>consultation?.id===where.id?clone(consultation):null,findUniqueOrThrow:async()=>clone(consultation),updateMany:async({where,data})=>{if(where.id!==consultation.id||new Date(where.updatedAt).getTime()!==consultation.updatedAt.getTime()||where.status!==consultation.status||where.paymentStatus!==consultation.paymentStatus)return {count:0};consultation={...consultation,...data};return {count:1};}},
 adminActionLog:{create:async({data})=>{audits.push(data);return data;},count:async({where})=>audits.filter(row=>row.action===where.action&&row.targetId===where.targetId&&row.targetType===where.targetType).length},
 $queryRaw:async(strings,...values)=>{locks++;if(String(strings).includes('public."PujaBookingRequest"')&&String(strings).includes('FOR UPDATE')){assert.ok(transactionDepth>0);assert.equal(values[0],puja.id);pujaLocked=true;if(pendingAfterLock)openPayment=true;}return [{locked:'fixture'}];},$transaction:async callback=>{transactionDepth++;try{return await callback(prisma);}finally{transactionDepth--;}}
};
const ok=(data,init)=>Response.json({data},init),fail=(error,status)=>Response.json({error},{status});
const overrides={
 'server-only':{},'next/headers':{cookies:async()=>({get:()=>({value:locale})})},
 '@/lib/db':{prisma},'@/lib/auth/jwt':{getCurrentUser:async()=>admin?{...user,role:userRole}:null},'@/lib/auth/roles':{getAdminApiUser:async()=>admin?user:null,requireAdminRole:async()=>{if(!admin)throw Error('FORBIDDEN');return user;}},
 '@/lib/api':{ok,fail,validateJson:async(request,schema)=>schema.parse(await request.json()),handleApiError:()=>fail('Invalid request',422)},
 '@/lib/env':{env:{}},'@/lib/email/email-service':{getEmailReadiness:()=>({emailEnabled:false})},'@/lib/payments/readiness':{getRazorpayReadiness:()=>({enabled:false})},'@/lib/puja/offerings':{getPublishedPujaOffers:async()=>({})},
 '@/lib/notifications/web-push':{},'@/lib/monitoring/logger':{logger:{info(){},warn(){}}},'@/lib/seo':{seo:input=>input},
 '@/components/admin-shop-orders':{AdminShopOrders:()=>React.createElement('div',null,'synthetic-shop-shell')},
 '@/components/admin-puja-bookings':{AdminPujaBookings:()=>React.createElement('div',null,'synthetic-puja-shell')},
 '@/components/admin-consultations-content':{AdminConsultationsContent:props=>React.createElement('div',{'data-available':String(props.initialAvailable),'data-count':props.initialBookings.length})}
};
function resolve(name,file){const base=name.startsWith('@/')?path.join(root,name.slice(2)):path.resolve(path.dirname(file),name);const found=['','.ts','.tsx','.js'].map(ext=>base+ext).find(existsSync);if(!found)throw Error('Cannot resolve '+name);return found;}
function load(file){if(cache.has(file))return cache.get(file).exports;const loaded={exports:{}};cache.set(file,loaded);const local=name=>Object.hasOwn(overrides,name)?overrides[name]:name.startsWith('@/')||name.startsWith('.')?load(resolve(name,file)):require(name);const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;new Function('require','module','exports',code)(local,loaded,loaded.exports);return loaded.exports;}
const moduleFor=file=>load(path.join(root,file)),request=(body,method='POST')=>new Request('https://naksharix-fixture.invalid/api',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const realNotices=moduleFor('lib/notifications/fulfilment-updates.ts');
overrides['@/lib/notifications/fulfilment-updates']={isNotifiableFulfilmentStatus:realNotices.isNotifiableFulfilmentStatus,notifyCustomerOfFulfilmentChange:async input=>{const stored=input.kind==='shop'?shop:puja;assert.equal(stored.status,input.status,'Notice must follow persisted status');assert.equal(stored.version,input.expectedVersion,'Notice must bind the persisted version');notices.push(input);return {outcome:notification};}};
const shopRoute=moduleFor('app/api/admin/shop-orders/route.ts'),pujaRoute=moduleFor('app/api/admin/puja-bookings/route.ts'),retry=moduleFor('app/api/admin/fulfilment-notification/route.ts'),consultationRoute=moduleFor('app/api/admin/bookings/status/route.ts'),contracts=moduleFor('lib/admin/fulfilment-contract.ts');
const shopInput=extra=>({id:shop.id,expectedVersion:shop.version,status:shop.status,shippingPaise:shop.shippingPaise,taxPaise:shop.taxPaise,trackingReference:shop.trackingReference,fulfillmentEvidenceUrl:shop.fulfillmentEvidenceUrl,adminNote:'Recorded synthetic owner note',...extra});
const pujaInput=extra=>({id:puja.id,expectedVersion:puja.version,status:puja.status,partnerId:puja.partnerId,scheduledAt:puja.scheduledAt?.toISOString()??null,adminNote:'Recorded synthetic Pandit coordination note',partnerAcceptanceConfirmed:false,evidenceUrl:puja.evidenceUrl,...extra});
const consultationInput=extra=>({bookingId:consultation.id,expectedUpdatedAt:consultation.updatedAt.toISOString(),status:'ACCEPTED',paymentStatus:'PAID',meetingLink:'https://meet.google.com/abc-defg-hij',adminNote:'Recorded synthetic note',...extra});
let routeCases=0,pageCases=0;
async function expectStatus(handler,input,status,method='PATCH'){const before=notices.length,response=await handler(request(input,method));assert.equal(response.status,status);if(status!==200)assert.equal(notices.length,before,'Rejected request must not notify');routeCases++;return response;}
reset();let old=jsonRow(shop),input=shopInput({status:'PACKING'}),response=await expectStatus(shopRoute.PATCH,input,200),body=await response.json();assert.ok(contracts.savedShopOrder(body,{...old,...input},old));assert.equal(shop.paymentStatus,'PAID');assert.equal(body.data.paymentCollected,false);assert.equal(body.data.onlinePaymentVerified,false);assert.equal(locks,1);assert.equal(audits[0].action,'shop.order.update');
for(const [extra,status] of [[{expectedVersion:2},409],[{status:'DELIVERED'},422],[{status:'CANCELED'},409],[{shippingPaise:100},409],[{shippingPaise:-1},422]]){reset();await expectStatus(shopRoute.PATCH,shopInput(extra),status);}
reset();shop.paymentStatus='UNPAID';await expectStatus(shopRoute.PATCH,shopInput({status:'PACKING'}),422);
reset();shop.status='PACKING';await expectStatus(shopRoute.PATCH,shopInput({status:'DISPATCHED',trackingReference:null}),422);
reset();shop.status='PACKING';await expectStatus(shopRoute.PATCH,shopInput({status:'DISPATCHED',trackingReference:'SYNTHETIC-NOT-REAL'}),200);assert.equal(shop.trackingReference,'SYNTHETIC-NOT-REAL');
reset();shop.paymentStatus='UNPAID';shop.status='REQUESTED';old=jsonRow(shop);input=shopInput({status:'CONFIRMED'});response=await expectStatus(shopRoute.PATCH,input,200);body=await response.json();assert.ok(contracts.savedShopOrder(body,{...old,...input},old));assert.equal(body.data.order.paymentStatus,'UNPAID');
reset();shop.paymentStatus='UNPAID';shop.status='REQUESTED';shop.deliveryCountry='US';shop.postalCode='10001';shop.shippingPaise=null;shop.taxPaise=null;shop.totalPaise=null;
old=jsonRow(shop);const manualQuote={carrier:'Synthetic Carrier',evidenceReference:'SYNTHETIC-NOT-A-REAL-QUOTE',expiresAt:future.toISOString(),dutiesMode:'RECIPIENT_MAY_PAY',confirmed:true};input=shopInput({status:'CONFIRMED',shippingPaise:12445,taxPaise:678,manualQuote});response=await expectStatus(shopRoute.PATCH,input,200);body=await response.json();assert.ok(contracts.savedShopOrder(body,{...old,...input},old,manualQuote));assert.equal(body.data.order.totalPaise,113123);assert.equal(body.data.order.paymentStatus,'UNPAID');assert.equal(audits[0].metadata.quoteEvidenceReference,manualQuote.evidenceReference);
for(const [extra,status] of [[{manualQuote:{...manualQuote,confirmed:false}},422],[{manualQuote:{...manualQuote,expiresAt:new Date(Date.now()-86400000).toISOString()}},422],[{manualQuote:undefined},422]]){shop={...clone(baseShop),status:'REQUESTED',paymentStatus:'UNPAID',deliveryCountry:'US',postalCode:'10001',shippingPaise:null,taxPaise:null,totalPaise:null};await expectStatus(shopRoute.PATCH,shopInput({status:'CONFIRMED',shippingPaise:12445,taxPaise:678,...extra}),status);}
reset();shop.paymentStatus='UNPAID';openPayment=true;await expectStatus(shopRoute.PATCH,shopInput({shippingPaise:100}),409);assert.equal(shop.shippingPaise,0);
reset();collision=true;await expectStatus(shopRoute.PATCH,shopInput({status:'PACKING'}),409);
reset();admin=false;assert.equal((await shopRoute.GET()).status,403);await expectStatus(shopRoute.PATCH,shopInput(),403);
reset();old=jsonRow(puja);input=pujaInput({status:'CONFIRMED',partnerId:partner.id,partnerAcceptanceConfirmed:true});response=await expectStatus(pujaRoute.PATCH,input,200);body=await response.json();assert.ok(contracts.savedPujaBooking(body,{...old,...input},old));assert.equal(body.data.paymentVerified,false);assert.equal(body.data.partnerAssigned,true);assert.equal(audits[0].metadata.partnerAcceptanceConfirmed,true);
for(const [extra,status] of [[{status:'CONFIRMED',partnerId:basePartner.id},422],[{status:'CONFIRMED',partnerId:basePartner.id,partnerAcceptanceConfirmed:true,adminNote:'short'},422],[{expectedVersion:3},409],[{status:'COMPLETED'},422],[{evidenceUrl:'http://example.invalid/evidence'},422]]){reset();await expectStatus(pujaRoute.PATCH,pujaInput(extra),status);}
for(const badPartner of [{traditions:['Puja']},{reviewStatus:'PENDING'},{reviewedAt:null},{evidenceUrl:null}]){reset();Object.assign(partner,badPartner);await expectStatus(pujaRoute.PATCH,pujaInput({status:'CONFIRMED',partnerId:partner.id,partnerAcceptanceConfirmed:true}),422);}
reset();puja.status='CONFIRMED';puja.partnerId=partner.id;old=jsonRow(puja);input=pujaInput({status:'SCHEDULED',scheduledAt:future.toISOString(),partnerAcceptanceConfirmed:true});response=await expectStatus(pujaRoute.PATCH,input,200);body=await response.json();assert.ok(contracts.savedPujaBooking(body,{...old,...input},old));assert.equal(new Date(body.data.booking.scheduledAt).getTime(),future.getTime());
reset();puja.status='CONFIRMED';puja.partnerId=partner.id;await expectStatus(pujaRoute.PATCH,pujaInput({status:'SCHEDULED',scheduledAt:new Date(Date.now()-86400000).toISOString(),partnerAcceptanceConfirmed:true}),422);
reset();puja.status='SCHEDULED';puja.partnerId=partner.id;puja.scheduledAt=future;await expectStatus(pujaRoute.PATCH,pujaInput({status:'IN_PROGRESS',partnerAcceptanceConfirmed:true}),409);
reset();puja.status='CONFIRMED';puja.partnerId=partner.id;paid=true;await expectStatus(pujaRoute.PATCH,pujaInput({status:'CANCELED'}),409);
reset();paid=true;await expectStatus(pujaRoute.PATCH,pujaInput({status:'REJECTED'}),409);
for(const status of ['CANCELED','REJECTED']){
 reset();openPayment=true;const unchanged=clone(puja);await expectStatus(pujaRoute.PATCH,pujaInput({status}),409);assert.deepEqual(puja,unchanged);assert.equal(audits.length,0);
 reset();pendingAfterLock=true;await expectStatus(pujaRoute.PATCH,pujaInput({status}),409);assert.equal(puja.status,'REQUESTED');assert.equal(audits.length,0);
 reset();await expectStatus(pujaRoute.PATCH,pujaInput({status}),200);assert.equal(puja.status,status);assert.equal(locks,1);
}
const past=new Date(Date.now()-86400000);
function preparedPuja(status,at=past){reset();puja.status=status;puja.partnerId=partner.id;puja.scheduledAt=at;paid=true;}
preparedPuja('SCHEDULED');badCapture=true;await expectStatus(pujaRoute.PATCH,pujaInput({status:'IN_PROGRESS',partnerAcceptanceConfirmed:true}),409);assert.equal(puja.status,'SCHEDULED');
preparedPuja('SCHEDULED',future);await expectStatus(pujaRoute.PATCH,pujaInput({status:'IN_PROGRESS',partnerAcceptanceConfirmed:true}),422);
preparedPuja('SCHEDULED');response=await expectStatus(pujaRoute.PATCH,pujaInput({status:'IN_PROGRESS',partnerAcceptanceConfirmed:true}),200);assert.equal((await response.json()).data.paymentVerified,true);assert.equal(puja.status,'IN_PROGRESS');assert.equal(locks,1);
preparedPuja('IN_PROGRESS');await expectStatus(pujaRoute.PATCH,pujaInput({status:'COMPLETED',partnerAcceptanceConfirmed:true}),422);assert.equal(puja.status,'IN_PROGRESS');
preparedPuja('IN_PROGRESS',future);await expectStatus(pujaRoute.PATCH,pujaInput({status:'COMPLETED',partnerAcceptanceConfirmed:true,evidenceUrl:'https://example.invalid/synthetic-completion-proof'}),422);
preparedPuja('IN_PROGRESS');response=await expectStatus(pujaRoute.PATCH,pujaInput({status:'COMPLETED',partnerAcceptanceConfirmed:true,evidenceUrl:'https://example.invalid/synthetic-completion-proof'}),200);assert.equal(puja.status,'COMPLETED');assert.equal(audits[0].metadata.completionEvidencePresent,true);assert.equal((await response.json()).data.paymentVerified,true);
console.log('S202_TRANSACTION_AND_COMPLETION_GUARD_PASS '+JSON.stringify({additionalActualRouteCases:12,isolatedFixtures:true,providerCalls:0,productionWrites:0,externalFulfilmentClaimed:false}));
reset();collision=true;await expectStatus(pujaRoute.PATCH,pujaInput({status:'CONFIRMED',partnerId:partner.id,partnerAcceptanceConfirmed:true}),409);
reset();admin=false;assert.equal((await pujaRoute.GET()).status,403);await expectStatus(pujaRoute.PATCH,pujaInput(),403);
for(const kind of ['shop','puja']){
 reset();puja.status='CONFIRMED';let current=kind==='shop'?shop:puja;const retryInput={kind,id:current.id,expectedVersion:current.version};
 for(const outcome of ['provider_accepted','unavailable']){notification=outcome;response=await expectStatus(retry.POST,retryInput,200,'POST');body=await response.json();assert.ok(contracts.notificationRetryRecorded(body,{kind,id:current.id,version:current.version,status:current.status}));assert.equal(body.data.notification.outcome,outcome);assert.equal(notices.at(-1).userId,current.userId);}
 await expectStatus(retry.POST,retryInput,429,'POST');assert.equal(audits.filter(row=>row.action==='fulfilment.email.retry.claim').length,2);assert.equal(locks,3);
 reset();puja.status='CONFIRMED';current=kind==='shop'?shop:puja;await expectStatus(retry.POST,{...retryInput,expectedVersion:current.version-1},409,'POST');
 reset();if(kind==='shop')shop.status='REQUESTED';else puja.status='REQUESTED';await expectStatus(retry.POST,retryInput,422,'POST');
 reset();await expectStatus(retry.POST,{...retryInput,email:'arbitrary@example.invalid'},422,'POST');
 reset();admin=false;await expectStatus(retry.POST,retryInput,403,'POST');
}
reset();input=consultationInput();response=await expectStatus(consultationRoute.POST,input,200,'POST');body=await response.json();assert.ok(contracts.consultationUpdateRecorded(body,{id:input.bookingId,...input}));assert.equal(body.data.booking.metadata.retained,true);assert.equal(body.data.booking.metadata.astrologerNote,'Private practitioner note');assert.equal(audits[0].action,'UPDATE_CONSULTATION_BOOKING');
for(const meetingLink of ['javascript:alert(1)','http://meet.google.com/abc-defg-hij','https://meet.google.com.evil.invalid/room','https://name@meet.google.com/room','https://meet.google.com/']){reset();await expectStatus(consultationRoute.POST,consultationInput({meetingLink}),422,'POST');}
reset();userRole='USER';await expectStatus(consultationRoute.POST,consultationInput(),403,'POST');reset();admin=false;await expectStatus(consultationRoute.POST,consultationInput(),403,'POST');
const pages=[['app/admin/shop-orders/page.tsx','shopTitle'],['app/admin/puja-bookings/page.tsx','pujaTitle'],['app/admin/consultations/page.tsx','consultationTitle']].map(([file,key])=>({page:moduleFor(file),key}));const copyFor=moduleFor('lib/admin/fulfilment-copy.ts').fulfilmentCopy;
reset();for(locale of ['en','hi','hinglish'])for(const {page,key} of pages){const metadata=await page.generateMetadata();assert.ok(metadata.title.startsWith(copyFor(locale)[key]));assert.deepEqual(metadata.robots,{index:false,follow:false});await page.default();pageCases++;}
for(const {page} of pages){admin=false;await assert.rejects(()=>page.default(),/FORBIDDEN/);pageCases++;}admin=true;
dbUnavailable=true;let html=renderToStaticMarkup(await pages[2].page.default());assert.ok(html.includes('data-available="false"'));assert.ok(html.includes('data-count="0"'));pageCases++;
dbUnavailable=false;consultation=null;html=renderToStaticMarkup(await pages[2].page.default());assert.ok(html.includes('data-available="true"'));assert.ok(html.includes('data-count="0"'));pageCases++;
console.log('ADMIN_FULFILMENT_ROUTE_PAGE_PASS '+JSON.stringify({routeCases,pageCases,total:routeCases+pageCases,scope:'actual HTTP handlers, Zod schemas, quote/partner/meeting rules, response readers and private pages; isolated identity, in-memory persistence, transaction adapter and notification transport; no live DB, external payment, provider assertion or genuine message'}));
