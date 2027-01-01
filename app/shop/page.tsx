import { requestPublicCopy } from "@/lib/localization/request-public-copy";
import { translateDisplayRecord } from "@/lib/localization/public-copy";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { normalizeLocale } from "@/lib/i18n";
import { storefrontCopy } from "@/lib/shop/storefront-copy";
import Link from "next/link";
import { ShopComingSoonContent } from "@/components/shop-coming-soon-content";
import { ResilientShopPhoto } from "@/components/shop/resilient-shop-photo";
import { getShopCatalogue } from "@/lib/shop/catalogue-store";
import { referencePhotoForProduct } from "@/lib/shop/real-photo-seeds";
import { seo } from "@/lib/seo";

export const metadata: Metadata = {
  ...seo({
    title: "Spiritual Shop Online | Rudraksha, Yantra, Mala & Bracelets",
    description: "Browse Rudraksha beads, malas, yantras and spiritual bracelets at Naksharix. Compare listed prices, product details and delivery terms before secure online checkout.",
    path: "/shop",
    keywords: ["Spiritual Catalogue", "Rudraksha", "Yantra", "Mala", "Astrology Remedy Items"]
  }),
  robots: { index: true, follow: true }
};

export const dynamic = "force-dynamic";

export default async function ShopPage() {
  const [catalogue, cookieStore, regional] = await Promise.all([
    getShopCatalogue(), cookies(), requestPublicCopy()
  ]);
  const locale = normalizeLocale(cookieStore.get("naksharix-language")?.value);
  const copy = regional.preview
    ? translateDisplayRecord(storefrontCopy.en, regional.tx)
    : storefrontCopy[locale];
  if (!catalogue.storageReady) return <div role="alert" className="mx-auto min-h-[60vh] max-w-3xl px-5 py-20 text-[#412831]">
    <h1 className="font-cinzel text-3xl font-bold">{copy.shopOutage}</h1>
    <p className="mt-4 text-base leading-7">{copy.shopOutageNote}</p>
    <Link href="/shop" className="mt-6 inline-block rounded-lg bg-[#8b3343] px-5 py-3 font-bold text-white">{copy.retry}</Link>
  </div>;
  const reference=referencePhotoForProduct("rudraksha-mala");
  return <div className="min-h-screen bg-[#fffaf3]">
  <header data-testid="shop-context-header" className="mx-auto flex max-w-[1800px] items-center justify-between gap-4 border-b border-[#e4d5c5] px-4 py-3 sm:px-6"><div><h1 className="text-xl font-bold text-[#702d3d] sm:text-2xl">{copy.title}</h1><p className="mt-1 text-xs text-[#685967]">{copy.browse} · <Link href="/blog/rudraksha-product-buying-checklist" className="underline">{copy.buying}</Link></p></div><div className="hidden w-12 shrink-0 overflow-hidden rounded-lg sm:block"><ResilientShopPhoto locale={locale} src={reference?.url || "/shop/rudraksha-mala-illustration.svg"} alt={reference?.alt || "Illustrative prayer beads"} width={72} height={72} className="aspect-square object-contain"/></div></header>
  <ShopComingSoonContent initialProducts={catalogue.products}/>
  <section className="mx-auto max-w-5xl px-5 pb-10 text-[#392f35]" lang={locale === "hi" ? "hi" : "en"}>
    <h2 className="text-xl font-bold">{locale === "hi" ? "ऑर्डर से पहले क्या जाँचें?" : "How to compare two items before ordering"}</h2>
    <p className="mt-2 leading-7">{locale === "hi" ? "उत्पाद में लिखी सामग्री, आकार, मात्रा और उपलब्धता देखें। यदि चित्र उदाहरण के लिए है, तो उससे वास्तविक आकार या प्रामाणिकता तय न करें। भुगतान से पहले पूरा शुल्क और पते पर डिलीवरी की पुष्टि करें।" : "Compare the listed material, measurements, quantity and availability. A reference photo cannot establish the actual size or authenticity of an item. Confirm delivery to your address and the final amount before payment."}</p>
    <div className="mt-4 flex flex-wrap gap-5 font-semibold underline">
      <Link href="/delivery-policy">{locale === "hi" ? "डिलीवरी" : "Delivery terms"}</Link>
      <Link href="/refund-policy">{locale === "hi" ? "रिफ़ंड" : "Refund terms"}</Link>
      <Link href="/contact">{locale === "hi" ? "उत्पाद के बारे में पूछें" : "Ask about an item"}</Link>
    </div>
  </section></div>;
}
