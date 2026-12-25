// S2-17: source-only closure of the three reviewed mixed JSX contexts.
// Keep the old fragment records and their translation memories. The new
// templates are additive and never evaluate a runtime price, date or chart.
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url),ts=require("typescript");
const hash=s=>createHash("sha256").update(s).digest("hex");
const normalized=s=>s.replace(/\s+/gu," ").trim();
const specifications=[
 {file:"components/footer.tsx",tag:"p",id:"context.footer.copyright",
  children:[["text","©"],["expression","new Date().getFullYear()"],["text","Naksharix."],["expression",'tx("All rights reserved.")']],
  source:"© {year} Naksharix. All rights reserved.",
  slots:{year:"new Date().getFullYear()"},protectedLiterals:["©","Naksharix"],fragments:["Naksharix.","All rights reserved."]},
 {file:"app/learn/page.tsx",tag:"p",id:"context.learn.coursePrice",
  children:[["expression",'new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(course.pricePaise/100)'],["text","· One-time purchase"]],
  source:"{price} · One-time purchase",
  slots:{price:'new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(course.pricePaise/100)'},protectedLiterals:["·"],fragments:["· One-time purchase"]},
 {file:"app/panchang/page.tsx",tag:"dd",id:"context.panchang.lunarTransition",
  children:[["expression","change.from"],["text","until"],["element","time",[{name:"dateTime",expression:"change.endsAtUtc"}],[["expression","change.endsLocal"]]],["text",", then"],["expression","change.to"]],
  source:"{from} until {endsLocal}, then {to}",
  slots:{from:"change.from",endsLocal:"change.endsLocal",to:"change.to"},inlineBindings:[{tag:"time",slot:"endsLocal",attribute:"dateTime",expression:"change.endsAtUtc"}],protectedLiterals:[],fragments:["until",", then"]}
];
// Compare AST terminal tokens, including literal content, not whitespace,
// comments, source offsets, or dynamically evaluated data.
function expressionTokens(text){
 const sf=ts.createSourceFile("expression.ts",text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
 if(sf.parseDiagnostics.length)throw Error("Malformed expression: "+text);
 const out=[];function visit(n){const children=n.getChildren(sf);if(children.length)children.forEach(visit);else if(n.kind!==ts.SyntaxKind.EndOfFileToken&&n.getText(sf))out.push([n.kind,n.getText(sf)]);}
 visit(sf);return out;
}
function childShape(n,tree){
 if(ts.isJsxText(n))return ["text",normalized(n.text)];
 if(ts.isJsxExpression(n)&&n.expression)return ["expression",expressionTokens(n.expression.getText(tree))];
 if(ts.isJsxElement(n)){
  const o=n.openingElement,attrs=o.attributes.properties;
  if(!attrs.every(a=>ts.isJsxAttribute(a)&&a.initializer&&ts.isJsxExpression(a.initializer)&&a.initializer.expression))return ["unsupported"];
  return ["element",o.tagName.getText(tree),attrs.map(a=>({name:a.name.getText(tree),expression:expressionTokens(a.initializer.expression.getText(tree))})),n.children.map(c=>childShape(c,tree)).filter(c=>!(c[0]==="text"&&!c[1]))];
 }
 return ["unsupported"];
}
function expectedShape(row){
 if(row[0]==="expression")return ["expression",expressionTokens(row[1])];
 if(row[0]==="element")return ["element",row[1],row[2].map(a=>({name:a.name,expression:expressionTokens(a.expression)})),row[3].map(expectedShape)];
 return row;
}
export function collectReviewedMixedContexts(read){
 return specifications.map(spec=>{
  const src=read(spec.file),tree=ts.createSourceFile(spec.file,src,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  if(tree.parseDiagnostics.length)throw Error("Unparseable reviewed context: "+spec.file);
  const expected=JSON.stringify(spec.children.map(expectedShape)),matches=[];
  function visit(n){if(ts.isJsxElement(n)&&n.openingElement.tagName.getText(tree)===spec.tag){
    const shape=n.children.map(c=>childShape(c,tree)).filter(c=>!(c[0]==="text"&&!c[1]));
    if(JSON.stringify(shape)===expected)matches.push(n);
   }ts.forEachChild(n,visit);}
  visit(tree);
  if(matches.length!==1)throw Error("Reviewed mixed context changed or ambiguous: "+spec.id+" matches="+matches.length);
  const n=matches[0],point=tree.getLineAndCharacterOfPosition(n.getStart(tree));
  return {id:spec.id,source:spec.source,sourceSha256:hash(spec.source),sourceRef:spec.file+"#"+spec.id,
   occurrence:spec.file+":"+(point.line+1),syntaxSha256:hash(expected),fileSha256:hash(src),slots:spec.slots,
   inlineBindings:spec.inlineBindings??[],protectedLiterals:spec.protectedLiterals,fragments:spec.fragments,
   sourceOnly:true,nativeApproved:false,releaseAuthorized:false};
 });
}
export function closeReviewedMixedContexts(read,add,units,evidence){
 const records=collectReviewedMixedContexts(read);
 for(const record of records){
  const matches=evidence.unresolvedJsx.filter(r=>r.sourceRef===record.occurrence);
  if(matches.length!==1)throw Error("Missing original mixed-context hold: "+record.id);
  const fragmentIds=[...units.values()].filter(u=>u.sourceRef.startsWith(record.occurrence.split(":")[0]+":")&&record.fragments.includes(u.source)).map(u=>u.id);
  for(const fragment of record.fragments)if(!fragmentIds.some(id=>units.get(id).source===fragment))throw Error("Lost previous fragment: "+record.id+" "+fragment);
  add(record.id,record.source,record.sourceRef);
  record.retainedFragmentIds=fragmentIds;
  record.originalHold=matches[0];
  evidence.unresolvedJsx=evidence.unresolvedJsx.filter(r=>r!==matches[0]);
 }
 return {schemaVersion:1,records,sourceOnly:true,nativeApproved:false,releaseAuthorized:false};
}
