import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

// New source contains 12 original detailed medallions, arranged 4 x 3.
// Crops are fixed, independently checked native rectangles: no enlargement,
// remote downloads, runtime generation or filtering that invents detail.
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const sourceDir=join(root,"assets/royal-zodiac");
const outputDir=join(root,"public/zodiac-signs/royal-v2");
const signs=["aries","taurus","gemini","cancer","leo","virgo","libra","scorpio","sagittarius","capricorn","aquarius","pisces"];
const xs=[23,370,718,1065],ys=[0,347,699],size=352;
const hash=b=>createHash("sha256").update(b).digest("hex");
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");

async function verifySource(name,expected,width,height){
  const bytes=await readFile(join(sourceDir,name));
  assert.equal(blob(bytes),expected,"Unreviewed zodiac source: "+name);
  const m=await sharp(bytes).metadata();
  assert.equal(m.width,width);assert.equal(m.height,height);
  return bytes;
}
function isolateMedallion(rgb){
  // Preserve all chromatic embossed artwork and native pixel positions.
  // Remove only exterior cream backdrop, with a small antialiased edge.
  // The ring is contiguous; row envelopes protect internal gold highlights.
  const left=new Int16Array(size).fill(size),right=new Int16Array(size).fill(-1);
  let colored=0,minX=size,minY=size,maxX=-1,maxY=-1;
  for(let y=0;y<size;y++){
    let hits=0,l=size,r=-1;
    for(let x=0;x<size;x++){
      const p=(y*size+x)*3,hi=Math.max(rgb[p],rgb[p+1],rgb[p+2]),lo=Math.min(rgb[p],rgb[p+1],rgb[p+2]);
      if(hi>0&&(hi-lo)/hi>.29&&lo<215){hits++;l=Math.min(l,x);r=Math.max(r,x)}
    }
    if(hits>=3){left[y]=l;right[y]=r;colored+=hits;minX=Math.min(minX,l);maxX=Math.max(maxX,r);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
  }
  assert.ok(colored>45000&&colored<90000,"Unexpected medallion silhouette");
  assert.ok(minX>=12&&minY>=6&&maxX<=size-12&&maxY<=size-6,"Native crop clips artwork");
  const rgba=Buffer.alloc(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const p=(y*size+x)*3,q=(y*size+x)*4;
    rgba[q]=rgb[p];rgba[q+1]=rgb[p+1];rgba[q+2]=rgb[p+2];
    let dist=10;
    for(let dy=-4;dy<=4;dy++){
      const yy=y+dy;if(yy<0||yy>=size||right[yy]<0)continue;
      const dx=Math.max(left[yy]-x,x-right[yy],0);
      dist=Math.min(dist,Math.hypot(dx,dy));
    }
    rgba[q+3]=Math.round(255*Math.max(0,Math.min(1,(4-dist)/2.5)));
  }
  return {rgba,bounds:[minX,minY,maxX,maxY],colored};
}
export async function prepareRoyalZodiac(){
  const atlas=await verifySource("atlas-v2.jpg","76549d92d612d8bb6f8edbdba0537daf0f1ae7f1",1448,1086);
  const temple=await verifySource("temple-v2.jpg","4ef350f36c54fe5d285ae4c73617780877900e1f",1672,941);
  await mkdir(outputDir,{recursive:true});
  const assets=[];
  for(const [i,sign] of signs.entries()){
    const crop={left:xs[i%4],top:ys[Math.floor(i/4)],width:size,height:size};
    const rgb=await sharp(atlas).extract(crop).removeAlpha().raw().toBuffer();
    assert.equal(rgb.length,size*size*3);
    const {rgba,bounds,colored}=isolateMedallion(rgb);
    const bytes=await sharp(rgba,{raw:{width:size,height:size,channels:4}}).webp({quality:94,alphaQuality:100,effort:5}).toBuffer();
    const meta=await sharp(bytes).metadata();
    assert.equal(meta.width,size);assert.equal(meta.height,size);assert.equal(meta.hasAlpha,true);
    const decoded=await sharp(bytes).raw().toBuffer();
    assert.equal(decoded[3],0);assert.equal(decoded[(size*size-1)*4+3],0);
    assert.equal(decoded[((Math.floor(size/2)*size)+Math.floor(size/2))*4+3],255);
    await writeFile(join(outputDir,sign+".webp"),bytes);
    assets.push({sign,path:"/zodiac-signs/royal-v2/"+sign+".webp",nativeWidth:size,nativeHeight:size,sourceCrop:crop,bounds,colored,bytes:bytes.length,sha256:hash(bytes)});
  }
  assert.equal(new Set(assets.map(x=>x.sha256)).size,12,"Distinct signs must use distinct art");
  const templeWebp=await sharp(temple).webp({quality:92,effort:5}).toBuffer();
  const tm=await sharp(templeWebp).metadata();
  assert.equal(tm.width,1672);assert.equal(tm.height,941);
  await writeFile(join(outputDir,"temple.webp"),templeWebp);
  const result={source:"original 1448x1086 atlas, native crops; no upscale",nativeArtwork:352,assets,temple:{width:tm.width,height:tm.height,bytes:templeWebp.length,sha256:hash(templeWebp)}};
  console.log("ROYAL_ZODIAC_HD_ASSETS "+JSON.stringify(result));
  return result;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await prepareRoyalZodiac();
