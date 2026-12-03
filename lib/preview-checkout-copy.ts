import "server-only";
import {checkoutCopy,type CheckoutCopyKey} from "@/lib/shop/checkout-copy";
import reviewed from "@/lib/localization/reviewed-checkout.json";
import {existingLocale,isDeferredLanguage,findLanguage} from "@/lib/global-languages.mjs";
import type {LanguagePreview} from "@/lib/localization/preview";
export function buildReviewedCheckoutCopy(preview:LanguagePreview|undefined,enabled:boolean):Record<CheckoutCopyKey,string>|undefined{
 if(!enabled||!preview||existingLocale(preview.code)||isDeferredLanguage(preview.code)||!findLanguage(preview.code)||reviewed.releaseAuthorized!==false||reviewed.status!=="REVIEW_RECEIPTS_VERIFIED_PREVIEW_ONLY")return undefined;
 const packs:Readonly<Record<string,Readonly<Record<string,{source:string;text:string}>>>>=reviewed.packs;
 if(!Object.hasOwn(packs,preview.code))return undefined;
 const pack=packs[preview.code],keys=Object.keys(checkoutCopy.en) as CheckoutCopyKey[];
 if(Object.keys(pack).length!==keys.length||!keys.every(key=>Object.hasOwn(pack,key)&&pack[key].source===checkoutCopy.en[key].trim()&&typeof pack[key].text==="string"&&pack[key].text.trim()))return undefined;
 return Object.fromEntries(keys.map(key=>[key,pack[key].text])) as Record<CheckoutCopyKey,string>;
}
