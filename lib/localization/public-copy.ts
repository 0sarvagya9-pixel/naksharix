import data from "@/lib/localization/public-copy.json";
import expansion from "@/lib/localization/public-copy-expansion.json";
import reviewed from "@/lib/localization/public-copy-reviewed.json";
import type { CorePreviewKey, LanguagePreview } from "@/lib/localization/preview";
const packs:Readonly<Record<string,Readonly<Record<string,string>>>>=data.packs;
const draftPacks:Readonly<Record<string,Readonly<Record<string,string>>>>=expansion.packs;
const reviewedPacks:Readonly<Record<string,Readonly<Record<string,string>>>>=reviewed.status==="REVIEW_RECEIPTS_VERIFIED_PREVIEW_ONLY"&&reviewed.releaseAuthorized===false?reviewed.packs:{};
const aliases:Readonly<Record<string,CorePreviewKey>>={"Kundli":"kundli","Panchang":"panchang","Horoscope":"horoscope","Puja":"puja","Puja & Traditions":"puja","Spiritual Catalogue":"shop","Personal Reports":"reports","Astrologer Consultations":"consultation","Consultation":"consultation","Explore":"explore","Create Free Kundli":"kundli"};
export function createPublicCopy(locale:string,preview:LanguagePreview|undefined,previewEnabled:boolean){
  // Reject draft props at the copy boundary even if a caller supplies them in production.
  const activePreview=previewEnabled?preview:undefined;
  const active=activePreview?.code??(previewEnabled?locale:"en");
  const tx=(source:string)=>{
    // Only explicit source-bound review receipts may override draft public copy, and only in preview.
    if(activePreview&&Object.hasOwn(reviewedPacks,active)&&Object.hasOwn(reviewedPacks[active],source))return reviewedPacks[active][source];
    if(activePreview?.editorialPublic&&Object.hasOwn(activePreview.editorialPublic,source))return activePreview.editorialPublic[source];
    if(Object.hasOwn(packs,active)&&Object.hasOwn(packs[active],source))return packs[active][source];
    // Partial packs are display-only, preview-only, and keyed to exact source text.
    if(activePreview&&Object.hasOwn(draftPacks,active)&&Object.hasOwn(draftPacks[active],source))return draftPacks[active][source];
    const key=Object.hasOwn(aliases,source)?aliases[source]:undefined;
    if(key && activePreview)return activePreview.copy[key];
    if(activePreview?.privatePublic && Object.hasOwn(activePreview.privatePublic,source))return activePreview.privatePublic[source];
    return source;
  };
  const attrs=(source:string)=>{
    if(!previewEnabled)return {}; // Preserve the legacy document language in production.
    const translated=tx(source)!==source;
    return {lang:translated?(active==="hinglish"?"hi-Latn":active):/[\u0900-\u097F]/u.test(source)?"hi":"en",dir:translated?(activePreview?.direction??"ltr"):"ltr"} as const;
  };
  return {tx,attrs};
}

// Display-only translation of known catalogue labels; unknown dynamic content
// keeps its original value instead of acquiring an invented translation.
export function translateDisplayRecord<T extends Record<string,string|string[]>>(record:T,tx:(s:string)=>string):T{
 return Object.fromEntries(Object.entries(record).map(([k,v])=>[k,Array.isArray(v)?v.map(tx):tx(v)])) as T;
}
