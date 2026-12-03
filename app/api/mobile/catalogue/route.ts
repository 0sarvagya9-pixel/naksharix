import { NextRequest } from "next/server";
import { fail, handleApiError, ok } from "@/lib/api";
import { getRequestIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { getShopCatalogue } from "@/lib/shop/catalogue-store";
import { categoryLabel, manualReports } from "@/lib/manual-catalogue";
import { getManualReportCheckout } from "@/lib/reports/checkout-catalogue";
import { getPublishedManualReportOffers } from "@/lib/reports/manual-offerings";
import { getPublishedPujaOffers } from "@/lib/puja/offerings";
import { pujaTopics } from "@/lib/puja/service-catalogue";
import { normalizeLocale, type Locale } from "@/lib/i18n";
import { pujaReceiptTopic } from "@/lib/puja/transaction-email-copy";
import { curatedPujaIds } from "@/lib/puja/curated-guides";

export const dynamic = "force-dynamic";

/** Read-only public summary. Never return customer records, seller inventory
 * credentials, unpublished fees, admin pricing drafts, or payment tokens.
 */
function catalogField(entry: Partial<Record<Locale, string>>, locale: Locale) {
  const value = entry[locale]?.trim();
  return {value: value || entry.en || "", locale: value && (locale === "en" || value !== entry.en) ? locale : "en"};
}
export async function GET(request:NextRequest){
  try {
    const limited=rateLimitResponse("native-mobile-catalogue",getRequestIp(request),30,60_000);
    if(limited)return limited;
    const locale = normalizeLocale(request.nextUrl.searchParams.get("locale") ?? "en");
    const [shop,pujaOffers,manualOffers]=await Promise.all([
      getShopCatalogue(),getPublishedPujaOffers(),getPublishedManualReportOffers()
    ]);
    if(!shop.storageReady)return fail("Catalogue data is temporarily unavailable.",503);
    const shops=shop.products
      .filter(product=>product.status==="active")
      .slice(0,60)
      .map(product=>{
        const title=catalogField(product.name,locale), description=catalogField(product.shortDescription,locale);
        return {
        id:product.id,
        title:title.value,
        titleLocale:title.locale,
        category:product.category,categoryLabel:categoryLabel(product.category,locale),
        subtitle:description.value,
        descriptionLocale:description.locale,
        pricePaise:typeof product.unitPricePaise==="number"&&product.unitPricePaise>=100
          ? product.unitPricePaise:null,
        path:"/shop/"+encodeURIComponent(product.slug),
        imageKind:"category_reference_only" as const
      };});
    const curated=new Set<string>(curatedPujaIds);
    const pujas=pujaTopics
      .filter(topic=>curated.has(topic.id))
      .map(topic=>{
        const name=pujaReceiptTopic(topic.id,topic.name,locale);
        return {
        id:topic.id,title:name.name,titleLocale:name.catalogueSpelling?"en":locale,category:topic.category,
        subtitle:topic.description,descriptionLocale:"en",
        pricePaise:pujaOffers[topic.id]?.pricePaise??null,
        path:"/pujas/"+encodeURIComponent(topic.id),
        bookingConfirmed:false as const
      };});
    const reports=manualReports.map(report=>{
      const title=catalogField(report.name,locale), description=catalogField(report.description,locale);
      const checkout=getManualReportCheckout(report.slug);
      const price=checkout ? checkout.amount*100 : manualOffers[report.slug]?.pricePaise??null;
      return {
        id:report.slug,title:title.value,titleLocale:title.locale,category:report.category,
        subtitle:description.value,descriptionLocale:description.locale,
        pricePaise:price,
        path:"/reports/"+encodeURIComponent(report.slug),
        purchaseInApp:false as const
      };
    });
    return ok({shop:shops,pujas,reports,meta:{
      disclaimer:"Catalogues are informational. Displayed prices are published listings, not proof of stock, delivery, service booking or expert availability.",
      checkout:"Secure website only. No in-app payment processing.",
      locale,shopStorageReady:true
    }},{headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow"}});
  }catch(error){return handleApiError(error);}
}
