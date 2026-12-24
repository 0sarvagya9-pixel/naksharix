import type { Metadata } from "next";
import { Suspense } from "react";
import { EditorialHome } from "@/components/home/editorial-home";
import { ApprovedGalleryHome, GalleryPujaLink } from "@/components/home/approved-gallery-home";
import { getShopCatalogue } from "@/lib/shop/catalogue-store";
import { getPujaRequestState, type PujaRequestState } from "@/lib/puja/request-readiness";
import { seo } from "@/lib/seo";
import { KumbhHomePromotion } from "@/components/puja/kumbh-event-promotion";
import { InteractiveZodiacOrrery } from "@/components/visual/interactive-zodiac-orrery";

export const metadata: Metadata = seo({
  title: "Free Kundli, Horoscope & Vedic Astrology Tools",
  description:
    "Create a free Janam Kundli, understand your Vedic birth chart, explore daily horoscope, Panchang, Guna Milan and traditional astrology tools on Naksharix.",
  path: "/",
  keywords: ["Naksharix", "Kundli", "Panchang", "Horoscope", "Vedic Astrology", "Numerology", "Tarot", "Astrology Consultation"],
});

export const dynamic = "force-dynamic";

async function getFeaturedShopPrices() {
  // Show the exact same admin-managed selling prices as Shop and checkout.
  // If the catalogue fails, display no price rather than a stale seed amount.
  const featuredShopPrices: Record<string, number | null> = {};
  try {
    const shop = await getShopCatalogue();
    // Unavailable storage is not proof that old seed prices are current.
    if (shop.storageReady) for (const product of shop.products) {
      if (["5-mukhi-rudraksha", "dhan-yog-bracelet", "shri-yantra", "rudraksha-mala"].includes(product.id)) {
        featuredShopPrices[product.id] = product.status === "active" ? product.unitPricePaise ?? null : null;
      }
    }
  } catch {
    // Home page remains operational without falsely advertising unavailable prices.
  }
  return featuredShopPrices;
}

async function HomeGalleryPujaLink({ availability }: { availability: Promise<PujaRequestState> }) {
  const puja = await availability;
  return <GalleryPujaLink label={puja.enabled ? "Check Puja availability" : "Puja services · Coming Soon"} />;
}

async function HomeMarketplace({ availability, prices }: {
  availability: Promise<PujaRequestState>;
  prices: ReturnType<typeof getFeaturedShopPrices>;
}) {
  const [puja, featuredShopPrices] = await Promise.all([availability, prices]);
  const availablePujaIds = Object.keys(puja.offers);
  return (
    <>
      {puja.enabled && <KumbhHomePromotion availableIds={availablePujaIds} initialNow={Date.now()} />}
      <div className="nx-approved-retained">
        <EditorialHome featuredShopPrices={featuredShopPrices} pujaEnabled={puja.enabled} availablePujaIds={availablePujaIds} />
      </div>
      <InteractiveZodiacOrrery />
    </>
  );
}

export default function HomePage() {
  const availability = getPujaRequestState();
  const prices = getFeaturedShopPrices();

  return (
    <div className="overflow-hidden bg-[var(--nx-bg)] text-[var(--nx-text)]">
      <ApprovedGalleryHome pujaLink={
        <Suspense fallback={<GalleryPujaLink />}>
          <HomeGalleryPujaLink availability={availability} />
        </Suspense>
      } />
      <Suspense fallback={null}>
        <HomeMarketplace availability={availability} prices={prices} />
      </Suspense>
    </div>
  );
}
