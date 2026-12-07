import "server-only";
import {findLanguage} from "@/lib/global-languages.mjs";
import {getCoreLanguagePreview,languagePreviewEnabled} from "@/lib/localization/preview";

// Unicode script compatibility is deliberately not language recognition.
const scripts = {
 Latin:/\p{Script=Latin}/u, Devanagari:/\p{Script=Devanagari}/u,
 Bengali:/\p{Script=Bengali}/u, Telugu:/\p{Script=Telugu}/u, Tamil:/\p{Script=Tamil}/u,
 Arabic:/\p{Script=Arabic}/u, Gujarati:/\p{Script=Gujarati}/u, Kannada:/\p{Script=Kannada}/u,
 Oriya:/\p{Script=Oriya}/u, Malayalam:/\p{Script=Malayalam}/u, Gurmukhi:/\p{Script=Gurmukhi}/u,
 Greek:/\p{Script=Greek}/u, Hebrew:/\p{Script=Hebrew}/u, Cyrillic:/\p{Script=Cyrillic}/u,
 Armenian:/\p{Script=Armenian}/u, Georgian:/\p{Script=Georgian}/u,
 CJK:/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, Hangul:/\p{Script=Hangul}/u,
 Thai:/\p{Script=Thai}/u, Sinhala:/\p{Script=Sinhala}/u, Khmer:/\p{Script=Khmer}/u,
 Lao:/\p{Script=Lao}/u, Myanmar:/\p{Script=Myanmar}/u, Ethiopic:/\p{Script=Ethiopic}/u,
 Ol_Chiki:/\p{Script=Ol_Chiki}/u, Meetei_Mayek:/\p{Script=Meetei_Mayek}/u,
 Tibetan:/\p{Script=Tibetan}/u, Thaana:/\p{Script=Thaana}/u
} as const;
type Script = keyof typeof scripts;
const letters=(text:string)=>Array.from(text.matchAll(/\p{Letter}/gu),m=>m[0]);
function scriptCount(chars:readonly string[],script:Script){
 return chars.reduce((count,ch)=>count+(scripts[script].test(ch)?1:0),0);
}
function sourceScript(text:string):Script|undefined{
 const chars=letters(text);
 if(!chars.length)return undefined;
 return (Object.keys(scripts) as Script[]).find(script=>scriptCount(chars,script)/chars.length>=0.6);
}
/** Reject clearly incompatible writing systems without altering characters.
 * Same-script languages remain indistinguishable. Proper names, numeric values
 * and limited code-switching are allowed; no native approval is inferred. */
export function previewResponseMatchesScript(answer:string,script:Script){
 const chars=letters(answer);
 return chars.length>0&&scriptCount(chars,script)/chars.length>=0.5;
}

// A response language is separate from transactional locale and cannot supply
// arbitrary prompt instructions. Only an existing authored preview pack qualifies.
export function previewResponseLanguage(value:unknown) {
 if(!languagePreviewEnabled()||typeof value!=="string"||value.length>35)return undefined;
 const preview=getCoreLanguagePreview(value);
 if(!preview||preview.code!==value)return undefined;
 const entry=findLanguage(preview.code);
 // Derive the intended writing system from exact admitted preview labels.
 const script=sourceScript(preview.copy.chooseLanguage+" "+preview.copy.automaticLanguage);
 return entry&&script?{code:entry.code,name:entry.name,script}:undefined;
}
