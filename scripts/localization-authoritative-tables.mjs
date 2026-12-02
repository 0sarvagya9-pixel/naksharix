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
 function table(file,variable,templates=false){
  const source=read(file),tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
  if(tree.parseDiagnostics.length)throw Error("Cannot parse "+file);
  const found=[];
  function visit(n){
   if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)&&n.name.text===variable&&n.initializer)found.push(n.initializer);
   ts.forEachChild(n,visit);
  }
  visit(tree);if(found.length!==1)throw Error("Expected exactly one "+variable+" in "+file);
  return literal(found[0],templates);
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
 byLocale("report.surface","lib/reports/public-intake.ts","reportSurfaceCopy");
 byKey("report.delivery","lib/reports/delivery-copy.ts","dictionary",true);
 byLocale("email.auth","lib/auth/transactional-email-copy.ts","copy",true);
 byKey("email.shop","lib/notifications/fulfilment-email-copy.ts","shopMessages",true);
 byKey("email.status","lib/notifications/fulfilment-email-copy.ts","statusNames",true);
 byKey("email.fulfilment","lib/notifications/fulfilment-email-copy.ts","common",true);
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
