import "server-only";
import core from "./core-language-packs.json";
import zodiac from "./zodiac-language-packs.json";
import type { ZodiacSlug } from "@/lib/zodiac";
import { findLanguage, normalizeGlobalLanguage, existingLocale, isDeferredLanguage } from "@/lib/global-languages.mjs";

export type CorePreviewKey = keyof typeof core.packs.en;
export type CorePreviewCopy = Record<CorePreviewKey, string>;
export type LanguagePreview = {code:string;direction:"ltr"|"rtl";nativeName:string;copy:CorePreviewCopy;signs:Record<ZodiacSlug,string>;reviewedCheckoutCopy?:Readonly<Record<string,string>>};
const packs:Readonly<Record<string,CorePreviewCopy>> = core.packs;
const signs:Readonly<Record<string,Record<ZodiacSlug,string>>> = zodiac.packs;

/** Draft translations are opt-in on preview/local environments only. Never
 * change the full production locale allowlist or the PDF/report language. */
export function languagePreviewEnabled() {
  return process.env.VERCEL_ENV !== "production" &&
    (process.env.VERCEL_ENV === "preview" || process.env.GLOBAL_LANGUAGE_PREVIEW === "true" || process.env.NODE_ENV === "development");
}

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
  return {code,direction:entry.direction,nativeName:entry.nativeName,copy,signs:signs[code]};
}

/** One shared resolver for layout and server content. A stale draft cookie must not
 * suppress automatic regional detection. Published routes remain authoritative. */
export function resolveCoreLanguagePreview(input:{enabled:boolean;dedicated:boolean;savedPreview?:string;suggested?:string;hasPreference:boolean}){
  if(!input.enabled||input.dedicated)return {preview:undefined,manual:false};
  const explicit=getCoreLanguagePreview(input.savedPreview);
  if(explicit)return {preview:explicit,manual:true};
  return {preview:input.hasPreference?undefined:getCoreLanguagePreview(input.suggested),manual:false};
}
