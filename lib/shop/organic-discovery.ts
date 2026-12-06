import type { ShopProduct } from "@/lib/manual-catalogue";
import { referencePhotoForProduct, referenceProductPhotos } from "@/lib/shop/real-photo-seeds";
import { matchesExternalPhotoProof } from "@/lib/shop/photo-rights";

/** Only exact-item images with seller-owned/supplier-authorized rights can be
 * represented as product imagery to search engines. Category reference photos,
 * placeholders and generative illustrations are never promoted as the SKU.
 *
 * These checks validate declared metadata, NOT physical authenticity or actual
 * current stock. They do not claim availability, reviews or certifications.
 */
function decodedPath(value: string): string | null {
  try {
    const decoded = decodeURIComponent(value);
    return /[%\\\u0000-\u001f\u007f]/u.test(decoded) ? null : decoded;
  } catch { return null; }
}
function commonsFilename(value: string): string | null {
  try {
    const url = new URL(value);
    if (!["thumb.wikimedia.org", "upload.wikimedia.org"].includes(url.hostname)) return null;
    const path = decodedPath(url.pathname);
    if (!path) return null;
    const match = path.match(/^\/wikipedia\/commons\/(?:thumb\/)?[a-f0-9]\/[a-f0-9]{2}\/([^/]+)(?:\/[^/]+)?$/u);
    return match?.[1].replace(/ /gu, "_") ?? null;
  } catch { return null; }
}
const categoryPhotoUrls = new Set(Object.values(referenceProductPhotos).map(photo => photo.url));
const categoryCommonsNames = new Set(Object.values(referenceProductPhotos).map(photo => commonsFilename(photo.url)).filter(Boolean));
function isCategoryPhoto(value: string): boolean {
  const name = commonsFilename(value);
  return categoryPhotoUrls.has(value) || (name !== null && categoryCommonsNames.has(name));
}
function admissibleEvidence(value: string): boolean {
  try {
    const proof = new URL(value);
    return proof.protocol === "https:" && !proof.username && !proof.password &&
      !proof.port && proof.hostname.includes(".") &&
      !/(?:^|\.)(?:localhost|local|test)$/u.test(proof.hostname);
  } catch { return false; }
}

export function eligibleProductImage(product: ShopProduct, canonicalOrigin: string): string | null {
  const preferred = product.galleryImages?.[0];
  if (preferred?.conceptScope === "closed packaging only") return null;
  const image = preferred?.url || product.imageUrl;
  const samePrimaryPhoto = !preferred || (preferred.url === product.imageUrl
    && (!preferred.imageRights || preferred.imageRights === product.imageRights));
  const rights = preferred?.imageRights || (samePrimaryPhoto ? product.imageRights : undefined);
  const evidence = preferred?.evidenceUrl || (samePrimaryPhoto ? product.imageEvidenceUrl : undefined);
  if (product.status !== "active" || !product.unitPricePaise || !Number.isSafeInteger(product.unitPricePaise)) return null;
  if (rights !== "OWNED" && rights !== "SUPPLIER_AUTHORIZED") return null;
  if (!evidence || !admissibleEvidence(evidence)) return null;
  if (!image || image === referencePhotoForProduct(product.id)?.url || isCategoryPhoto(image)) return null;
  const decoded = decodedPath(image);
  if (!decoded || /(?:placeholder|illustration|fallback|reference)/i.test(decoded) ||
      /(?:^|\/)\.{1,2}(?:\/|$)/u.test(decoded)) return null;
  if (product.id.startsWith("nx-exp-") && (product.galleryImages ?? []).some(photo =>
      photo.conceptScope === "closed packaging only" ||
      /(?:placeholder|illustration|fallback|reference)/i.test(decodedPath(photo.url) ?? "reference") ||
      isCategoryPhoto(photo.url))) return null;
  if (/^https:\/\//i.test(image)) {
    try {
      const url = new URL(image);
      if (url.protocol !== "https:" || url.username || url.password || url.hash || url.port ||
          !matchesExternalPhotoProof(image, evidence, rights)) return null;
      return url.toString();
    } catch { return null; }
  }
  if (image.startsWith("/") && !image.startsWith("//") && !image.includes("\\") &&
    !image.includes("..") && !decoded.startsWith("//") && !/[?#]/u.test(decoded)) {
    try {
      const origin = new URL(canonicalOrigin);
      const url = new URL(image, origin);
      return url.origin === origin.origin ? url.toString() : null;
    } catch { return null; }
  }
  return null;
}

export function productDiscoverySchema(product: ShopProduct, canonicalOrigin: string): Record<string, unknown> | null {
  const image = eligibleProductImage(product, canonicalOrigin);
  if (!image) return null;
  const url = new URL("/shop/" + encodeURIComponent(product.slug), canonicalOrigin).toString();
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name.en,
    description: product.longDescription.en,
    sku: product.id,
    image: [image],
    offers: {
      "@type": "Offer",
      url,
      price: (product.unitPricePaise! / 100).toFixed(2),
      priceCurrency: "INR",
      seller: { "@type": "Organization", name: "Naksharix" }
      // No invented in-stock, condition, rating, GTIN, delivery ETA or test claim.
    }
  };
}
