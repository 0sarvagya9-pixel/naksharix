"use client";
import { useLanguage } from "@/components/language-provider";
import data from "@/lib/localization/public-copy.json";
import type { CorePreviewKey } from "@/lib/localization/preview";
const packs:Readonly<Record<string,Readonly<Record<string,string>>>>=data.packs;
const aliases:Readonly<Record<string,CorePreviewKey>>={"Kundli":"kundli","Panchang":"panchang","Horoscope":"horoscope","Puja":"puja","Puja & Traditions":"puja","Spiritual Catalogue":"shop","Personal Reports":"reports","Astrologer Consultations":"consultation","Consultation":"consultation","Explore":"explore","Create Free Kundli":"kundli"};
export function usePublicCopy(){
  const {locale,preview,previewEnabled}=useLanguage();
  const active=preview?.code??(previewEnabled?locale:"en");
  const tx=(source:string)=>{
    if(Object.hasOwn(packs,active)&&Object.hasOwn(packs[active],source))return packs[active][source];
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
