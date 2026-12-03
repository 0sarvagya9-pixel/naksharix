import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const sources = [
  "automatic-report-content", "date-name-report", "editorial-depth", "editorial-display",
  "editorial-insights", "editorial-pdf", "editorial-practice", "numerology-calendar-depth", "transit-clock-note"
].map(name => "lib/reports/" + name + ".ts");
const hash = value => createHash("sha256").update(value).digest("hex");
const hasHindi = node => /[\u0900-\u097f]/u.test(node.getText());
const literal = node => node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node));
const isPlus = node => ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken;

// Only split addition when the left operand is already text. Otherwise (a+b)
// remains a single expression with its original numeric or string semantics.
function parts(expression) {
  if (literal(expression)) return [expression.text];
  if (ts.isTemplateExpression(expression)) {
    return [expression.head.text, ...expression.templateSpans.flatMap(span => [span.expression, span.literal.text])];
  }
  if (isPlus(expression)) {
    const left = parts(expression.left);
    if (left.some(part => typeof part === "string"))
      return [...left, ...parts(expression.right)];
  }
  return [expression];
}
function context(node) {
  const names=[];
  for(let parent=node.parent; parent && !ts.isSourceFile(parent); parent=parent.parent) {
    if(ts.isCaseClause(parent) && literal(parent.expression)) names.unshift(parent.expression.text);
    if((ts.isFunctionDeclaration(parent)||ts.isVariableDeclaration(parent)||ts.isPropertyAssignment(parent))&&parent.name)
      names.unshift(parent.name.getText().replace(/^["']|["']$/g,""));
  }
  return names.join(".");
}

// The collection stores source expressions and numbered slots, never rendered
// values. Paths and structural context keep IDs stable on ordinary text edits.
export function collectRoyalSources(root=process.cwd()) {
  const units=[], modules=new Map(), terms=new Map(), counts=new Map();
  const register=(file,source,kind,expression,anchor,localized)=>{
    const blocks=parts(expression), bindings=blocks.filter(part=>typeof part!=="string");
    if(!blocks.some(part=>typeof part==="string"&&part.trim()))return;
    let index=0;
    const text=blocks.map(part=>typeof part==="string"?part:"{arg"+index+++"}").join("");
    const scope=file+":"+kind+":"+anchor;
    const ordinal=(counts.get(scope)??0)+1;counts.set(scope,ordinal);
    const id="royal."+path.basename(file,".ts")+"."+kind+"."+hash(scope+":"+ordinal).slice(0,18);
    const slots=bindings.map((binding,i)=>({key:"arg"+i,expression:binding.getText(source)}));
    const sourceHash=hash(JSON.stringify([text,slots]));
    const authored={};
    for(const [i,language] of ["hi","hinglish"].entries()){
      const alternative=localized[i];if(!alternative)continue;
      const reused=new Set();
      const translated=parts(alternative).map(part=>{
        if(typeof part==="string")return part;
        const matching=slots.find(slot=>!reused.has(slot.key)&&slot.expression===part.getText(source));
        if(!matching)return undefined;
        reused.add(matching.key);return "{"+matching.key+"}";
      });
      if(!translated.includes(undefined)&&reused.size===slots.length)
        authored[language]=translated.join("");
    }
    units.push({id,sourceHash,kind,file,context:anchor,text,slots,authored});
    return {id,bindings};
  };
  for(const file of sources) {
    const code=readFileSync(path.join(root,file),"utf8");
    const sf=ts.createSourceFile(file,code,ts.ScriptTarget.ESNext,true);
    if(sf.parseDiagnostics.length)throw Error("Cannot parse "+file);
    const points=new Map();
    const visit=node=>{
      if(ts.isVariableDeclaration(node)&&node.name.getText()==="TERMS"&&node.initializer&&ts.isObjectLiteralExpression(node.initializer)){
        for(const property of node.initializer.properties){
          if(!ts.isPropertyAssignment(property))continue;
          const key=property.name;
          if(!literal(key)&&!ts.isIdentifier(key))throw Error("Unrecognized Royal term");
          const meaning=key.text, scope="TERMS."+meaning;
          const value={id:"royal.term."+hash(meaning).slice(0,20),sourceHash:hash(JSON.stringify([meaning,[]])),kind:"term",file,context:scope,text:meaning,slots:[],authored:{}};
          if(ts.isArrayLiteralExpression(property.initializer)){
            for(const [i,language] of ["hi","hinglish"].entries()){
              const item=property.initializer.elements[i];if(literal(item))value.authored[language]=item.text;
            }
          }
          terms.set(meaning,value.id);units.push(value);
        }
        return;
      }
      let expression,kind,localized;
      if(ts.isCallExpression(node)&&ts.isIdentifier(node.expression)&&node.expression.text==="tr"&&node.arguments.length>=2&&hasHindi(node.arguments[1])){
        expression=node.arguments[0];kind="label";localized=[node.arguments[1],node.arguments[2]];
      }else if(ts.isArrayLiteralExpression(node)&&node.elements.length===3&&hasHindi(node.elements[1])&& !ts.isArrayLiteralExpression(node.elements[0])){
        expression=node.elements[0];kind="copy";localized=[node.elements[1],node.elements[2]];
      }
      if(expression){
        const unit=register(file,sf,kind,expression,context(node),localized);
        if(unit)points.set(expression.getStart(sf)+":"+expression.end+":"+expression.kind,unit);
      }
      ts.forEachChild(node,visit);
    };
    visit(sf);
    modules.set(file,{code,points});
  }
  if(new Set(units.map(unit=>unit.id)).size!==units.length)throw Error("Duplicate Royal source ID");
  const fingerprint=hash(JSON.stringify(units.map(u=>[u.id,u.sourceHash]).sort(([a],[b])=>a.localeCompare(b))));
  return {manifest:{version:1,fingerprint,units},modules,terms};
}

export function royalSourceTransform(points) {
  return ctx=>sf=>{
    const visit=node=>{
      const point=points.get(node.getStart(sf)+":"+node.end+":"+node.kind);
      if(point){
        return ts.factory.createCallExpression(ts.factory.createIdentifier("__nxRoyalUnit"),undefined,[
          ts.factory.createStringLiteral(point.id),
          ts.factory.createArrayLiteralExpression(point.bindings.map(binding=>ts.visitEachChild(binding,visit,ctx)))
        ]);
      }
      return ts.visitEachChild(node,visit,ctx);
    };
    return ts.visitNode(sf,visit);
  };
}
