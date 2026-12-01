import data from "@/lib/localization/public-copy.json";
import expansion from "@/lib/localization/public-copy-expansion.json";
import type { CorePreviewKey, LanguagePreview } from "@/lib/localization/preview";
const packs:Readonly<Record<string,Readonly<Record<string,string>>>>=data.packs;
const draftPacks:Readonly<Record<string,Readonly<Record<string,string>>>>=expansion.packs;
const aliases:Readonly<Record<string,CorePreviewKey>>={"Kundli":"kundli","Panchang":"panchang","Horoscope":"horoscope","Puja":"puja","Puja & Traditions":"puja","Spiritual Catalogue":"shop","Personal Reports":"reports","Astrologer Consultations":"consultation","Consultation":"consultation","Explore":"explore","Create Free Kundli":"kundli"};
export function createPublicCopy(locale:string,preview:LanguagePreview|undefined,previewEnabled:boolean){
  const active=preview?.code??(previewEnabled?locale:"en");
  const tx=(source:string)=>{
    if(Object.hasOwn(packs,active)&&Object.hasOwn(packs[active],source))return packs[active][source];
    // Partial packs are display-only, preview-only, and keyed to exact source text.
    if(preview&&previewEnabled&&Object.hasOwn(draftPacks,active)&&Object.hasOwn(draftPacks[active],source))return draftPacks[active][source];
    const key=Object.hasOwn(aliases,source)?aliases[source]:undefined;
    return key&&preview?preview.copy[key]:source;
  };
  const attrs=(source:string)=>{
    if(!preview&&!previewEnabled)return {}; // Preserve the legacy document language in production.
    const translated=(Object.hasOwn(packs,active)&&Object.hasOwn(packs[active],source))||tx(source)!==source;
    return {lang:translated?active:/[\u0900-\u097F]/u.test(source)?"hi":"en",dir:translated?(preview?.direction??"ltr"):"ltr"} as const;
  };
  return {tx,attrs};
}

// Display-only translation of known catalogue labels; unknown dynamic content
// keeps its original value instead of acquiring an invented translation.
export function translateDisplayRecord<T extends Record<string,string|string[]>>(record:T,tx:(s:string)=>string):T{
 return Object.fromEntries(Object.entries(record).map(([k,v])=>[k,Array.isArray(v)?v.map(tx):tx(v)])) as T;
}
