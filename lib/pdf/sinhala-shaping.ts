import {createHash} from "node:crypto";
import {inflateSync} from "node:zlib";
import type {Font, GlyphRun} from "@pdf-lib/fontkit";
import {ReportQualityError} from "@/lib/reports/report-quality";
import {loadHarfBuzz} from "./sinhala-harfbuzz-loader.mjs";

const pinned = new Map([
  ["NotoSansSinhala-Regular","bcbc9e74c6897c4fc428ec5a121813ca132333bf8f12eb45d4c72bc1980e41ec"],
  ["NotoSansSinhala-Bold","dcd5eb3a3dadfb0349c4b712ad91a80dcb82095550bdd69fbbd89785c9a1c9be"]
]);
const fail=():never=>{throw new ReportQualityError("REPORT_CUSTOMER_SCRIPT_REVIEW_REQUIRED");};

// Reconstruct the original SFNT tables losslessly from pinned WOFF1 faces.
function sfnt(bytes:Uint8Array):Buffer {
  const w=Buffer.from(bytes);
  if(w.length<44||w.toString("ascii",0,4)!=="wOFF"||w.readUInt32BE(8)!==w.length)fail();
  const count=w.readUInt16BE(12),size=w.readUInt32BE(16);
  if(!count||count>128||44+20*count>w.length||size>8*1024*1024||size<12+16*count)fail();
  const out=Buffer.alloc(size),power=2**Math.floor(Math.log2(count));
  w.copy(out,0,4,8);out.writeUInt16BE(count,4);out.writeUInt16BE(power*16,6);
  out.writeUInt16BE(Math.log2(power),8);out.writeUInt16BE(count*16-power*16,10);
  let cursor=12+16*count;
  for(let i=0;i<count;i++){
    const at=44+20*i,offset=w.readUInt32BE(at+4),compressed=w.readUInt32BE(at+8),length=w.readUInt32BE(at+12);
    if(offset<44+20*count||compressed>length||offset+compressed>w.length||cursor+length>size)fail();
    const raw=w.subarray(offset,offset+compressed);
    const table=compressed===length?raw:inflateSync(raw,{maxOutputLength:length});
    if(table.length!==length)fail();
    const dest=12+16*i;
    w.copy(out,dest,at,at+4);w.copy(out,dest+4,at+16,at+20);
    out.writeUInt32BE(cursor,dest+8);out.writeUInt32BE(length,dest+12);
    table.copy(out,cursor);cursor+=Math.ceil(length/4)*4;
  }
  if(cursor!==size)fail();return out;
}

// Only the exact two independently qualified Sinhala font assets use this
// document-local shaper. Other fontkit instances and scripts are unchanged.
export async function createSinhalaShaping() {
  const hb=await loadHarfBuzz();
  const fonts=new Map<string,InstanceType<typeof hb.Font>>();
  return (face:Font,bytes:Uint8Array):Font=>{
    const name=face.postscriptName??"";
    if(!name.startsWith("NotoSansSinhala"))return face;
    const digest=createHash("sha256").update(bytes).digest("hex");
    if(pinned.get(name)!==digest)fail();
    let font=fonts.get(digest);
    if(!font){
      const hbFace=new hb.Face(new hb.Blob(sfnt(bytes)));
      if(hbFace.upem!==face.unitsPerEm)fail();
      font=new hb.Font(hbFace);font.setScale(face.unitsPerEm,face.unitsPerEm);fonts.set(digest,font);
    }
    const shapedFont=font,legacy=face.layout.bind(face);
    face.layout=(text,features):GlyphRun=>{
      if(!/[\u0d80-\u0dff]/u.test(text))return legacy(text,features);
      if(features&&Object.keys(features).length)fail();
      const buffer=new hb.Buffer();buffer.addText(text);buffer.guessSegmentProperties();hb.shape(shapedFont,buffer);
      const info=buffer.getGlyphInfos(),positions=buffer.getGlyphPositions();
      if(!info.length||info.length!==positions.length)fail();
      const starts=[...new Set(info.map(g=>g.cluster)),text.length].sort((a,b)=>a-b);
      const end=new Map(starts.slice(0,-1).map((v,i)=>[v,starts[i+1]]));
      if(starts[0]!==0||starts.at(-1)!==text.length)fail();
      const glyphs=info.map((g,i)=>{
        const stop=end.get(g.cluster),p=positions[i];
        if(!Number.isInteger(g.codepoint)||g.codepoint<=0||g.codepoint>=face.numGlyphs||!Number.isInteger(g.cluster)||stop===undefined||g.cluster<0||stop>text.length||
           (i>0&&info[i-1].cluster>g.cluster)||![p.xAdvance,p.yAdvance,p.xOffset,p.yOffset].every(Number.isFinite))fail();
        return face.getGlyph(g.codepoint,Array.from(text.slice(g.cluster,stop),ch=>ch.codePointAt(0)!));
      });
      const advanceWidth=positions.reduce((sum,p)=>sum+p.xAdvance,0),advanceHeight=positions.reduce((sum,p)=>sum+p.yAdvance,0);
      return {glyphs,positions,script:"sinh",language:null,direction:"ltr",features:{},advanceWidth,advanceHeight,
        get bbox(){let x=0,y=0,minX=0,minY=0,maxX=0,maxY=0;
          glyphs.forEach((g,i)=>{const p=positions[i],b=g.bbox;if(Number.isFinite(b.minX)){minX=Math.min(minX,x+p.xOffset+b.minX);minY=Math.min(minY,y+p.yOffset+b.minY);maxX=Math.max(maxX,x+p.xOffset+b.maxX);maxY=Math.max(maxY,y+p.yOffset+b.maxY);}x+=p.xAdvance;y+=p.yAdvance;});
          return {minX,minY,maxX,maxY,width:maxX-minX,height:maxY-minY};}};
    };
    return face;
  };
}
