export type ExistingLocale = "en" | "hi" | "hinglish";
export type LanguageEntry = {code:string;name:string;nativeName:string;group:"popular"|"scheduled-indian"|"regional-indian"|"international";direction:"ltr"|"rtl";status:"existing-ui"|"not-released"};
export const languageRegistry: readonly LanguageEntry[];
export function findLanguage(code:unknown):LanguageEntry|undefined;
export function normalizeGlobalLanguage(value:unknown):string|undefined;
export function existingLocale(value:unknown):ExistingLocale|undefined;
export function parseAcceptLanguage(header:unknown):string[];
export type RegionalRecommendation={suggested:string;active:ExistingLocale;source:"route"|"saved"|"browser"|"region"|"default";regional?:string;country?:string;region?:string;hasPreference:boolean;available:boolean};
export function resolveRegionalLanguage(input?:{country?:string|null;region?:string|null;saved?:string|null;route?:string|null;acceptLanguage?:string|null}):RegionalRecommendation;

export const deferredLanguageCodes: readonly string[];
export const inScopeLanguageRegistry: readonly LanguageEntry[];
export function isDeferredLanguage(value: unknown): boolean;
