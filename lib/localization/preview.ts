import "server-only";
import type { RegionalChatNotices } from "@/lib/ai/chat-customer-copy";
import { privatePreviewRows } from "./private-preview";
import core from "./core-language-packs.json";
import zodiac from "./zodiac-language-packs.json";
import editorial from "./priority-editorial.json";
import type { ZodiacSlug } from "@/lib/zodiac";
import { findLanguage, normalizeGlobalLanguage, existingLocale, isDeferredLanguage } from "@/lib/global-languages.mjs";

export type CorePreviewKey = keyof typeof core.packs.en;
export type CorePreviewCopy = Record<CorePreviewKey, string>;
export type LanguagePreview = {code:string;direction:"ltr"|"rtl";nativeName:string;copy:CorePreviewCopy;signs:Record<ZodiacSlug,string>;editorialPublic?:Record<string,string>;editorialDictionary?:Record<string,{source:string;text:string}>;privateChatNotices?:RegionalChatNotices;privatePublic?:Record<string,string>;privateDictionary?:Record<string,{source:string;text:string}>;reviewedCheckoutCopy?:Readonly<Record<string,string>>};
const packs:Readonly<Record<string,CorePreviewCopy>> = core.packs;
const signs:Readonly<Record<string,Record<ZodiacSlug,string>>> = zodiac.packs;

export { languagePreviewEnabled } from "./preview-availability";

export function corePreviewCodes():string[] {
  return Object.keys(packs).filter(code=>!existingLocale(code)&&!isDeferredLanguage(code)&&Boolean(findLanguage(code)));
}

export function getCoreLanguagePreview(value:unknown):LanguagePreview|undefined {
  const code=normalizeGlobalLanguage(value);
  if(!code||existingLocale(code)||isDeferredLanguage(code)||!Object.hasOwn(packs,code))return undefined;
  const entry=findLanguage(code);
  if(!entry)return undefined;
  const copy=packs[code];
  if(!core.keys.every(key=>typeof copy[key as CorePreviewKey]==="string"&&copy[key as CorePreviewKey].trim()))return undefined;
  if(!Object.hasOwn(signs,code)||!zodiac.signs.every(sign=>Boolean(signs[code][sign as ZodiacSlug])))return undefined;
  const editorialPublic:Record<string,string>={};
  const editorialDictionary:Record<string,{source:string;text:string}>={};
  for(const [id,segment] of Object.entries(editorial.segments)){
    const locales:Partial<Record<string,{text:string}>>=segment.locales;
    const translation=locales[code];
    if(!translation)continue;
    if(id.startsWith("public."))editorialPublic[segment.source]=translation.text;
    if(id.startsWith("dictionary."))editorialDictionary[id.slice("dictionary.".length)]={source:segment.source,text:translation.text};
  }
  const rows=privatePreviewRows(code);
  const displayEntries=Object.entries(rows ?? {});
  const privatePublic=Object.fromEntries(displayEntries.filter(([id])=>id.startsWith("public.")).map(([,pair])=>pair));
  const privateDictionary=Object.fromEntries(displayEntries.filter(([id])=>id.startsWith("dictionary."))
    .map(([id,[source,text]])=>[id.slice("dictionary.".length),{source,text}]));
  const privateChatNotices=Object.fromEntries(displayEntries.filter(([id])=>id.startsWith("ai.chatStatus."))
    .map(([id,pair])=>[id.slice("ai.chatStatus.".length),pair]));
  return {code,direction:entry.direction,nativeName:entry.nativeName,copy,signs:signs[code],editorialPublic,editorialDictionary,
    ...(rows ? {privatePublic,privateDictionary,privateChatNotices} : {})};
}

/** One shared resolver for layout and server content. A stale draft cookie must not
 * suppress automatic regional detection. Published routes remain authoritative. */
export function resolveCoreLanguagePreview(input:{enabled:boolean;dedicated:boolean;savedPreview?:string;suggested?:string;hasPreference:boolean}){
  if(!input.enabled||input.dedicated)return {preview:undefined,manual:false};
  const explicit=getCoreLanguagePreview(input.savedPreview);
  if(explicit)return {preview:explicit,manual:true};
  return {preview:input.hasPreference?undefined:getCoreLanguagePreview(input.suggested),manual:false};
}
