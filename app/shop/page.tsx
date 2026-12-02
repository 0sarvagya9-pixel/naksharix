import type { Metadata } from "next";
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
  const catalogue = await getShopCatalogue();
  if (!catalogue.storageReady) return <div role="alert" className="mx-auto min-h-[60vh] max-w-3xl px-5 py-20 text-[#412831]">
    <h1 className="font-cinzel text-3xl font-bold">Shop temporarily unavailable</h1>
    <p className="mt-4 text-base leading-7">We cannot verify current catalogue prices right now. Ordering and checkout are paused for your protection. Your saved cart is not erased.</p>
    <Link href="/shop" className="mt-6 inline-block rounded-lg bg-[#8b3343] px-5 py-3 font-bold text-white">Retry Shop</Link>
  </div>;
  const reference=referencePhotoForProduct("rudraksha-mala");
  return <div className="min-h-screen bg-[#fffaf3]">
  <header data-testid="shop-context-header" className="mx-auto flex max-w-[1800px] items-center justify-between gap-4 border-b border-[#e4d5c5] px-4 py-3 sm:px-6"><div><h1 className="text-xl font-bold text-[#702d3d] sm:text-2xl">Naksharix Spiritual Catalogue</h1><p className="mt-1 text-xs text-[#685967]">Browse the catalogue · <Link href="/blog/rudraksha-product-buying-checklist" className="underline">Buying guidance</Link></p></div><div className="hidden w-12 shrink-0 overflow-hidden rounded-lg sm:block"><ResilientShopPhoto src={reference?.url || "/shop/rudraksha-mala-illustration.svg"} alt={reference?.alt || "Illustrative prayer beads"} width={72} height={72} className="aspect-square object-contain"/></div></header>
  <ShopComingSoonContent initialProducts={catalogue.products}/></div>;
}
