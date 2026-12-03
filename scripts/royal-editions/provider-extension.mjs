import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const hash = value => createHash("sha256").update(value).digest("hex");
const providerFiles = new Set([
  "lib/astrology/core-calculations.ts", "lib/manual-catalogue.ts", "lib/matching/kundli-matching.ts",
  "lib/numerology/index.ts", "lib/reports/automatic-report-content.ts", "lib/reports/editorial-pdf.ts",
  "lib/reports/premium-report-generation-service.ts",
]);
const positions = text => [...text.matchAll(/\{arg(\d+)\}/g)].map(m=>Number(m[1])).sort((a,b)=>a-b);
export function providerSource(node) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return {source:node.text, bindings:[]};
  if (!ts.isTemplateExpression(node)) return undefined;
  const bindings = node.templateSpans.map(span=>span.expression);
  const source = node.head.text + node.templateSpans.map((span,i)=>"{arg"+i+"}"+span.literal.text).join("");
  return {source, bindings};
}

// This extension is registered only inside the private renderer. Each slot
// belongs to one compiler node, including nested ternary branches. Inputs,
// calculation objects, arbitrary output strings and the public engine are untouched.
export function loadProviderExtension(locale, {root=process.cwd(), registry, term}={}) {
  if (locale!=="bn" && !registry) return undefined;
  const data = registry ?? JSON.parse(readFileSync(new URL("./provider-editions/bn.json",import.meta.url),"utf8"));
  if (data.version!==1 || data.locale!==locale || data.releaseAuthorized!==false || data.nativeReviewPassed!==0)
    throw Error("Invalid private provider edition");
  const modules = new Map(), known = new Map(), uses = new Set();
  for (const item of data.modules) {
    if (!providerFiles.has(item.file) || modules.has(item.file)) throw Error("Unknown or duplicate provider file");
    const code = readFileSync(path.join(root,item.file),"utf8");
    if (hash(code)!==item.sourceSha256) throw Error("Changed provider module: "+item.file);
    const sf = ts.createSourceFile(item.file,code,ts.ScriptTarget.Latest,true);
    const anchors = new Map(item.units.map(u=>[u.start,u]));
    if (anchors.size!==item.units.length) throw Error("Duplicate provider position: "+item.file);
    const points = new Map();
    const visit = node=>{
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) {
        const start = node.getStart(sf), unit = anchors.get(start);
        if (unit && unit.end===node.end) {
          const {source,bindings} = providerSource(node);
          const slots = bindings.map((_,i)=>i);
          if (unit.source!==source || unit.sourceSha256!==hash(source) || unit.rawNodeSha256!==hash(node.getText(sf)) ||
              !unit.text?.trim() || JSON.stringify(positions(unit.text))!==JSON.stringify(slots) ||
              /[{}]/.test(unit.text.replace(/\{arg\d+\}/g,"")) || (unit.termSlots??[]).some(i=>!slots.includes(i)) ||
              known.has(unit.id)) throw Error("Invalid provider source or interpolation: "+unit.id);
          known.set(unit.id,unit);
          points.set(start,unit);
        }
      }
      ts.forEachChild(node,visit);
    };
    visit(sf);
    if (points.size!==anchors.size) throw Error("Unbound provider positions: "+item.file);
    modules.set(item.file,points);
  }
  const apply = (id,values=[])=>{
    const unit=known.get(id);
    if (!unit) throw Error("Missing provider unit: "+id);
    uses.add(id);
    return unit.text.replace(/\{arg(\d+)\}/g,(_,number)=>{
      const index=Number(number);
      if(index>=values.length)throw Error("Missing provider argument: "+id);
      const value=values[index];
      return String(unit.termSlots?.includes(index) && typeof value==="string" && term ? term(value) : value);
    });
  };
  const prefix=data.previewPrefix;
  if (prefix.sourceSha256!==hash(prefix.source) || !prefix.text.trim()) throw Error("Invalid staged preview prefix");
  return {size:known.size+1,uses,modules,apply,fontSamples:[prefix.text,...[...known.values()].map(u=>u.text)],
    previewTitle:(original,title)=>{
      if(original!==prefix.source)throw Error("Changed staged preview prefix");
      uses.add(prefix.id);return prefix.text+title;
    }};
}

export function providerSourceTransform(points) {
  return ctx=>sf=>{
    const visit=node=>{
      if (node.pos>=0 && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node))) {
        const unit=points.get(node.getStart(sf));
        if (unit && node.end===unit.end) {
          const {bindings}=providerSource(node);
          return ts.factory.createCallExpression(ts.factory.createIdentifier("__nxProviderUnit"),undefined,[
            ts.factory.createStringLiteral(unit.id), ts.factory.createArrayLiteralExpression(bindings.map(b=>ts.visitNode(b,visit)))
          ]);
        }
      }
      return ts.visitEachChild(node,visit,ctx);
    };
    return ts.visitNode(sf,visit);
  };
}
