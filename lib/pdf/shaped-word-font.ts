import {PDFDocument,PDFHexString,PDFName,PDFNumber, type PDFPage,type PDFRef} from "pdf-lib";

// A Type 3 character paints one shaped word, using the original embedded
// font glyphs. Its ToUnicode entry maps that word back to its logical text.
// This keeps positioning offsets out of text extraction and copy/paste.
export function createShapedWordFont(pdf:PDFDocument){
  const ctx=pdf.context;
  const byPage=new WeakMap<PDFPage,Map<PDFRef,PDFName>>();
  function book(){
    const glyphs=ctx.obj({}), widths=ctx.obj([0,500]), differences=ctx.obj([0,".notdef","space"]);
    glyphs.set(PDFName.of(".notdef"),ctx.register(ctx.flateStream("0 0 d0")));
    // Poppler estimates Type 3 font size from the first nonzero advance.
    // A standard half-em space precedes word ligatures, which can span many ems.
    glyphs.set(PDFName.of("space"),ctx.register(ctx.flateStream("500 0 0 0 0 0 d1")));
    const mappings:string[]=["<01> <0020>"], unicode=ctx.nextRef(), fonts=ctx.obj({});
    const dict=ctx.obj({Type:"Font",Subtype:"Type3",FontBBox:[0,0,0,0],FontMatrix:[.001,0,0,.001,0,0],
      FirstChar:0,LastChar:1,CharProcs:glyphs,Encoding:{Type:"Encoding",Differences:differences},Widths:widths,Resources:{Font:fonts},ToUnicode:unicode});
    return {ref:ctx.register(dict),dict,unicode,glyphs,widths,differences,fonts,mappings,bounds:[0,0,0,0]};
  }
  let current: ReturnType<typeof book>|undefined;
  const words=new Map<string,{ref:PDFRef;code:PDFHexString}>();
  function add(word:string,key:string,width:number,drawing:string,face:PDFRef,bounds:number[]){
    const cached=words.get(key);
    if(cached)return cached;
    if(!current||current.mappings.length>=95)current=book();
    const b=current,code=b.mappings.length+1,hex=code.toString(16).padStart(2,"0"),name=PDFName.of("w"+code);
    b.fonts.set(PDFName.of("F"+face.objectNumber),face);
    b.glyphs.set(name,ctx.register(ctx.flateStream(width+" 0 "+bounds.join(" ")+" d1\n"+drawing)));
    for(let i=0;i<4;i++)b.bounds[i]=i<2?Math.min(b.bounds[i],bounds[i]):Math.max(b.bounds[i],bounds[i]);
    b.dict.set(PDFName.of("FontBBox"),ctx.obj(b.bounds));
    b.widths.push(PDFNumber.of(width));b.differences.push(name);
    b.dict.set(PDFName.of("LastChar"),PDFNumber.of(code));
    const logical=Buffer.from(word,"utf16le").swap16().toString("hex");
    b.mappings.push("<"+hex+"> <"+logical+">");
    const cmap=["/CIDInit /ProcSet findresource begin","12 dict begin","begincmap",
      "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def","/CMapName /NaksharixText def","/CMapType 2 def",
      "1 begincodespacerange","<00> <ff>","endcodespacerange",b.mappings.length+" beginbfchar",...b.mappings,
      "endbfchar","endcmap","CMapName currentdict /CMap defineresource pop","end","end"].join("\n");
    ctx.assign(b.unicode,ctx.flateStream(cmap));
    const item={ref:b.ref,code:PDFHexString.of(hex)};words.set(key,item);return item;
  }
  function resourceKey(page:PDFPage,ref:PDFRef) {
    let resources=byPage.get(page);
    if(!resources){resources=new Map();byPage.set(page,resources);}
    let key=resources.get(ref);
    if(!key){key=page.node.newFontDictionary("Shaped",ref);resources.set(ref,key);}
    return key;
  }
  return {add,resourceKey};
}
