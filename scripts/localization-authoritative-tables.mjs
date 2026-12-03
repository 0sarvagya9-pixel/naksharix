import {createHash} from "node:crypto";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url),ts=require("typescript");
const locales=["en","hi","hinglish"];
const unwrap=node=>{while(ts.isAsExpression(node)||ts.isSatisfiesExpression(node)||ts.isParenthesizedExpression(node))node=node.expression;return node;};
function literal(raw,templates=false){
 let node=unwrap(raw);
 if(ts.isStringLiteral(node)||ts.isNoSubstitutionTemplateLiteral(node))return node.text;
 if(ts.isArrayLiteralExpression(node))return node.elements.map(el=>literal(el,templates));
 if(ts.isObjectLiteralExpression(node)){
  const result=Object.create(null);
  for(const field of node.properties){
   if(!ts.isPropertyAssignment(field)||!(ts.isIdentifier(field.name)||ts.isStringLiteral(field.name)))throw Error("Nonliteral localization key");
   const key=field.name.text;
   if(Object.hasOwn(result,key)||["__proto__","constructor","prototype"].includes(key))throw Error("Duplicate/unsafe localization key");
   result[key]=literal(field.initializer,templates);
  }
  return result;
 }
 if(templates&&ts.isArrowFunction(node)){
  let body=unwrap(node.body);
  const allowed=new Set(node.parameters.map(p=>ts.isIdentifier(p.name)?p.name.text:""));
  if(ts.isConditionalExpression(body)){
   if(!ts.isIdentifier(body.condition)||!allowed.has(body.condition.text)||!ts.isStringLiteral(body.whenFalse))throw Error("Unsupported template condition");
   body=unwrap(body.whenTrue);
  }
  if(ts.isTemplateExpression(body)){
   let value=body.head.text;
   for(const span of body.templateSpans){
    if(!ts.isIdentifier(span.expression)||!allowed.has(span.expression.text)||!["name","minutes"].includes(span.expression.text))throw Error("Unknown template parameter");
    value+="{"+span.expression.text+"}"+span.literal.text;
   }
   return value;
  }
  if(ts.isStringLiteral(body))return body.text;
 }
 throw Error("Unsupported literal: "+ts.SyntaxKind[node.kind]);
}
export function captureAuthoritativeTables(read,add,addSeed){
 const rows=[];
 function declaration(file,variable){
  const source=read(file),tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
  if(tree.parseDiagnostics.length)throw Error("Cannot parse "+file);
  const found=[];
  function visit(n){
   if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)&&n.name.text===variable&&n.initializer)found.push(n.initializer);
   ts.forEachChild(n,visit);
  }
  visit(tree);if(found.length!==1)throw Error("Expected exactly one "+variable+" in "+file);
  return unwrap(found[0]);
 }
 function table(file,variable,templates=false){
  return literal(declaration(file,variable),templates);
 }
 function emit(id,file,variable,key,values){
  if(typeof values.en!=="string"||!values.en.trim())throw Error("Missing English source "+id);
  if(Object.keys(values).some(k=>!locales.includes(k)))throw Error("Unknown locale "+id);
  add(id,values.en,file+"#"+variable+"."+key);
  for(const code of ["hi","hinglish"])if(typeof values[code]==="string")addSeed(code,id,values[code]);
  rows.push({id,source:values.en});
 }
 function byLocale(prefix,file,variable,templates=false){
  const data=table(file,variable,templates);
  for(const key of Object.keys(data.en)){
   const val=Object.fromEntries(locales.filter(code=>data[code]&&typeof data[code][key]==="string").map(code=>[code,data[code][key]]));
   emit(prefix+"."+key,file,variable,key,val);
  }
 }
 function byKey(prefix,file,variable,arrays=false){
  const data=table(file,variable);
  for(const [key,value] of Object.entries(data)){
   const val=arrays?Object.fromEntries(locales.map((code,i)=>[code,value[i]])):value;
   emit(prefix+"."+key,file,variable,key,val);
  }
 }
 // Collect complete report sentences, including parameters shared by all three editions.
 // Identifiers and property reads can be represented without evaluating report code.
 function reportTriple(prefix,file){
  const tree=ts.createSourceFile(file,read(file),ts.ScriptTarget.Latest,true);
  if(tree.parseDiagnostics.length)throw Error("Cannot parse "+file);
  const records=new Map();
  function textPart(node){
   if(ts.isStringLiteralLike(node))return {text:node.text,parameters:[]};
   if(!ts.isTemplateExpression(node))return;
   let text=node.head.text;
   const parameters=[];
   for(const span of node.templateSpans){
    const expression=span.expression.getText(tree);
    if(!/^[a-zA-Z_]\w*(?:\.[a-zA-Z_]\w*)*$/.test(expression))return;
    const name=expression.replace(/\.([a-z])/g,(_,char)=>char.toUpperCase());
    parameters.push([name,expression].join("="));
    text+="{"+name+"}"+span.literal.text;
   }
   return {text,parameters:parameters.sort()};
  }
  function visit(node){
   if(ts.isArrayLiteralExpression(node)&&node.elements.length===3){
    const parts=node.elements.map(textPart);
    if(parts.every(Boolean)&&/[A-Za-z]/.test(parts[0].text)&&/\p{Script=Devanagari}/u.test(parts[1].text)
      &&parts.every(p=>JSON.stringify(p.parameters)===JSON.stringify(parts[0].parameters))){
     const values=Object.fromEntries(locales.map((code,i)=>[code,parts[i].text]));
     const systems=new Map(parts[0].parameters.map(pair=>pair.split("=")));
     if(systems.size!==new Set(parts[0].parameters).size)throw Error("Colliding report expression");
     const possible=records.get(values.en)??new Map();
     possible.set(JSON.stringify(values),values);
     records.set(values.en,possible);
    }
   }
   ts.forEachChild(node,visit);
  }
  visit(tree);
  for(const [english,possible] of records){
   // A repeated label with different contextual wording requires separate source keys.
   if(possible.size!==1)continue;
   const key=createHash("sha256").update(english).digest("hex");
   emit(prefix+"."+key,file,"localizedText",key,[...possible.values()][0]);
  }
 }
 function packageDocuments(){
  const copyFile="lib/digital-packages/package-document-copy.ts";
  const workbookFile="lib/digital-packages/workbooks.ts";
  const regional=table("lib/digital-packages/business-edition-copy.ts","businessEditionCopy");
  byKey("package.document",copyFile,"messages",true);
  const known=table(copyFile,"messages");
  const chapters=[table(workbookFile,"marriageChapters"),table(copyFile,"marriageHindi"),table(copyFile,"marriageHinglish")];
  if(chapters.some(list=>list.length!==chapters[0].length))throw Error("Unaligned planning workbook editions");
  for(const i of chapters[0].keys()){
   if(chapters.some(list=>list[i].body.length!==chapters[0][i].body.length))throw Error("Unaligned planning workbook paragraphs");
   for(const key of ["title","exercise","answer",...chapters[0][i].body.map((_,j)=>"body."+j)]){
    const values=Object.fromEntries(locales.map((code,j)=>[code,key.startsWith("body.")?chapters[j][i].body[Number(key.slice(5))]:chapters[j][i][key]]));
    emit("package.workbook.marriage."+i+"."+key,workbookFile,"marriageChapters",i+"."+key,values);
   }
  }
  const profileFile="lib/numerology/index.ts";
  const profiles=declaration(profileFile,"numberProfiles");
  const meanings=new Map();
  for(const edition of profiles.properties){
   const code=edition.name.text;
   if(!locales.includes(code))continue;
   for(const field of edition.initializer.properties){
    const call=field.initializer;
    if(!ts.isCallExpression(call)||!ts.isIdentifier(call.expression)||call.expression.text!=="profile"||!ts.isStringLiteral(call.arguments[0]))throw Error("Unsupported numerology profile");
    const n=Number(field.name.text);
    const entry=meanings.get(n)??{};
    entry[code]=call.arguments[0].text;
    meanings.set(n,entry);
   }
  }
  for(let n=1;n<=9;n++){
   const values=meanings.get(n);
   if(locales.some(code=>!values?.[code]))throw Error("Missing document meaning "+n);
   emit("package.document.meaning."+n,profileFile,"numberProfiles",n+".meaning",values);
  }
  for(const [code,pack] of Object.entries(regional)){
   for(const [key,value] of Object.entries(pack)){
    if(key==="meanings"){
     if(!Array.isArray(value)||value.length!==9)throw Error("Incomplete business meanings "+code);
     value.forEach((text,i)=>addSeed(code,"package.document.meaning."+(i+1),text));
    }else{
     if(!Object.hasOwn(known,key)||typeof value!=="string")throw Error("Unknown package document label "+key);
     addSeed(code,"package.document."+key,value);
    }
   }
  }
 }
 packageDocuments();
 reportTriple("report.calculation","lib/reports/automatic-report-content.ts");
 reportTriple("report.dateName","lib/reports/date-name-report.ts");
 byKey("account.workspace","lib/account/workspace-copy.ts","words",true);
 byKey("account.role","lib/account/workspace-copy.ts","roles",true);
 byKey("account.reportState","lib/account/workspace-copy.ts","reportStatuses",true);
 byKey("admin.catalogue","lib/admin/catalogue-copy.ts","text",true);
 byKey("admin.editorial","lib/admin/editorial-copy.ts","messages",true);
 byKey("admin.fulfilment","lib/admin/fulfilment-copy.ts","messages",true);
 byKey("admin.reportOperations","lib/admin/report-operations-copy.ts","words",true);
 byKey("admin.operations","lib/admin/operations-control-copy.ts","text",true);
 byKey("consultation.booking","lib/consultations/customer-copy.ts","messages",true);
 byKey("package.customer","lib/digital-packages/customer-copy.ts","messages",true);
 byKey("package.title","lib/digital-packages/customer-copy.ts","titles",true);
 byKey("package.description","lib/digital-packages/customer-copy.ts","descriptions",true);
 byKey("package.status","lib/digital-packages/customer-copy.ts","status",true);
 byKey("package.item","lib/digital-packages/customer-copy.ts","items",true);
 byKey("expert.operations","lib/expert-services/operations-copy.ts","words",true);
 byKey("learning.customer","lib/learning/course-customer-copy.ts","copy",true);
 byKey("payment.customer","lib/payments/customer-copy.ts","dictionary",true);
 byKey("payment.state","lib/payments/customer-copy.ts","statuses",true);
 byKey("payment.purpose","lib/payments/customer-copy.ts","purposes",true);
 byKey("notice.customer","lib/ui/notification-copy.ts","dictionary",true);
 byKey("support.workspace","lib/support/ui-copy.ts","messages",true);
 byLocale("birth.boundary","components/kundli/lunar-boundary-notice.tsx","messages");
 byLocale("auth.form","lib/auth/auth-form-copy.ts","authFormCopy");
 byLocale("auth.page","lib/auth/auth-page-copy.ts","authPageCopy");
 byLocale("auth.recovery","lib/auth/password-recovery-copy.ts","passwordRecoveryCopy");
 byLocale("auth.professional","lib/auth/professional-application-copy.ts","professionalApplicationCopy");
 byLocale("auth.verify","lib/auth/verification-copy.ts","verificationCopy");
 byKey("mobile.shell","mobile-app/src/ui/mobile-copy.ts","mobileWords",true);
 byKey("admin.finance","lib/admin/finance-copy.ts","words",true);
 byKey("admin.overview","lib/admin/overview-copy.ts","words",true);
 byKey("system.error","app/error.tsx","messages",true);
 byLocale("pdf.kundliServer","lib/pdf/kundli-renderer.ts","labels");
 byKey("pdf.kundliClient","components/pdf/kundli-report-pdf.tsx","labels");
 byKey("pdf.downloadError","lib/kundli/download-copy.ts","pdfErrors",true);
 byKey("pdf.savedActions","lib/kundli/download-copy.ts","savedActions",true);
 byKey("ai.chatStatus","lib/ai/chat-customer-copy.ts","messages",true);
 byKey("ai.membership","lib/ai/customer-copy.ts","messages",true);
 byLocale("ai.widget","components/ask-ai-astro-widget.tsx","copy");
 byLocale("report.request","lib/reports/report-request-copy.ts","reportRequestCopy");
 byLocale("report.correction","lib/reports/report-correction-copy.ts","correctionCopy");
 for(const variable of ["basic","partner"]){
  const file="lib/reports/public-intake.ts",data=table(file,variable);
  if(!Array.isArray(data.en)||locales.some(code=>!Array.isArray(data[code])||data[code].length!==data.en.length))throw Error("Unaligned report intake list: "+variable);
  for(const index of data.en.keys()){
   const values=Object.fromEntries(locales.map(code=>[code,data[code][index]]));
   if(Object.values(values).some(value=>typeof value!=="string"||!value.trim()))throw Error("Invalid report intake item: "+variable+"."+index);
   emit("report.intake."+variable+"."+index,file,variable,String(index),values);
  }
 }
 byLocale("report.surface","lib/reports/public-intake.ts","reportSurfaceCopy");
 byKey("report.delivery","lib/reports/delivery-copy.ts","dictionary",true);
 byLocale("email.auth","lib/auth/transactional-email-copy.ts","copy",true);
 byKey("email.shop","lib/notifications/fulfilment-email-copy.ts","shopMessages",true);
 byKey("email.status","lib/notifications/fulfilment-email-copy.ts","statusNames",true);
 byKey("email.fulfilment","lib/notifications/fulfilment-email-copy.ts","common",true);
 const nativeFile="mobile-app/src/ui/account-explore-copy.ts";
 for(const [english,values] of Object.entries(table(nativeFile,"accountExplore"))){
  if(values[0]!==english)throw Error("Mobile English lookup key does not match its source");
  const key=createHash("sha256").update(english).digest("hex");
  emit("mobile.accountExplore."+key,nativeFile,"accountExplore",english,Object.fromEntries(locales.map((code,i)=>[code,values[i]])));
 }
 byKey("email.supportReply","lib/support/email-copy.ts","messages",true);
 byKey("email.reportDelivery","lib/reports/report-email-copy.ts","messages",true);
 byKey("notification.push","public/sw.js","accountUpdateMessages",true);
 byKey("email.consultation","lib/consultations/booking-email.ts","messages",true);
 byKey("email.pujaTransaction","lib/puja/transaction-email-copy.ts","messages",true);
 byKey("report.pujaStatus","lib/puja/customer-notices.ts","PUJA_STATUS_NOTICES");
 const draft=JSON.parse(read("lib/localization/ai-widget-drafts.json"));
 if(draft.releaseAuthorized!==false||draft.status!=="DRAFT_NATIVE_REVIEW_REQUIRED")throw Error("Unexpected widget draft status");
 const actual=new Map(rows.map(r=>[r.id,r.source]));
 for(const [key,source] of Object.entries(draft.source.labels)){
  if(actual.get("ai.widget."+key)!==source)throw Error("Stale widget source "+key);
  for(const [code,pack] of Object.entries(draft.packs))addSeed(code,"ai.widget."+key,pack.labels[key]);
 }
 // Free-status drafts are embedded in the same module as the legacy messages.
 const freeSource=table("lib/ai/chat-customer-copy.ts","previewFreeNoticeSource");
 const free=table("lib/ai/chat-customer-copy.ts","previewFreeNotices");
 for(const [key,source] of Object.entries(freeSource)){
  if(actual.get("ai.chatStatus."+key)!==source)throw Error("Stale free notice source "+key);
  for(const [code,pack] of Object.entries(free))addSeed(code,"ai.chatStatus."+key,pack[key]);
 }
 return rows;
}
