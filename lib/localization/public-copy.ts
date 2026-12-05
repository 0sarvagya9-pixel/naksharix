import "server-only";
import data from "@/lib/localization/public-copy.json";
import expansion from "@/lib/localization/public-copy-expansion.json";
import reviewed from "@/lib/localization/public-copy-reviewed.json";
import type { LanguagePreview } from "@/lib/localization/preview";
import { createPublicCopyFormatter, type PublicCopyPacks } from "@/lib/localization/public-copy-formatter";

export { translateDisplayRecord } from "@/lib/localization/public-copy-formatter";

const packs:Readonly<Record<string,Readonly<Record<string,string>>>>=data.packs;
const draftPacks:Readonly<Record<string,Readonly<Record<string,string>>>>=expansion.packs;
const reviewedPacks:Readonly<Record<string,Readonly<Record<string,string>>>>=reviewed.status==="REVIEW_RECEIPTS_VERIFIED_PREVIEW_ONLY"&&reviewed.releaseAuthorized===false?reviewed.packs:{};
const allPacks:PublicCopyPacks={packs,draftPacks,reviewedPacks};

export function createPublicCopy(locale:string,preview:LanguagePreview|undefined,previewEnabled:boolean){
  return createPublicCopyFormatter(locale,preview,previewEnabled,allPacks);
}

/** Select only preview copy the current client can use. Core Hindi/Hinglish
 * packs remain available for immediate legacy UI switching before refresh.
 * Regional selection already refreshes the route and receives its own pack. */
export function selectPublicCopyPacks(preview:LanguagePreview|undefined,previewEnabled:boolean):PublicCopyPacks|undefined{
  if(!previewEnabled)return undefined;
  const select=(source:PublicCopyPacks["packs"],codes:readonly string[])=>Object.fromEntries(
    codes.filter(code=>Object.hasOwn(source,code)).map(code=>[code,source[code]])
  );
  const selected=preview?[preview.code]:[];
  return {
    packs:select(packs,["hi","hinglish",...selected]),
    draftPacks:select(draftPacks,selected),
    reviewedPacks:select(reviewedPacks,selected),
  };
}
