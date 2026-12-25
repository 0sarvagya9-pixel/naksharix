import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module,{createRequire} from "node:module";
import {execFileSync} from "node:child_process";
import {randomUUID,createHash} from "node:crypto";
const db=new URL(process.env.DATABASE_URL||"postgresql://invalid/invalid");
assert.equal(process.env.CI,"true");
assert.ok(["postgresql:","postgres:"].includes(db.protocol)&&["localhost","127.0.0.1"].includes(db.hostname)&&db.port==="5432"&&db.pathname==="/naksharix"&&db.username==="postgres","DISPOSABLE_DB_ONLY");
assert.notEqual(process.env.VERCEL_ENV,"production");
assert.equal(process.env.EMAIL_PROVIDER,"disabled");
process.env.NODE_ENV="test";
process.env.ASTROLOGY_PROVIDER="own_engine";
process.env.REPORT_STORAGE_DRIVER="database";
process.env.DIGITAL_PACKAGE_SALES_ENABLED="true";
process.env.DIGITAL_PACKAGE_GENERATION_ENABLED="true";
process.env.PREMIUM_REMINDERS_ENABLED="true";
// Isolated price and credentials, not merchant transactions or approved public prices.
process.env.RAZORPAY_KEY_ID="rzp_test_qa_fixture_never_live";
process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID=process.env.RAZORPAY_KEY_ID;
process.env.RAZORPAY_KEY_SECRET="isolated-fixture-not-a-real-key";
process.env.RAZORPAY_WEBHOOK_SECRET="isolated-fixture-not-a-real-webhook-secret";
const defs=["business-name-numerology","complete-life","family-three","marriage-planning","astrology-course","astrology-workbook","reference-reminders-2027"];
process.env.DIGITAL_PACKAGE_APPROVED_OFFERS=JSON.stringify(defs.map(key=>({key,version:"v1",pricePaise:10000})));
globalThis.fetch=async()=>{throw Error("LIVE_NETWORK_FORBIDDEN_IN_PACKAGE_QA");};
const require=createRequire(import.meta.url),ts=require("typescript");
let fixtureAccount=null;
const oldResolve=Module._resolveFilename,oldLoad=Module._load;
Module._resolveFilename=function(name,...args){return oldResolve.call(this,name.startsWith("@/")?path.resolve(name.slice(2)):name,...args);};
Module._load=function(name,...args){if(name==="@/lib/auth/jwt")return {getCurrentUser:async()=>fixtureAccount};if(name==="server-only")return {};if(name==="razorpay")return class{constructor(){}};if(name==="@/lib/email/email-service")return {getEmailReadiness:()=>({emailEnabled:true}),sendEmail:async()=>{throw Error("DIRECT_EMAIL_FORBIDDEN_IN_QA");}};return oldLoad.call(this,name,...args);};
require.extensions[".ts"]=function(module,file){module._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);};
const {prisma}=require("@/lib/db"),ledger=require("@/lib/digital-packages/ledger"),{packageDraftSchema,preparePackageItems}=require("@/lib/digital-packages/input"),{packageDefinitions,PACKAGE_TERMS_VERSION}=require("@/lib/digital-packages/catalogue");
const {renderPackageItem,renderBoundPackageItem}=require("@/lib/digital-packages/render"),{PDFDocument}=require("pdf-lib");
const {verifyPackageRenderReceipt,packageRenderReceipt}=require("@/lib/digital-packages/render-receipt");
const {readPaidCourse,assessPaidCourse}=require("@/lib/learning/paid-course"),{courseModules}=require("@/lib/learning/paid-course-contract");
const reminder=require("@/lib/calendar/reminder-ledger"),reference=require("@/lib/calendar/reminder-contract");
const id=randomUUID().replaceAll("-",""),userIds=[],receiptIds=[];
const subject=(name,date,time,latitude,longitude,birthPlace)=>({birth:{name,gender:"not_specified",dateOfBirth:date,timeOfBirth:time,birthPlace,latitude,longitude,timezone:5.5},permission:true,romanName:name});
const subjects=[subject("Synthetic Asha","1992-05-18","08:15",28.6139,77.209,"Delhi, India"),subject("Synthetic Ravi","1991-11-23","17:20",19.076,72.8777,"Mumbai, India"),subject("Synthetic Mira","1985-01-10","10:30",22.7196,75.8577,"Indore, India")];
const draft=def=>packageDraftSchema.parse({clientIntent:randomUUID(),productKey:def.key,version:"v1",pricePaise:10000,termsVersion:PACKAGE_TERMS_VERSION,accepted:true,language:"en",subjects:subjects.slice(0,def.subjects),names:def.key==="business-name-numerology"?["Fixture Alpha","Fixture Beta"]:[],question:def.subjects?"Synthetic QA reflection.":""});
const ceremony={date:"2027-02-15",place:"नई दिल्ली",latitude:28.6139,longitude:77.209,timezone:"Asia/Kolkata"};
const proof=[];let docs=0,bindingRejections=0;
try{
 const user=await prisma.user.create({data:{email:"package-"+id+"@example.invalid",name:"Synthetic Package QA",emailVerified:new Date()}});
 userIds.push(user.id);
 const other=await prisma.user.create({data:{email:"package-other-"+id+"@example.invalid",name:"Synthetic Other QA",emailVerified:new Date()}});
 userIds.push(other.id);
 assert.equal((await ledger.availablePackageOffers()).length,7);
 const marriageDef=packageDefinitions.find(d=>d.key==="marriage-planning"),businessDef=packageDefinitions.find(d=>d.key==="business-name-numerology");
 for(const bad of [{date:"2027-02-29"},{timezone:"Unknown/Planet"},{latitude:92},{date:"2027-02-15",timezone:""}]){
  assert.equal(packageDraftSchema.safeParse({...draft(marriageDef),ceremony:{...ceremony,...bad}}).success,false);
 }
 assert.throws(()=>preparePackageItems({...draft(businessDef),ceremony}),/ceremony/);
 // Bind the purchased edition through checkout, completion, private history and download.
 process.env.GLOBAL_LANGUAGE_PREVIEW="true";
 const {GET:download}=require("@/app/api/digital-packages/[orderId]/items/[itemId]/download/route");
 const {GET:history}=require("@/app/api/payments/history/route");
 const {readPackageDraftAck,readPackageAccount}=require("@/lib/digital-packages/customer-contract");
 const {GET:account}=require("@/app/api/digital-packages/route");
 const migration="prisma/migrations/20261203154500_business_document_locale/migration.sql";
 const migrateEdition=()=>execFileSync(process.execPath,[
  "node_modules/prisma/build/index.js","db","execute","--file",migration,"--schema","prisma/schema.prisma"
 ],{stdio:"inherit"});
 for(const [code,tag] of Object.entries({en:"en-IN",hi:"hi-IN",hinglish:"hi-Latn-IN",bn:"bn",mr:"mr",fr:"fr",es:"es"})){
  fixtureAccount=user;
  const local=["en","hi","hinglish"].includes(code);
  const input={...draft(businessDef),language:local?code:"hi",...(!local?{documentLocale:code}:{})};
  const {order}=await ledger.preparePackage(user.id,input);
  assert.equal(order.documentLocale,code);
  const ack={clientIntent:input.clientIntent,order:JSON.parse(JSON.stringify(order))};
  assert.ok(readPackageDraftAck(ack,input));
  assert.equal(readPackageDraftAck({...ack,order:{...ack.order,documentLocale:code==="hi"?"en":"hi"}},input),null);
  const paymentTerms=await ledger.resolvePackageCheckout(user.id,order.id,"v1",10000);
  assert.equal(paymentTerms.metadata.documentLocale,code);
  const payment=await prisma.payment.create({data:{userId:user.id,provider:"RAZORPAY",purpose:"DIGITAL_PACKAGE",status:"PAID",amount:100,currency:"INR",providerPaymentId:"pay_edition"+id+code,metadata:{...paymentTerms.metadata,gatewayStatus:"captured"}}});
  await prisma.digitalPackageOrder.update({where:{id:order.id},data:{status:"PAID",paymentId:payment.id,documentLocale:null}});
  migrateEdition();
  assert.equal((await prisma.digitalPackageOrder.findUniqueOrThrow({where:{id:order.id}})).documentLocale,code);
  const itemId=order.items[0].id, claim=await ledger.claimPackageItem(user.id,order.id,itemId);
  assert.equal(claim.kind,"claimed");
  const {bytes,receipt}=await renderBoundPackageItem(claim.item,claim.createdAt);
  const wrong=await PDFDocument.load(bytes);
  wrong.setLanguage(code==="hi"?"en-IN":"hi-IN");
  const wrongBytes=Buffer.from(await wrong.save());
  // Deliberately attest a wrong edition in this isolated test to retain the independent edition guard.
  await assert.rejects(ledger.completePackageItem(user.id,order.id,itemId,claim.leaseToken,wrongBytes,packageRenderReceipt(claim.item,claim.createdAt,wrongBytes)),/EDITION_MISMATCH/);
  assert.equal(await ledger.completePackageItem(user.id,order.id,itemId,claim.leaseToken,bytes,receipt),true);
  assert.equal((await prisma.digitalPackageItem.findUniqueOrThrow({where:{id:itemId}})).privateInput,null);
  const getFile=()=>download(new Request("http://localhost/download"),{params:Promise.resolve({orderId:order.id,itemId})});
  if(code==="bn"){
   // Simulate a completed order created before edition metadata existed.
   await prisma.digitalPackageOrder.update({where:{id:order.id},data:{documentLocale:null}});
   migrateEdition();
   assert.equal((await prisma.digitalPackageOrder.findUniqueOrThrow({where:{id:order.id}})).documentLocale,null);
  }
  fixtureAccount=other;assert.equal((await getFile()).status,403);
  fixtureAccount=user;const response=await getFile();assert.equal(response.status,200);
  assert.equal(response.headers.get("Content-Language"),tag);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
  const orders=readPackageAccount((await (await account(new Request("http://localhost/api/digital-packages"))).json()).data);
  assert.equal(orders.orders.find(o=>o.id===order.id).documentLocale,code);
  const payments=(await (await history()).json()).data.payments;
  assert.equal(payments.find(p=>p.id===payment.id).metadata.documentLocale,code);
 }
 const studyOffers=packageDefinitions.filter(d=>["astrology-course","astrology-workbook"].includes(d.key));
 for(const def of studyOffers){
  for(const language of ["hi","hinglish"]){
   const input={...draft(def),language},tag=language==="hi"?"hi-IN":"hi-Latn-IN";
   assert.throws(()=>preparePackageItems(input),/English/);
   assert.throws(()=>preparePackageItems({...input,documentLocale:"mr"},true),/business-name/);
   const saved=await ledger.preparePackage(user.id,input);
   assert.equal(saved.kind,"saved");
   const order=saved.order,itemId=order.items[0].id;
   assert.equal(order.documentLocale,language);
   const ack={clientIntent:input.clientIntent,order:JSON.parse(JSON.stringify(order))};
   assert.ok(readPackageDraftAck(ack,input));
   assert.equal(readPackageDraftAck({...ack,order:{...ack.order,documentLocale:null}},input),null);
   const terms=await ledger.resolvePackageCheckout(user.id,order.id,"v1",10000);
   assert.equal(terms.metadata.documentLocale,language);
   const payment=await prisma.payment.create({data:{userId:user.id,provider:"RAZORPAY",purpose:"DIGITAL_PACKAGE",status:"PAID",amount:100,currency:"INR",providerPaymentId:"pay_study"+id+def.key+language,metadata:{...terms.metadata,gatewayStatus:"captured"}}});
   await prisma.digitalPackageOrder.update({where:{id:order.id},data:{status:"PAID",paymentId:payment.id}});
   const claim=await ledger.claimPackageItem(user.id,order.id,itemId);
   assert.equal(claim.kind,"claimed");
   const {bytes,receipt}=await renderBoundPackageItem(claim.item,claim.createdAt),pdf=await PDFDocument.load(bytes);
   assert.equal(pdf.catalog.get(require("pdf-lib").PDFName.of("Lang")).decodeText(),tag);
   assert.equal(pdf.getPageCount(),8);
   pdf.setLanguage("en-IN");
   const wrongBytes=Buffer.from(await pdf.save());
   await assert.rejects(ledger.completePackageItem(user.id,order.id,itemId,claim.leaseToken,wrongBytes,packageRenderReceipt(claim.item,claim.createdAt,wrongBytes)),/EDITION_MISMATCH/);
   assert.equal(await ledger.completePackageItem(user.id,order.id,itemId,claim.leaseToken,bytes,receipt),true);
   assert.equal((await prisma.digitalPackageItem.findUniqueOrThrow({where:{id:itemId}})).privateInput,null);
   assert.equal(await ledger.loadPackageItemForDownload(other.id,order.id,itemId),null);
   assert.equal((await ledger.loadPackageItemForDownload(user.id,order.id,itemId)).language,tag);
   if(def.key==="astrology-course"){
    for(const mod of courseModules){
     const lesson=await readPaidCourse(user.id,order.id,mod.id);
     assert.equal(lesson.contentLocale,language);
     assert.notEqual(lesson.lesson.caseStudy,mod.caseStudy);
     assert.ok(lesson.lesson.questions.every(q=>!Object.hasOwn(q,"correct")&&!Object.hasOwn(q,"explanation")));
     const check=await assessPaidCourse(user.id,order.id,mod.id,mod.questions.map(q=>q.correct));
     assert.ok(check.passed);
     assert.ok(check.feedback.every((q,i)=>q.explanation!==mod.questions[i].explanation));
    }
    assert.ok((await readPaidCourse(user.id,order.id)).modules.every(m=>m.completed));
    assert.equal(await readPaidCourse(other.id,order.id),null);
   }
  }
 }
 console.log("STUDY_EDITION_DELIVERY_PASS products=2 newEditions=2 localizedLessons=14");
 fixtureAccount=null;
 delete process.env.GLOBAL_LANGUAGE_PREVIEW;
 console.log("BUSINESS_EDITION_DELIVERY_PASS languages=7 mismatchRejected=7 privateDownloads=7 historicalRecovery=1");
 const fixedDate=new Date("2026-12-01T00:00:00Z");
 for(const language of ["en","hi","hinglish"]){
  for(const def of [marriageDef,businessDef]){
   const fixture={...draft(def),language,...(def===marriageDef?{ceremony}:{})};
   const item=preparePackageItems(fixture).at(-1);
   if(def===marriageDef)assert.ok(item.privateInput.people.every(person=>!Object.hasOwn(person,"latitude")&&!Object.hasOwn(person,"birthPlace")));
   const bytes=await renderPackageItem({...item,id:"localized-fixture"},fixedDate);
   const loaded=await PDFDocument.load(bytes);
   assert.equal(loaded.getPageCount(),def===marriageDef?7:4);
   assert.equal(loaded.catalog.get(require("pdf-lib").PDFName.of("Lang")).decodeText(),{en:"en-IN",hi:"hi-IN",hinglish:"hi-Latn-IN"}[language]);
   if(process.env.PACKAGE_QA_DIR){fs.mkdirSync(process.env.PACKAGE_QA_DIR,{recursive:true});fs.writeFileSync(path.join(process.env.PACKAGE_QA_DIR,def.key+"-"+language+".pdf"),bytes);}
  }
 }
 const legacy=await PDFDocument.load(await renderPackageItem({id:"historical",kind:"marriage-workbook",privateInput:{language:"en"}},fixedDate));
 assert.equal(legacy.getPageCount(),6);
 const legacyNames=await PDFDocument.load(await renderPackageItem({id:"historical",kind:"business-name",privateInput:{names:["ABC","XYZ"]}},fixedDate));
 assert.equal(legacyNames.getPageCount(),4);
 console.log("DIGITAL_PACKAGE_LOCALIZED_PDF_PASS "+JSON.stringify({languages:3,localizedPdfs:6,historicalInputs:2,rejectedCeremonies:5}));
 const cancellation=await ledger.preparePackage(user.id,draft(packageDefinitions.find(d=>d.key==="family-three")));
 assert.equal(cancellation.kind,"saved");
 assert.equal(await ledger.cancelPackageDraft(other.id,cancellation.order.id),false);
 assert.equal(await ledger.cancelPackageDraft(user.id,cancellation.order.id),true);
 const canceled=await prisma.digitalPackageOrder.findUniqueOrThrow({where:{id:cancellation.order.id},include:{items:true}});
 assert.equal(canceled.status,"CANCELED");assert.ok(canceled.items.every(i=>i.privateInput===null));
 for(const def of packageDefinitions.filter(d=>defs.includes(d.key))){
  const input=draft(def),saved=await ledger.preparePackage(user.id,input);
  assert.equal(saved.kind,"saved",def.key);const order=saved.order;
  assert.deepEqual(order.items.map(i=>i.kind),[...def.kinds]);
  assert.ok(await ledger.resolvePackageCheckout(user.id,order.id,"v1",10000));
  assert.equal(await ledger.resolvePackageCheckout(user.id,order.id,"v1",10001),null);
  assert.equal(await ledger.resolvePackageCheckout(other.id,order.id,"v1",10000),null);
  const duplicate=await ledger.preparePackage(user.id,input);assert.equal(duplicate.order.id,order.id);
  const changed=await ledger.preparePackage(user.id,{...input,language:def.language==="multilingual"?"hi":"en",...(def.key==="business-name-numerology"?{names:["Fixture Delta","Fixture Gamma"]}:{}),...(def.key==="astrology-course"||def.key==="astrology-workbook"?{question:""}:{})});
  if(def.language==="multilingual"||def.key==="business-name-numerology")assert.equal(changed.kind,"conflict");
  const metadata={digitalPackageId:order.id,digitalPackageKey:def.key,digitalPackageVersion:"v1",digitalPackagePricePaise:10000,digitalPackageTermsVersion:PACKAGE_TERMS_VERSION,gatewayStatus:"captured"};
  const payment=await prisma.payment.create({data:{userId:user.id,provider:"RAZORPAY",purpose:"DIGITAL_PACKAGE",status:"PAID",amount:100,currency:"INR",providerPaymentId:"pay_QA"+id+docs,metadata}});
  await prisma.digitalPackageOrder.update({where:{id:order.id},data:{status:"PAID",paymentId:payment.id}});
  let previousBound=null;
  for(const item of order.items){
   assert.equal((await ledger.claimPackageItem(other.id,order.id,item.id)).kind,"denied");
   assert.equal(await ledger.loadPackageItemForDownload(user.id,order.id,item.id),null);
   const claims=await Promise.all([ledger.claimPackageItem(user.id,order.id,item.id),ledger.claimPackageItem(user.id,order.id,item.id)]);
   assert.deepEqual(claims.map(c=>c.kind).sort(),["busy","claimed"]);
   const claim=claims.find(c=>c.kind==="claimed");
   if(def.key==="complete-life"&&item.kind==="numerology-lo-shu-report"){
    assert.deepEqual(Object.keys(claim.item.privateInput.birth).sort(),["dateOfBirth","name"]);
    assert.equal(claim.item.privateInput.extra.romanName,subjects[0].romanName);
    const previous={...claim.item,privateInput:{...claim.item.privateInput,birth:subjects[0].birth}};
    const previousPdf=await PDFDocument.load(await renderPackageItem(previous,claim.createdAt));
    assert.ok(previousPdf.getPageCount()>1,"historical paid full-birth envelope still renders the name/date report");
   }
   const {bytes,receipt}=await renderBoundPackageItem(claim.item,claim.createdAt);
   const pdf=await PDFDocument.load(bytes);assert.ok(pdf.getPageCount()>=1);assert.ok(pdf.getTitle());
   assert.equal(verifyPackageRenderReceipt(claim.item,claim.createdAt,bytes,receipt),true);
   assert.equal(verifyPackageRenderReceipt({...claim.item,kind:"different-kind"},claim.createdAt,bytes,receipt),false);
   assert.equal(verifyPackageRenderReceipt(claim.item,new Date(claim.createdAt.getTime()+1000),bytes,receipt),false);
   assert.equal(verifyPackageRenderReceipt({...claim.item,privateInput:{changed:true}},claim.createdAt,bytes,receipt),false);
   assert.equal(await ledger.completePackageItem(user.id,order.id,item.id,randomUUID(),bytes,receipt),false);
   await assert.rejects(ledger.completePackageItem(user.id,order.id,item.id,claim.leaseToken,bytes,""),/BINDING_MISMATCH/);bindingRejections++;
   await assert.rejects(ledger.completePackageItem(user.id,order.id,item.id,claim.leaseToken,Buffer.concat([bytes,Buffer.from("\n% altered fixture\n")]),receipt),/BINDING_MISMATCH/);bindingRejections++;
   if(previousBound){
    await assert.rejects(ledger.completePackageItem(user.id,order.id,item.id,claim.leaseToken,previousBound.bytes,previousBound.receipt),/BINDING_MISMATCH/);bindingRejections++;
   }
   const uncommitted=await prisma.digitalPackageItem.findUniqueOrThrow({where:{id:item.id}});
   assert.equal(uncommitted.status,"GENERATING");assert.ok(uncommitted.privateInput);assert.equal(uncommitted.pdfBytes,null);
   assert.equal(await ledger.completePackageItem(user.id,order.id,item.id,claim.leaseToken,bytes,receipt),true);
   previousBound={bytes,receipt};
   const row=await prisma.digitalPackageItem.findUniqueOrThrow({where:{id:item.id}});
   assert.equal(row.privateInput,null);assert.equal(row.pdfChecksum,createHash("sha256").update(bytes).digest("hex"));assert.equal(row.attempts,1);
   const file=await ledger.loadPackageItemForDownload(user.id,order.id,item.id);
   assert.deepEqual(file.bytes,bytes);
   assert.equal(await ledger.loadPackageItemForDownload(other.id,order.id,item.id),null);
   assert.equal((await ledger.claimPackageItem(user.id,order.id,item.id)).kind,"ready");
   if(process.env.PACKAGE_QA_DIR){fs.mkdirSync(process.env.PACKAGE_QA_DIR,{recursive:true});fs.writeFileSync(path.join(process.env.PACKAGE_QA_DIR,def.key+"-"+item.position+"-"+item.kind+".pdf"),bytes);}
   docs++;
  }
  if(def.key==="astrology-course"){
   for(const m of courseModules){
    assert.equal(await readPaidCourse(other.id,order.id,m.id),null);
    const lesson=await readPaidCourse(user.id,order.id,m.id);
    assert.ok(lesson.lesson.questions.every(q=>!("correct" in q)&&!("explanation" in q)));
    const wrong=m.questions.map(q=>(q.correct+1)%3),right=m.questions.map(q=>q.correct);
    assert.equal((await assessPaidCourse(user.id,order.id,m.id,wrong)).passed,false);
    assert.equal((await assessPaidCourse(user.id,order.id,m.id,right)).passed,true);
    await assessPaidCourse(user.id,order.id,m.id,wrong);
   }
   assert.ok((await readPaidCourse(user.id,order.id,undefined)).modules.every(m=>m.completed));
  }
  let revokedReminder=null,revokedDue=null;
  if(def.key==="reference-reminders-2027"){
   const events=reference.referenceReminderEvents();
   assert.ok(events.length>=40&&events.every(e=>e.date.startsWith("2027-")&&e.sourceUrl.startsWith("https://")));
   assert.equal(new Set(events.map(e=>e.id)).size,events.length);
   const clock=new Date("2026-11-25T00:00:00Z");
   const options=events.filter((e,i)=>i===events.findIndex(x=>x.date===e.date));
   const inputFor=(event,leadDays=1)=>({orderId:order.id,eventId:event.id,leadDays,consent:true,consentVersion:reference.REMINDER_CONSENT_VERSION});
   assert.equal(await reminder.scheduleReminder(other.id,inputFor(options[0]),clock),null);
   assert.equal(await reminder.scheduleReminder(user.id,{...inputFor(options[0]),consent:false},clock),null);
   assert.equal(await reminder.scheduleReminder(user.id,{...inputFor(options[0]),consentVersion:"stale"},clock),null);
   assert.equal(await reminder.scheduleReminder(user.id,{...inputFor(options[0]),eventId:"unreviewed-date"},clock),null);
   assert.equal(await reminder.scheduleReminder(user.id,inputFor(options[0]),new Date("2028-01-01")),null);
   const a=await reminder.scheduleReminder(user.id,inputFor(options[0]),clock);assert.ok(a);
   const replay=await reminder.scheduleReminder(user.id,inputFor(options[0]),clock);assert.equal(replay.id,a.id);
   assert.equal(await reminder.cancelReminder(other.id,a.id),false);
   const saved=await prisma.referenceReminder.findUniqueOrThrow({where:{id:a.id}});
   assert.equal(saved.dueAt.toISOString(),reference.reminderDueAt(options[0],1).toISOString());
   assert.equal(saved.recipientDigest.length,64);assert.ok(!saved.recipientDigest.includes(user.email));
   const mine=await reminder.reminderAccount(user.id,clock);assert.ok(mine.orders.some(o=>o.id===order.id));
   const stranger=await reminder.reminderAccount(other.id,clock);assert.equal(stranger.orders.length,0);assert.equal(stranger.reminders.length,0);
   // A bounded worker must never sell more scheduling slots for the same day than it can process.
   assert.equal(reference.REMINDER_DAILY_CAPACITY,5);
   assert.equal(reference.referenceReminderSalesWindowOpen(clock),true);
   assert.equal(reference.referenceReminderSalesWindowOpen(reference.reminderDueAt(events[events.length-1],1)),false);
   assert.equal((await ledger.preparePackage(user.id,draft(def))).kind,"conflict","No duplicate annual entitlement purchase");
   // Six independently paid synthetic accounts compete for five slots on one later delivery day.
   const capacityEvent=options[options.length-1],capacityAccounts=[];
   for(let i=0;i<6;i++){
    const customer=await prisma.user.create({data:{email:"reminder-capacity-"+i+"-"+id+"@example.invalid",name:"Synthetic Reminder Capacity",emailVerified:new Date()}});userIds.push(customer.id);
    const prepared=await ledger.preparePackage(customer.id,draft(def));assert.equal(prepared.kind,"saved");
    const capacityOrder=prepared.order;
    const capacityPayment=await prisma.payment.create({data:{userId:customer.id,provider:"RAZORPAY",purpose:"DIGITAL_PACKAGE",status:"PAID",amount:100,currency:"INR",providerPaymentId:"pay_CAP"+id+i,metadata:{...metadata,digitalPackageId:capacityOrder.id}}});
    await prisma.digitalPackageOrder.update({where:{id:capacityOrder.id},data:{status:"PAID",paymentId:capacityPayment.id}});
    capacityAccounts.push({userId:customer.id,input:{...inputFor(capacityEvent),orderId:capacityOrder.id}});
   }
   const admissions=await Promise.all(capacityAccounts.map(c=>reminder.scheduleReminder(c.userId,c.input,clock)));
   assert.equal(admissions.filter(Boolean).length,5);assert.equal(admissions.filter(a=>a===null).length,1);
   const first=admissions.findIndex(Boolean),denied=admissions.findIndex(a=>a===null);
   assert.equal(await reminder.cancelReminder(capacityAccounts[first].userId,admissions[first].id),true);
   assert.ok(await reminder.scheduleReminder(capacityAccounts[denied].userId,capacityAccounts[denied].input,clock));
   const capacityDue=reference.reminderDueAt(capacityEvent,1);
   assert.equal(await prisma.referenceReminder.count({where:{dueAt:capacityDue,status:"SCHEDULED"}}),5);
   // Cancel synthetic future capacity records so the original reminder lifecycle stays isolated.
   for(const c of capacityAccounts){const accountState=await reminder.reminderAccount(c.userId,clock);for(const a of accountState.reminders.filter(r=>r.status==="SCHEDULED"))assert.equal(await reminder.cancelReminder(c.userId,a.id),true);}
   console.log("REFERENCE_REMINDER_CAPACITY_PASS;SIX_CONCURRENT_ACCOUNTS;FIVE_ADMITTED;ONE_DENIED;CANCELED_SLOT_REUSED;DUPLICATE_ANNUAL_ORDER_DENIED;EXPIRED_OFFER_DENIED");
   const messages=[];const transport=async message=>{messages.push(message);return {sent:true,reason:"Synthetic provider acceptance only",missing:[]};};
   const due=new Date(saved.dueAt.getTime()+7*60000);
   await Promise.all([reminder.runReferenceReminderRecovery(due,transport),reminder.runReferenceReminderRecovery(due,transport)]);
   assert.equal(messages.length,1);assert.equal(messages[0].to,user.email);assert.ok(messages[0].text.includes(options[0].sourceUrl));assert.ok(messages[0].idempotencyKey.endsWith(a.id));
   assert.equal((await prisma.referenceReminder.findUniqueOrThrow({where:{id:a.id}})).status,"ACCEPTED");
   assert.equal(await reminder.scheduleReminder(user.id,inputFor(options[0]),clock),null);
   const canceled=await reminder.scheduleReminder(user.id,inputFor(options[1]),clock);assert.ok(canceled);assert.equal(await reminder.cancelReminder(user.id,canceled.id),true);
   await reminder.runReferenceReminderRecovery(reference.reminderDueAt(options[1],1),transport);assert.equal(messages.length,1);
   const changed=await reminder.scheduleReminder(user.id,inputFor(options[2]),clock);assert.ok(changed);
   await prisma.user.update({where:{id:user.id},data:{email:"changed-"+id+"@example.invalid"}});
   await reminder.runReferenceReminderRecovery(reference.reminderDueAt(options[2],1),transport);
   assert.equal(messages.length,1);assert.equal((await prisma.referenceReminder.findUniqueOrThrow({where:{id:changed.id}})).status,"SKIPPED");
   await prisma.user.update({where:{id:user.id},data:{email:user.email}});
   const uncertain=await reminder.scheduleReminder(user.id,inputFor(options[3]),clock);assert.ok(uncertain);
   const unclear=async message=>{messages.push(message);return {sent:false,reason:"Synthetic uncertainty",missing:[]};};
   await reminder.runReferenceReminderRecovery(reference.reminderDueAt(options[3],1),unclear);
   await reminder.runReferenceReminderRecovery(reference.reminderDueAt(options[3],1),unclear);
   assert.equal(messages.length,2);assert.equal((await prisma.referenceReminder.findUniqueOrThrow({where:{id:uncertain.id}})).status,"UNKNOWN");
   revokedReminder=await reminder.scheduleReminder(user.id,inputFor(options[4]),clock);assert.ok(revokedReminder);
   revokedDue=reference.reminderDueAt(options[4],1);
   console.log("REFERENCE_REMINDER_PRE_REFUND_PASS "+JSON.stringify({events:events.length,accepted:1,canceled:1,changedMailboxSkipped:1,uncertainNotRetried:1,concurrentWorkerSingleSend:true,wrongOwnerDenied:true,staleConsentDenied:true}));
  }
  const receipt=await prisma.auditLog.create({data:{id:"razorpay-refund:rfnd_QA"+id+docs,action:"payment.razorpay_refund_processed_receipt",targetType:"RazorpayPayment",targetId:payment.providerPaymentId,metadata:{amountPaise:100}}});
  if(revokedReminder&&revokedDue){
   await reminder.runReferenceReminderRecovery(revokedDue,async()=>{throw Error("REFUNDED_REMINDER_MUST_NOT_SEND");});
   assert.equal((await prisma.referenceReminder.findUniqueOrThrow({where:{id:revokedReminder.id}})).status,"SKIPPED");
   assert.equal((await reminder.reminderAccount(user.id,new Date("2026-11-25"))).orders.length,0);
   console.log("REFERENCE_REMINDER_RUNTIME_PASS;SIGNED_REFUND_BLOCKED;DISPOSABLE_DB_AND_ISOLATED_TRANSPORT");
  }
  receiptIds.push(receipt.id);
  assert.equal(await ledger.loadPackageItemForDownload(user.id,order.id,order.items[0].id),null,"Signed receipt denies before ledger reconcile");
  assert.equal((await ledger.claimPackageItem(user.id,order.id,order.items[0].id)).kind,"denied");
  if(def.key==="astrology-course"){assert.equal(await readPaidCourse(user.id,order.id,undefined),null);assert.equal(await assessPaidCourse(user.id,order.id,courseModules[0].id,[1,0]),null);}
  proof.push({product:def.key,documents:order.items.length,ownerOnly:true,replaySafe:true,privateInputErased:true,refundGuard:true});
 }
 // An owner can still reach an older order when many orders share one timestamp.
 const at=new Date("2026-01-01T00:00:00Z");
 await prisma.$transaction(Array.from({length:32},(_,i)=>prisma.digitalPackageOrder.create({data:{
  userId:other.id,id:"page-"+id+"-"+String(i).padStart(2,"0"),clientIntent:randomUUID(),
  productKey:businessDef.key,productVersion:"v1",pricePaise:10000,consentVersion:PACKAGE_TERMS_VERSION,inputDigest:"fixture",
  createdAt:at,expiresAt:at,status:"CANCELED",items:{create:{position:0,kind:"business-name"}}
 }})));
 const {GET:list}=require("@/app/api/digital-packages/route");
 const page=anchor=>list(new Request("http://localhost/api/digital-packages"+(anchor?"?before="+encodeURIComponent(anchor):"")));
 assert.equal((await page()).status,401);
 fixtureAccount=other;
 const first=(await (await page()).json()).data;
 assert.equal(first.orders.length,30);assert.equal(first.nextBefore,first.orders.at(-1).id);
 const older=(await (await page(first.nextBefore)).json()).data;
 assert.equal(older.orders.length,2);assert.equal(older.nextBefore,null);
 assert.equal(new Set([...first.orders,...older.orders].map(r=>r.id)).size,32);
 fixtureAccount=user;
 assert.equal((await page(first.nextBefore)).status,404);assert.equal((await page("bad/reference")).status,422);
 console.log("DIGITAL_PACKAGE_OWNER_PAGINATION_PASS "+JSON.stringify({orders:32,pages:2,tiedTimestamps:true,wrongOwnerRejected:true}));
 assert.equal(docs,14);
 assert.equal(bindingRejections,35);
 console.log("DIGITAL_PACKAGE_DOCUMENT_BINDING_PASS "+JSON.stringify({bindingRejections,actualDocuments:docs,privacyPreserved:true,legacyDownloadsUnchanged:true}));
 console.log("DIGITAL_PACKAGE_DATABASE_RUNTIME_PASS "+JSON.stringify({products:proof.length,documents:docs,courseModules:7,proof,scope:"disposable PostgreSQL and isolated internal renderer; synthetic paid ledger; no actual merchant transaction"}));
}finally{
 await prisma.auditLog.deleteMany({where:{id:{in:receiptIds}}});
 for(const userId of userIds)await prisma.user.delete({where:{id:userId}});
 await prisma.$disconnect();
}
