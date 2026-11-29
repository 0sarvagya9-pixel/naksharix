import "server-only";
import {createHash} from "node:crypto";
import sharp from "sharp";
import {R31_MAX_ASSET_INPUT,R31_MAX_ASSET_BYTES,R31_MAX_PIXELS} from "./contract";
import {R31Error} from "./guards";

export const r31Hash=(bytes:Uint8Array|string)=>createHash("sha256").update(bytes).digest("hex");
/** Never accept a filename, data URL, filesystem path or remote image URL. */
export async function normalizeR31Logo(input:{mimeType:"image/png"|"image/jpeg";base64:string}){
 if(!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(input.base64))throw new R31Error("Use a valid PNG or JPEG file.",422);
 const source=Buffer.from(input.base64,"base64");
 if(!source.length||source.length>R31_MAX_ASSET_INPUT||source.toString("base64")!==input.base64)throw new R31Error("Logo file exceeds its size limit.",422);
 const png=source.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),jpeg=source[0]===255&&source[1]===216&&source[2]===255;
 if((input.mimeType==="image/png"&&!png)||(input.mimeType==="image/jpeg"&&!jpeg))throw new R31Error("Logo format does not match its bytes.",422);
 if(png){
  let cursor=8,ended=false;
  while(cursor+12<=source.length){const length=source.readUInt32BE(cursor),type=source.toString("ascii",cursor+4,cursor+8);if(length>source.length-cursor-12)throw new R31Error("Invalid PNG file.",422);if(["acTL","fcTL","fdAT"].includes(type))throw new R31Error("Animated logos are not supported.",422);cursor+=12+length;if(type==="IEND"){ended=true;break;}}
  if(!ended||cursor!==source.length)throw new R31Error("Invalid PNG container.",422);
 }
 try{
  const image=sharp(source,{failOn:"warning",limitInputPixels:R31_MAX_PIXELS,animated:false,unlimited:false});
  const metadata=await image.metadata();
  if(!["png","jpeg"].includes(metadata.format??"")||!metadata.width||!metadata.height||metadata.width<8||metadata.height<8||metadata.width>1024||metadata.height>1024||(metadata.pages??1)!==1)throw Error("dimensions");
  const result=await image.rotate().resize(512,512,{fit:"inside",withoutEnlargement:true}).toColourspace("srgb").png({compressionLevel:9}).toBuffer({resolveWithObject:true});
  if(result.data.length>R31_MAX_ASSET_BYTES||result.info.width<8||result.info.height<8)throw Error("output-size");
  return {sha256:r31Hash(result.data),bytes:result.data,mimeType:"image/png",size:result.data.length,width:result.info.width,height:result.info.height};
 }catch{throw new R31Error("Logo could not be safely decoded within its limits.",422);}
}
