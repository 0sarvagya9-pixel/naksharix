import "server-only";
import {readFile} from "node:fs/promises";
import path from "node:path";
import bidiFactory from "bidi-js";
import fontkit, {type Font} from "@pdf-lib/fontkit";
import regeneratorRuntime from "@babel/runtime/regenerator";
import {
  beginText, endText, PDFDocument, type PDFFont,
  type PDFPage, popGraphicsState, pushGraphicsState, type RGB, setFillingRgbColor,
  setFontAndSize, setTextMatrix, showText
} from "pdf-lib";
import {createShapedWordFont} from "./shaped-word-font";
import {createSinhalaShaping} from "./sinhala-shaping";
import {decodePinnedCjkFace} from "./cjk-sfnt";
import {ReportQualityError} from "@/lib/reports/report-quality";

type Kind = "body" | "bold" | "title";
type Face = {pdf: PDFFont; shape: Font; coverage: Set<number>};
type Family = Record<Kind, Face>;
const bidi = bidiFactory();
const clusters = new Intl.Segmenter(undefined, {granularity: "grapheme"});
const legacyRange = /^[\u0009\u000a\u0020-\u007e\u00a1-\u00ff\u0900-\u097f\u200c\u200d\u20b9]*$/u;
const indic = /[\u0900-\u097f\u20b9]/u;
const rtl = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Thaana}]/u;
const scriptFaces: Record<string, string> = {
  Arabic:"NotoSansArabic", Hebrew:"NotoSansHebrew", Bengali:"NotoSansBengali",
  Gujarati:"NotoSansGujarati", Gurmukhi:"NotoSansGurmukhi", Kannada:"NotoSansKannada",
  Malayalam:"NotoSansMalayalam", Oriya:"NotoSansOriya", Tamil:"NotoSansTamil", Telugu:"NotoSansTelugu",
  Thai:"NotoSansThai", Lao:"NotoSansLao", Khmer:"NotoSansKhmer", Myanmar:"NotoSansMyanmar",
  Sinhala:"NotoSansSinhala", Armenian:"NotoSansArmenian", Georgian:"NotoSansGeorgian",
  Ethiopic:"NotoSansEthiopic", Thaana:"NotoSansThaana", Ol_Chiki:"NotoSansOlChiki",
  Meetei_Mayek:"NotoSansMeeteiMayek", Tibetan:"NotoSerifTibetan",
  Han:"NaksharixCJKText", Hiragana:"NaksharixCJKText", Katakana:"NaksharixCJKText", Hangul:"NaksharixCJKText"
};
const scripts = Object.entries(scriptFaces).map(([script, name]) => ({pattern:new RegExp("\\p{Script_Extensions=" + script + "}", "u"), name}));
// Common-script fullwidth punctuation and symbols are not identified as Han
// by Script_Extensions. Keep their actual Unicode (never NFKC/transliterate),
// and use the already registered CJK subset when it supplies the glyph.
const cjkCommon = /^[\uff01-\uff60\uff61-\uff9f\uffa0-\uffdc\uffe0-\uffe6\u2191]+$/u;
const scriptFor = (text: string) => scripts.find(script => script.pattern.test(text))?.name
  ?? (cjkCommon.test(text) ? "NaksharixCJKText" : "NotoSans");

function cleanText(value: string) {
  return value.normalize("NFC").replace(/\r/g, "").replace(/[–—−]/gu,"-")
    .replace(/[‘’′]/gu,"'").replace(/[“”]/gu,'"').replace(/\u00a0/gu," ");
}

// The pinned fontkit caches glyphs by ID, including the Unicode sequence of
// the first request. A contextual substitution may alias a later input glyph.
// Supply each shaping operation with its own logical sequence, keeping the
// cached outline/metrics and the immutable glyph ID for PDF subsetting.
// OpenType GPOS mark attachment records permit a null base/ligature/mark2
// anchor offset. fontkit 1.1.1 dereferences that optional anchor and aborts
// shaping. Skip only that inapplicable lookup, allowing later subtables to
// attach the mark. Never invent a coordinate or suppress unrelated errors.
// https://learn.microsoft.com/en-us/typography/opentype/spec/gpos
function preserveNullableMarkAnchors(face: Font) {
  type Processor = {
    applyAnchor: (...args: unknown[]) => unknown;
    applyLookup: (...args: unknown[]) => boolean;
  };
  const processor = (face as Font & {
    _layoutEngine?: { engine?: { GPOSProcessor?: Processor | null } };
  })._layoutEngine?.engine?.GPOSProcessor;
  if (!processor) return;
  const absent = Symbol("OPEN_TYPE_OPTIONAL_BASE_ANCHOR_ABSENT");
  const applyAnchor = processor.applyAnchor;
  const applyLookup = processor.applyLookup;
  processor.applyAnchor = function (...args) {
    // Null base anchors are permitted; missing/malformed mark anchors are not.
    if (args[1] === null && args[0] && typeof args[0] === "object" &&
        "markAnchor" in args[0] && args[0].markAnchor) throw absent;
    return applyAnchor.apply(this, args);
  };
  processor.applyLookup = function (...args) {
    try { return applyLookup.apply(this, args); }
    catch (error) { if (error === absent) return false; throw error; }
  };
}

// fontkit 1.1.1 reprocesses glyphs emitted by GSUB type 2 in the same
// lookup. In the pinned Meetei fonts, blws can then expand without bound.
// Advance over emitted glyphs, as required by OpenType GSUB lookup traversal.
// https://learn.microsoft.com/en-us/typography/opentype/spec/gsub
// Scope this compatibility fix to the two qualified font faces.
function advanceMeeteiMultipleSubstitution(face: Font) {
  const name = face.postscriptName;
  if (typeof name !== "string" || !/^NotoSansMeeteiMayek-(Regular|Bold)$/.test(name)) return;
  type Processor = {
    glyphs: unknown[];
    glyphIterator: { index: number };
    applyLookup: (type: number, table: unknown) => boolean;
  };
  const processor = (face as Font & {
    _layoutEngine?: { engine?: { GSUBProcessor?: Processor | null } };
  })._layoutEngine?.engine?.GSUBProcessor;
  if (!processor) throw new ReportQualityError("REPORT_CUSTOMER_SCRIPT_REVIEW_REQUIRED");
  const applyLookup = processor.applyLookup;
  processor.applyLookup = function (type, table) {
    const before = this.glyphs.length;
    const applied = applyLookup.call(this, type, table);
    if (type === 2 && applied && this.glyphs.length > before) {
      this.glyphIterator.index += this.glyphs.length - before;
    }
    return applied;
  };
}

const reportFontkit = {
  create(bytes: Uint8Array) {
    const source=fontkit.create(bytes);
    const decoded=decodePinnedCjkFace(source.postscriptName??"",bytes);
    const face=decoded?fontkit.create(decoded):source, original=face.getGlyph.bind(face);
    face.getGlyph=(id,points=[])=>{
      const glyph=original(id,points);
      if(glyph.codePoints.length===points.length&&points.every((p,i)=>p===glyph.codePoints[i]))return glyph;
      return Object.create(glyph,{codePoints:{value:points}});
    };
    preserveNullableMarkAnchors(face);
    advanceMeeteiMultipleSubstitution(face);
    return face;
  }
};

// Keep file tracing scoped to the registered regional fonts during production builds.
const regionalFont = (filename: string) => path.join(process.cwd(), "assets", "report-fonts", filename);

// Keep only registered assets eligible for loading. Each PDF embeds subsets of
// the faces actually used by its text. Font objects/identity stay document-local.
export async function createMultiscriptText(pdf: PDFDocument, textSamples: string[], locale?: string) {
  const runtimeGlobal = globalThis as typeof globalThis & { regeneratorRuntime?: unknown };
  runtimeGlobal.regeneratorRuntime ??= regeneratorRuntime;
  const sinhala=textSamples.some(text=>/[\u0d80-\u0dff]/u.test(text))?await createSinhalaShaping():undefined;
  const documentFontkit={create(bytes:Uint8Array){const face=reportFontkit.create(bytes);return sinhala?sinhala(face,bytes):face;}};
  pdf.registerFontkit(documentFontkit);
  const load = async (filename: string): Promise<Face> => {
    const bytes=await readFile(filename);
    const shape=documentFontkit.create(bytes);
    return {pdf:await pdf.embedFont(bytes,{subset:true}),shape,coverage:new Set(shape.characterSet)};
  };
  const [body,bold,title,devBody,devBold,devTitle] = await Promise.all([
    load(path.join(process.cwd(), "node_modules/@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff")),
    load(path.join(process.cwd(), "node_modules/@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff")),
    load(path.join(process.cwd(), "node_modules/@fontsource/noto-serif/files/noto-serif-latin-700-normal.woff")),
    load(path.join(process.cwd(), "public/fonts/NotoSansDevanagari-Regular.ttf")),
    load(path.join(process.cwd(), "public/fonts/NotoSansDevanagari-Bold.ttf")),
    load(path.join(process.cwd(), "node_modules/@fontsource/noto-serif-devanagari/files/noto-serif-devanagari-devanagari-700-normal.woff"))
  ]);
  const latin: Family={body,bold,title}, deva: Family={body:devBody,bold:devBold,title:devTitle};
  const families=new Map<string,Family>();
  const needed = new Set<string>();
  for(const text of textSamples) {
    const normalized=cleanText(text);
    if(legacyRange.test(normalized))continue;
    for(const ch of new Set(normalized)){if(!legacyRange.test(ch))needed.add(scriptFor(ch));}
  }
  const regionalLocale=locale?new Intl.Locale(locale).maximize():undefined;
  const cjkRegion=regionalLocale?.language==="ko"?"KR":regionalLocale?.script==="Hans"?"SC":regionalLocale?.script==="Hant"?"TC":undefined;
  const cjkVariant=cjkRegion?"NaksharixCJKText"+cjkRegion:undefined;
  if(cjkVariant&&needed.has("NaksharixCJKText"))needed.add(cjkVariant);
  await Promise.all([...needed].map(async name=>{
    const regular=await load(regionalFont(name+"-Regular.woff"));
    const heavy=name.startsWith("NaksharixCJKText")?regular:await load(regionalFont(name+"-Bold.woff"));
    families.set(name,{body:regular,bold:heavy,title:heavy});
  }));

  const tolerateJoining = (char:string) => char === "\u200c" || char === "\u200d" || /[\ufe00-\ufe0f]/u.test(char);
  function choose(text:string,kind:Kind):Face {
    const primary=(indic.test(text)?deva:latin)[kind];
    const covers=(face:Face)=>Array.from(text).every(ch=>tolerateJoining(ch)||face.coverage.has(ch.codePointAt(0)!));
    if(covers(primary))return primary;
    const familyName=scriptFor(text);
    const variant=familyName==="NaksharixCJKText"&&cjkVariant?families.get(cjkVariant):undefined;
    if(variant&&covers(variant[kind]))return variant[kind];
    const family=families.get(familyName);
    if(family&&covers(family[kind]))return family[kind];
    throw new ReportQualityError("REPORT_CUSTOMER_SCRIPT_REVIEW_REQUIRED");
  }
  type Run={face:Face; text:string; level:number; offset:number};
  function runsFor(text:string,kind:Kind) {
    const embedding=rtl.test(text)?bidi.getEmbeddingLevels(text):undefined;
    const runs:Run[]=[];
    for(const {segment,index} of clusters.segment(text)) {
      // Directional formatting participates in UAX #9, but has no painted glyph.
      if(/^[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]+$/u.test(segment))continue;
      // An unattached Apun Iyek is not valid report prose. Do not invent a
      // dotted-circle base or silently remove it to pass the render gate.
      if (segment.includes("\uabed") && !Array.from(segment).some(ch =>
        /\p{Script=Meetei_Mayek}/u.test(ch) && /\p{Letter}/u.test(ch))) {
        throw new ReportQualityError("REPORT_CUSTOMER_SCRIPT_REVIEW_REQUIRED");
      }
      const face=choose(segment,kind),level=embedding?.levels[index]??0, last=runs.at(-1);
      // Mirrored punctuation frequently uses the Latin face in an RTL run.
      const rendered=level%2&&segment.length===1?bidi.getMirroredCharacter(segment)??segment:segment;
      if(last&&last.face===face&&last.level===level)last.text+=rendered;
      else runs.push({face,level,offset:index,text:rendered});
    }
    if(!embedding)return runs;
    const order=bidi.getReorderedIndices(text,embedding), visual=new Map(order.map((logical,index)=>[logical,index]));
    return runs.sort((a,b)=>visual.get(a.offset)!-visual.get(b.offset)!);
  }
  const usesExtended=(s:string)=>!legacyRange.test(s);
  const unitWidths=new Map<string,number>();
  function measure(text:string,size:number,kind:Kind="body") {
    const s=cleanText(text), key=kind+"|"+s;
    let width=unitWidths.get(key);
    if(width===undefined){
      const extended=usesExtended(s);
      width=runsFor(s,kind).reduce((total,run)=>{
        if(!extended&&!indic.test(run.text))return total+run.face.pdf.widthOfTextAtSize(run.text,1);
        return total+(run.text.match(/\s+|\S+/gu)??[]).reduce((sum,word)=>sum+run.face.shape.layout(word).advanceWidth,0)/run.face.shape.unitsPerEm;
      },0);
      unitWidths.set(key,width);
    }
    return width*size;
  }
  function wrap(text:string,width:number,size:number,kind:Kind="body") {
    const lines:string[]=[];
    for(const paragraph of cleanText(text).split("\n")){
      let line="";
      for(const word of paragraph.trim().split(/\s+/u).filter(Boolean)){
        const joined=line?line+" "+word:word;
        if(measure(joined,size,kind)<=width){line=joined;continue;}
        if(line){lines.push(line);line="";}
        if(measure(word,size,kind)<=width){line=word;continue;}
        for(const {segment} of clusters.segment(word)){
          if(line&&measure(line+segment,size,kind)>width){lines.push(line);line="";}
          line+=segment;
        }
      }
      lines.push(line);
    }
    return lines;
  }
  const wordFont=createShapedWordFont(pdf);
  const precise=(n:number)=>Number(n.toFixed(3));
  function draw(page:PDFPage,text:string,x:number,baselineY:number,size:number,kind:Kind,color:RGB) {
    const s=cleanText(text), extended=usesExtended(s);
    for(const run of runsFor(s,kind)){
      if(!extended&&!indic.test(run.text)){
        page.drawText(run.text,{x,y:baselineY,font:run.face.pdf,size,color});
        x+=run.face.pdf.widthOfTextAtSize(run.text,size);
        continue;
      }
      // Every CharProc is measured in thousandths of an em. pdf-lib selects
      // contextual glyphs but does not draw their GPOS mark offsets itself.
      const parts=run.text.match(/\s+|\S+/gu)??[];
      if(run.level%2)parts.reverse();
      for(const part of parts){
        const shaped=run.face.shape.layout(part);
        const ids=run.face.pdf.encodeText(part).asString().match(/.{4}/g)??[];
        if(shaped.glyphs.some(g=>g.id===0)||ids.length!==shaped.positions.length||part.length>254)
          throw new ReportQualityError("REPORT_CUSTOMER_SCRIPT_REVIEW_REQUIRED");
        const unit=1000/run.face.shape.unitsPerEm;
        let dx=0,dy=0;
        const bounds=[0,0,0,0];
        const ops=["BT","/F"+run.face.pdf.ref.objectNumber+" 1000 Tf"];
        for(const [i,pos] of shaped.positions.entries()){
          ops.push("1 0 0 1 "+precise(dx+pos.xOffset*unit)+" "+precise(dy+pos.yOffset*unit)+" Tm <"+ids[i]+"> Tj");
          const ink=shaped.glyphs[i].bbox;
          if(Number.isFinite(ink.minX)){
            bounds[0]=Math.min(bounds[0],Math.floor(dx+(pos.xOffset+ink.minX)*unit));
            bounds[1]=Math.min(bounds[1],Math.floor(dy+(pos.yOffset+ink.minY)*unit));
            bounds[2]=Math.max(bounds[2],Math.ceil(dx+(pos.xOffset+ink.maxX)*unit));
            bounds[3]=Math.max(bounds[3],Math.ceil(dy+(pos.yOffset+ink.maxY)*unit));
          }
          dx+=pos.xAdvance*unit;dy+=pos.yAdvance*unit;
        }
        ops.push("ET");
        const w=wordFont.add(part,run.face.pdf.ref.objectNumber+"|"+part,precise(dx),ops.join("\n"),run.face.pdf.ref,bounds);
        page.pushOperators(pushGraphicsState(),beginText(),setFillingRgbColor(color.red,color.green,color.blue),
          setFontAndSize(wordFont.resourceKey(page,w.ref),size),setTextMatrix(1,0,0,1,x,baselineY),showText(w.code),endText(),popGraphicsState());
        x+=dx*size/1000;
      }
    }
  }
  return {draw,measure,wrap};
}
