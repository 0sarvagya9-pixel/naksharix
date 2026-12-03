import { getShopCatalogue } from "@/lib/shop/catalogue-store";
import { eligibleProductImage } from "@/lib/shop/organic-discovery";
import { renderMerchantFeed } from "@/lib/shop/merchant-feed.mjs";
import { canonicalSeoOrigin } from "@/lib/seo-origin";
import { env } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function unavailable(){
  return new Response("Catalogue temporarily unavailable. Retry the feed.",{status:503,headers:{"Cache-Control":"no-store","Retry-After":"300","Content-Type":"text/plain; charset=utf-8","X-Robots-Tag":"noindex"}});
}
export async function GET(){
  try{
    const state=await getShopCatalogue();
    if(!state.storageReady)return unavailable();
    const {xml,count,withheld}=renderMerchantFeed(state.products,canonicalSeoOrigin(env.NEXT_PUBLIC_APP_URL),eligibleProductImage);
    return new Response(xml,{headers:{"Content-Type":"application/rss+xml; charset=utf-8","Cache-Control":"no-store","X-Robots-Tag":"noindex","X-Merchant-Items":String(count),"X-Merchant-Withheld":String(withheld)}});
  }catch{return unavailable();}
}
