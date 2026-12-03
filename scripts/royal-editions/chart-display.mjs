import {readFileSync} from "node:fs";
import path from "node:path";
import ts from "typescript";

export const royalChartSource = "lib/reports/editorial-pdf.ts";
const calculationSource = "lib/reports/automatic-report-content.ts";
const signs = {
  Aries:"মেষ", Taurus:"বৃষ", Gemini:"মিথুন", Cancer:"কর্কট", Leo:"সিংহ", Virgo:"কন্যা",
  Libra:"তুলা", Scorpio:"বৃশ্চিক", Sagittarius:"ধনু", Capricorn:"মকর", Aquarius:"কুম্ভ", Pisces:"মীন"
};
const planets = {
  Sun:"সূ", Moon:"চ", Mars:"ম", Mercury:"বু", Jupiter:"বৃ", Venus:"শু", Saturn:"শ", Rahu:"রা", Ketu:"কে"
};
const keys = {H:"ভা", R:"ব", S:"স্থি"};
const fixed = {"\nH":"\nভা ", " R":" ব", " S":" স্থি", "LO SHU / ":"লো শু / "};
const legendSource = "H = house from natal Moon; R = retrograde; S = near station; ? = unavailable. Motion is estimated at the snapshot, not an exact station prediction.";
const anchorSource = new Map([
  ['s(a.sign).slice(0,3)',"sign"],
  ['Array.from(new Intl.Segmenter(request.editionLocale,{granularity:"grapheme"}).segment(term(value)),g=>g.segment).slice(0,2).join("")',"planet"],
  ['shown(birth.ayanamsa)',"ayanamsa"]
]);

// These are display aliases for finite engine enums. Unknown values always
// retain the caller's original display. No source is matched against prose.
export const bengaliChartRuntime = {
  sign(value,fallback){return Object.hasOwn(signs,value) ? signs[value] : fallback;},
  planet(value,fallback){return Object.hasOwn(planets,value) ? planets[value] : fallback;},
  ayanamsa(value){return value==="Lahiri" ? "লাহিড়ী" : value;},
  legend(value){
    const found=[];
    const translated=value.replace(/\b([HRS])(?=\s*=)/g,(_,key)=>{found.push(key);return keys[key];});
    if(found.join("")!=="HRS")throw Error("Bengali chart legend does not match the three transit markers");
    return translated;
  }
};

export function loadBengaliChartDisplay(locale, code, root=process.cwd()){
  if(locale!=="bn")return undefined;
  const calc=readFileSync(path.join(root,calculationSource),"utf8");
  const calcFile=ts.createSourceFile(calculationSource,calc,ts.ScriptTarget.Latest,true);
  let namedOrigin=0;
  function findTerm(node){
    if(ts.isPropertyAssignment(node) && ts.isIdentifier(node.name) && node.name.text==="ayanamsa" &&
      ts.isStringLiteral(node.initializer) && node.initializer.text==="Lahiri")namedOrigin++;
    ts.forEachChild(node,findTerm);
  }
  findTerm(calcFile);
  if(namedOrigin!==1)throw Error("Unbound Lahiri calculation convention");

  const file=ts.createSourceFile(royalChartSource,code,ts.ScriptTarget.Latest,true);
  const locations=new Map(), found=new Set();
  function collect(node){
    let kind;
    if(ts.isStringLiteral(node) && Object.hasOwn(fixed,node.text))kind=node.text;
    else if(ts.isCallExpression(node)){
      if(ts.isIdentifier(node.expression) && node.expression.text==="tr" &&
         ts.isStringLiteral(node.arguments[0]) && node.arguments[0].text===legendSource)kind="legend";
      else kind=anchorSource.get(node.getText(file));
    }
    if(kind){
      if(found.has(kind))throw Error("Duplicate Bengali chart display anchor: "+kind);
      found.add(kind);
      locations.set(node.getStart(file)+":"+node.end+":"+node.kind,kind);
    }
    ts.forEachChild(node,collect);
  }
  collect(file);
  if(found.size!==anchorSource.size+Object.keys(fixed).length+1)throw Error("Missing Bengali chart display anchor");
  const transform=ctx=>sf=>{
    const factory=ctx.factory;
    function visit(node){
      const original=ts.getOriginalNode(node);
      const kind=original.pos>=0 ? locations.get(original.getStart(sf)+":"+original.end+":"+original.kind) : undefined;
      if(!kind)return ts.visitEachChild(node,visit,ctx);
      if(Object.hasOwn(fixed,kind))return factory.createStringLiteral(fixed[kind]);
      const fallback=ts.visitEachChild(node,visit,ctx);
      const args=kind==="planet" ? [factory.createIdentifier("value"),fallback] :
        kind==="sign" ? [factory.createPropertyAccessExpression(factory.createIdentifier("a"),"sign"),fallback] : [fallback];
      return factory.createCallExpression(factory.createPropertyAccessExpression(factory.createIdentifier("__nxBnChart"),kind),undefined,args);
    }
    return ts.visitNode(sf,visit);
  };
  return {transform,runtime:bengaliChartRuntime,fontSamples:[...Object.values(signs),...Object.values(planets),...Object.values(fixed),"লাহিড়ী"]};
}
