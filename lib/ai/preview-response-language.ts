import "server-only";
import {findLanguage} from "@/lib/global-languages.mjs";
import {getCoreLanguagePreview,languagePreviewEnabled} from "@/lib/localization/preview";

// A response language is separate from transactional locale and cannot supply
// arbitrary prompt instructions. Only an existing authored preview pack qualifies.
export function previewResponseLanguage(value:unknown) {
 if(!languagePreviewEnabled()||typeof value!=="string"||value.length>35)return undefined;
 const preview=getCoreLanguagePreview(value);
 if(!preview||preview.code!==value)return undefined;
 const entry=findLanguage(preview.code);
 return entry?{code:entry.code,name:entry.name}:undefined;
}
