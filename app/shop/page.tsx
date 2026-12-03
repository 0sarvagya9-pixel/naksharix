import {requestPublicCopy} from "@/lib/localization/request-public-copy";
import type { Metadata } from "next";
import Link from "next/link";
import { ShopComingSoonContent } from "@/components/shop-coming-soon-content";
import { EditorialServiceBanner } from "@/components/home/editorial-service-banner";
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
  const {tx}=await requestPublicCopy();
  const catalogue = await getShopCatalogue();
  if (!catalogue.storageReady) return <div role="alert" className="mx-auto min-h-[60vh] max-w-3xl px-5 py-20 text-[#412831]">
    <h1 className="font-cinzel text-3xl font-bold">{tx("Shop temporarily unavailable")}</h1>
    <p className="mt-4 text-base leading-7">{tx("We cannot verify current catalogue prices right now. Ordering and checkout are paused for your protection. Your saved cart is not erased.")}</p>
    <Link href="/shop" className="mt-6 inline-block rounded-lg bg-[#8b3343] px-5 py-3 font-bold text-white">{tx("Retry Shop")}</Link>
  </div>;
  return <><EditorialServiceBanner eyebrow={tx("HOME / SPIRITUAL CATALOGUE")}
    headline={tx("Spiritual Shop")}
    caption={tx("Shop Rudraksha, Yantras and spiritual essentials. Browse products, add to cart and checkout securely.")}
    image={referencePhotoForProduct("rudraksha-mala")?.url || "/shop/rudraksha-mala-illustration.svg"} imageAlt={tx("Licensed representative Rudraksha prayer bead photograph")}
    link="/cart" linkLabel={tx("View your cart")} />
    <div className="mx-auto max-w-7xl px-5 py-3 text-sm text-[#634650]">
      {tx("Buying natural beads or accessories?")} <Link href="/blog/rudraksha-product-buying-checklist" className="font-semibold underline underline-offset-4">{tx("Read the free product-identification, evidence and delivery checklist")}</Link> {tx("before choosing.")}
    </div>
    <ShopComingSoonContent initialProducts={catalogue.products} /></>;
}
