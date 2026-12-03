import "server-only";
import {dictionary} from "@/lib/i18n";
import {safeTranslation} from "@/lib/i18n-safe-overrides";
import core from "@/lib/localization/core-language-packs.json";
import publicCopy from "@/lib/localization/public-copy.json";
import curated from "@/lib/localization/public-copy-expansion.json";
import reviewed from "@/lib/localization/public-copy-reviewed.json";
import reviewedDictionary from "@/lib/localization/reviewed-dictionary.json";
import {isDeferredLanguage,existingLocale,findLanguage} from "@/lib/global-languages.mjs";
import type {LanguagePreview,CorePreviewKey} from "@/lib/localization/preview";

// Reuse only exact, currently safe English source values. Never guess a
// translation by a similar dictionary key, or pass a draft into a report API.
type CopyPacks=Readonly<Record<string,Readonly<Record<string,string>>>>;
export function buildPreviewUiDictionary(preview:LanguagePreview|undefined,enabled:boolean):Record<string,string>{
 const result:Record<string,string>={};
 if(!enabled||!preview||isDeferredLanguage(preview.code)||existingLocale(preview.code)||!findLanguage(preview.code))return result;
 const sourceToText:Record<string,string>=Object.create(null);
 for(const key of core.keys){
  const typed=key as CorePreviewKey,source=core.packs.en[typed],value=preview.copy[typed];
  if(typeof value==="string"&&value.trim())sourceToText[source]=value;
 }
 const layers:CopyPacks[]=[curated.packs,publicCopy.packs];
 if(reviewed.status==="REVIEW_RECEIPTS_VERIFIED_PREVIEW_ONLY"&&reviewed.releaseAuthorized===false)layers.push(reviewed.packs);
 for(const layer of layers){
  if(!Object.hasOwn(layer,preview.code))continue;
  for(const [source,value] of Object.entries(layer[preview.code])){
   if(typeof value==="string"&&value.trim())sourceToText[source]=value;
  }
 }
 const approved:Readonly<Record<string,Readonly<Record<string,{source:string;text:string}>>>>=reviewedDictionary.status==="REVIEW_RECEIPTS_VERIFIED_PREVIEW_ONLY"&&reviewedDictionary.releaseAuthorized===false?reviewedDictionary.packs:{};
 const approvedKeys=Object.hasOwn(approved,preview.code)?approved[preview.code]:{};
 for(const key of Object.keys(dictionary.en)){
  if(key==="__proto__"||key==="constructor"||key==="prototype")continue;
  const english=safeTranslation("en",key,dictionary.en[key]);
  if(Object.hasOwn(approvedKeys,key)&&approvedKeys[key].source===english.trim()&&approvedKeys[key].text.trim())result[key]=approvedKeys[key].text;
  else if(preview.editorialDictionary?.[key]?.source===english.trim())result[key]=preview.editorialDictionary[key].text;
  else if(Object.hasOwn(sourceToText,english))result[key]=sourceToText[english];
  else if(preview.privateDictionary?.[key]?.source===english.trim())result[key]=preview.privateDictionary[key].text;
 }
 return result;
}
