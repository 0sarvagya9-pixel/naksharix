import "server-only";
import { cookies, headers } from "next/headers";
import { resolveRegionalLanguage } from "@/lib/global-languages.mjs";
import { getCoreLanguagePreview, languagePreviewEnabled } from "@/lib/localization/preview";
import { createPublicCopy } from "@/lib/localization/public-copy";
export async function requestPublicCopy(){
 const enabled=languagePreviewEnabled();
 if(!enabled)return {...createPublicCopy("en",undefined,false),preview:undefined};
 const [c,h]=await Promise.all([cookies(),headers()]);
 const route=h.get("x-naksharix-route-locale");
 const dedicated=route&&["hi","mr","bn","es","fr"].includes(route);
 const recommendation=resolveRegionalLanguage({route:dedicated?route:undefined,saved:c.get("naksharix-language")?.value,acceptLanguage:h.get("accept-language"),country:h.get("x-vercel-ip-country"),region:h.get("x-vercel-ip-country-region")});
 const preview=dedicated?undefined:getCoreLanguagePreview(c.get("naksharix-preview-language")?.value??(recommendation.hasPreference?undefined:recommendation.suggested));
 return {...createPublicCopy(recommendation.active,preview,!dedicated),preview};
}
