import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { isTransientDatabaseError, retryTransientDatabaseRead } from "@/lib/db-transient";
import { publishOwnerStock } from "@/lib/shop/owner-catalogue";
import { isConfirmedDirectProduct, shopProducts, plannedShopProducts, isExpansionProduct, hasConceptReferenceImage, refreshPlannedReferenceGallery, type ShopProduct } from "@/lib/manual-catalogue";
import { eligibleProductImage } from "@/lib/shop/organic-discovery";
import { merchantFeedItem } from "@/lib/shop/merchant-feed.mjs";
import { canonicalSeoOrigin } from "@/lib/seo-origin";
import { env } from "@/lib/env";
import { referencePhotoForProduct } from "@/lib/shop/real-photo-seeds";
function photoFallbackForLegacySeed(product:ShopProduct):ShopProduct {
  if (product.imageUrl !== "/shop/"+product.id+"-illustration.svg" ||
      (product.galleryImages || []).length || product.imageRights) return product;
  const sample=referencePhotoForProduct(product.id);
  return sample ? {...product,imageUrl:sample.url,imageRights:"LICENSED",imageEvidenceUrl:sample.evidenceUrl,
    galleryImages:[sample],imageAlt:{en:sample.alt,hi:sample.alt,hinglish:sample.alt}} : product;
}

export const SHOP_CATALOGUE_ID = "default";

export type ShopCatalogueState = {
  products: ShopProduct[];
  version: number;
  storageReady: boolean;
};

export async function getShopCatalogue(): Promise<ShopCatalogueState> {
  try {
    const snapshot = await retryTransientDatabaseRead(() => prisma.shopCatalogueSnapshot.findUnique({
      where: { id: SHOP_CATALOGUE_ID }
    }));
    if (!snapshot) return { products: shopProducts.concat(plannedShopProducts).map(publishOwnerStock), version: 0, storageReady: true };
    if (!Array.isArray(snapshot.products)) throw new Error("Invalid saved shop catalogue shape");
    return { products: (snapshot.products as unknown as ShopProduct[]).map(photoFallbackForLegacySeed).map(refreshPlannedReferenceGallery)
      .map(publishOwnerStock)
      .map(product => isExpansionProduct(product) && product.status === "active" && !isConfirmedDirectProduct(product) &&
        (hasConceptReferenceImage(product) || !merchantFeedItem(product, canonicalSeoOrigin(env.NEXT_PUBLIC_APP_URL), eligibleProductImage))
        ? {...product, status:"inactive" as const, merchantListing:undefined} : product), version: snapshot.version, storageReady: true };
  } catch (error) {
    // Preserve existing public seed catalogue until the production DB migration is approved.
    // Admin writes fail closed while storage is not provisioned; never fall back to localStorage.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
      return { products: shopProducts, version: 0, storageReady: false };
    }
    // If Neon is unreachable, never sell from potentially outdated seed prices.
    // Public pages can render a clear temporary outage state instead of HTTP 500.
    if (isTransientDatabaseError(error)) {
      return { products: [], version: 0, storageReady: false };
    }
    throw error;
  }
}
