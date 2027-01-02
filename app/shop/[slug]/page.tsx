import type { Metadata } from "next";
import { cookies } from "next/headers";
import { normalizeLocale } from "@/lib/i18n";
import { purposeLabel, storefrontCopy } from "@/lib/shop/storefront-copy";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { AddToCartButton } from "@/components/shop/quote-cart-controls";
import { ProductGallery } from "@/components/shop/product-gallery";
import { ProductShareActions } from "@/components/shop/product-share-actions";
import { productDiscoverySchema, eligibleProductImage } from "@/lib/shop/organic-discovery";
import { merchantFeedItem, merchantProductSchema } from "@/lib/shop/merchant-feed.mjs";
import { JsonLd } from "@/components/seo/json-ld";
import { canonicalSeoOrigin } from "@/lib/seo-origin";
import { env } from "@/lib/env";
import { getShopCatalogue } from "@/lib/shop/catalogue-store";
import { categoryLabel, earlierConceptImages, isPublicShopProduct, isOrderableShopProduct, type ShopProduct } from "@/lib/manual-catalogue";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";
function imageFor(item: ShopProduct) {
  const image = (item.imageUrl || "").trim();
  if (image.startsWith("/") && !image.startsWith("//") && !image.includes("\\")) return image;
  if (/^https:\/\//.test(image) && item.imageRights &&
      /^https:\/\//.test(item.imageEvidenceUrl || "")) return image;
  return "/shop/combo-placeholder.svg";
}
async function productBySlug(slug:string) {
  const data=await getShopCatalogue();
  return data.storageReady?data.products.find(p=>p.slug===slug && isPublicShopProduct(p)):undefined;
}
export async function generateMetadata({params}:Props):Promise<Metadata> {
  const {slug}=await params;
  const item=await productBySlug(slug);
  if (!item) return { title:"Product unavailable", robots:{index:false,follow:false} };
  if(!isOrderableShopProduct(item))return {title:item.name.en+" | Planned catalogue",description:item.shortDescription.en,robots:{index:false,follow:true}};
  const price = new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format((item.unitPricePaise ?? 0)/100);
  return {...seo({title:item.name.en+" | Spiritual Catalogue",description:item.name.en+" at "+price+". "+item.longDescription.en,
    path:"/shop/"+encodeURIComponent(slug),keywords:["Naksharix",item.name.en,item.category,"Spiritual Products"]}),robots:{index:true,follow:true}};
}
export default async function ProductDetails({params}:Props) {
  const {slug}=await params;
  const [catalogue,cookieStore]=await Promise.all([getShopCatalogue(),cookies()]);
  const locale=normalizeLocale(cookieStore.get("naksharix-language")?.value),copy=storefrontCopy[locale];
  if (!catalogue.storageReady) return <div role="alert" className="mx-auto min-h-[60vh] max-w-3xl px-5 py-20 text-[#412831]">
    <h1 className="font-cinzel text-3xl font-bold">{copy.detailOutage}</h1>
    <p className="mt-4 leading-7">{copy.detailOutageNote}</p>
    <Link href="/shop" className="mt-6 inline-block font-bold text-[#8e3442] underline">{copy.returnShop}</Link>
  </div>;
  const product=catalogue.products.find(p=>p.slug===slug && isPublicShopProduct(p));
  if (!product) notFound();
  const orderable=isOrderableShopProduct(product);
  const name=product.name[locale]||product.name.en;
  const image=imageFor(product);
  const earlierConcepts = earlierConceptImages(product);
  const illustrated=!(product.galleryImages?.length) && (image.endsWith("-illustration.svg")||image.endsWith("-placeholder.svg"));
  const canonicalOrigin = canonicalSeoOrigin(env.NEXT_PUBLIC_APP_URL);
  const productUrl = new URL("/shop/" + encodeURIComponent(product.slug), canonicalOrigin).toString();
  const relatedProducts = catalogue.products.filter(item => item.id !== product.id && isOrderableShopProduct(item))
    .sort((a,b) => Number(b.category === product.category) - Number(a.category === product.category)).slice(0,3);
  const discoverySchema = productDiscoverySchema(product, canonicalOrigin);
  const merchantItem = merchantFeedItem(product, canonicalOrigin, eligibleProductImage);
  const publicSchema = orderable ? (merchantItem ? merchantProductSchema(merchantItem) : discoverySchema) : null;
  const breadcrumbSchema = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: canonicalOrigin },
      { "@type": "ListItem", position: 2, name: "Shop", item: canonicalOrigin + "/shop" },
      { "@type": "ListItem", position: 3, name: product.name.en, item: productUrl }
    ]
  };
  return <div className="star-field min-h-screen bg-[#fffaf3] pb-20">
    <JsonLd id={`shop-breadcrumb-${slug}`} data={breadcrumbSchema} />
    {publicSchema ? <JsonLd id={`shop-product-${slug}`} data={publicSchema} /> : null}
    <div className="mx-auto max-w-[1500px] px-4 py-5 lg:px-8">
      <Link href="/shop" className="inline-flex items-center gap-2 text-sm font-bold text-[#8e3442]"><ArrowLeft size={16}/> {copy.backShop}</Link>
      <div className="mt-4 grid items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div>
          <ProductGallery locale={locale} productName={name} initialSrc={image} initialAlt={product.imageAlt[locale]||name} photos={product.galleryImages||[]} mainImageRights={product.imageRights} itemPhotoVerified={Boolean(discoverySchema)} />
          {earlierConcepts.length > 0 && <details className="mt-3 rounded-xl border border-[#d8b372]/35 bg-white px-4 py-3 text-sm text-[#402a2d]">
            <summary className="cursor-pointer font-semibold">{copy.earlierConcepts}</summary>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
              {earlierConcepts.map((url, index) => <li key={url}>
                <a className="text-[#8e3442] underline" href={url}>{copy.showImage}{index + 1}</a>
              </li>)}
            </ul>
          </details>}
        </div>
        <div className="rounded-2xl border border-[#d8b372]/35 bg-white p-5 text-[#402a2d] md:p-7">
          <p className="text-sm font-bold uppercase tracking-widest text-[#8e3442]">{categoryLabel(product.category,locale)} • {purposeLabel(product.purpose,locale)}</p>
          <h1 className="mt-2 text-2xl font-bold md:text-3xl">{name}</h1>
          <p className="mt-3 text-sm leading-6 text-[#634e52]">{product.shortDescription[locale]||product.shortDescription.en}</p>
          <div className="mt-7 rounded-xl border border-[#e8c78f]/35 p-4">
            <p className="font-semibold text-[#8e3442]">{orderable?copy.secureDetails:copy.plannedTitle}</p>
            <p className="mt-2 text-sm leading-7 text-[#67545a]">
              {orderable?copy.secureNote:copy.plannedNote}
            </p>
          </div>
          <p data-unit-price={orderable?product.unitPricePaise:undefined} className="mt-5 text-2xl font-bold text-[#762536]">{orderable && product.unitPricePaise
            ? new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(product.unitPricePaise/100)
            : copy.verifiedPricePending}</p>
          {merchantItem?<p className="mt-2 text-sm font-semibold text-[#285d40]">{copy.stockNew}{merchantItem.brand ? ` · ${merchantItem.brand}` : ""}{merchantItem.mpn ? ` · MPN: ${merchantItem.mpn}` : ""}{merchantItem.gtin ? ` · GTIN: ${merchantItem.gtin}` : ""}</p>:orderable?<p className="mt-2 text-sm font-semibold text-[#285d40]">{copy.inStock}</p>:null}
          {orderable?<><p className="mt-2 text-sm leading-6 text-[#67545a]">{copy.checkoutNote}</p><div className="mt-5"><AddToCartButton productId={product.id} allowQuantity /></div></>:<div className="mt-5 rounded-lg border border-[#ddc19b] bg-[#fff6e9] p-3 text-sm"><strong>{copy.purchaseUnavailable}</strong><p className="mt-1">{copy.noUnverifiedOrder}</p><Link href="/contact" className="mt-2 inline-block font-semibold underline">{copy.contactSupport}</Link></div>}
          <ProductShareActions locale={locale} name={name} productUrl={productUrl} />
          {illustrated?<p className="mt-5 text-xs leading-6 text-[#756267]">
            {copy.illustrated}
          </p>:null}
        </div>
      </div>
      <section className="mt-5 rounded-xl border border-[#ddc19b] bg-white p-5"><h2 className="text-lg font-semibold text-[#702d3d]">{copy.description}</h2><p className="mt-2 text-sm leading-6">{product.longDescription[locale]||product.longDescription.en}</p><dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2"><div><dt className="font-semibold">{copy.category}</dt><dd>{categoryLabel(product.category,locale)}</dd></div><div><dt className="font-semibold">SKU</dt><dd>{product.id}</dd></div><div><dt className="font-semibold">{copy.specifications}</dt><dd>{merchantItem?copy.confirmedSpec:copy.pendingSpec}</dd></div><div><dt className="font-semibold">{copy.deliveryReturns}</dt><dd><Link href="/delivery-policy" className="underline">{copy.delivery}</Link> · <Link href="/refund-policy" className="underline">{copy.refund}</Link></dd></div></dl></section>
      <div className="mt-6 grid gap-3 md:grid-cols-3">
        {[
          [copy.usage,product.howToUse[locale]||product.howToUse.en],
          [copy.care,product.careNote[locale]||product.careNote.en],
          [copy.important,product.disclaimer[locale]||product.disclaimer.en]
        ].map(([title,body])=><section key={title} className="rounded-2xl border border-[#d4ac72]/35 bg-[#fffbf4] p-6 text-[#402a2d]">
          <h2 className="font-cinzel text-xl font-bold text-[#8e3442]">{title}</h2>
          <p className="mt-3 text-sm leading-7 text-[#67545a]">{body}</p>
        </section>)}
      </div>
      {relatedProducts.length ? <section className="mt-9" aria-labelledby="related-shop-heading">
        <h2 id="related-shop-heading" className="font-cinzel text-2xl font-bold text-[#702d3d]">{copy.compare}</h2>
        <p className="mt-2 text-sm leading-6 text-[#634e52]">{copy.compareNote}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {relatedProducts.map(item => <article key={item.id} className="rounded-xl border border-[#ddc19b] bg-white p-5 text-[#402a2d]">
            <h3 className="font-semibold text-lg"><Link href={"/shop/"+encodeURIComponent(item.slug)} className="underline underline-offset-4">{item.name[locale]||item.name.en}</Link></h3>
            <p className="mt-2 text-sm leading-6">{item.shortDescription[locale]||item.shortDescription.en}</p>
            <p className="mt-3 font-bold text-[#762536]">{new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format((item.unitPricePaise ?? 0)/100)}</p>
          </article>)}
        </div>
      </section> : null}
      <nav className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-[#793746]" aria-label={copy.guidance}>
        <Link href="/delivery-policy" className="underline underline-offset-4">{copy.delivery}</Link>
        <Link href="/refund-policy" className="underline underline-offset-4">{copy.refund}</Link>
        <Link href="/contact" className="underline underline-offset-4">{copy.support}</Link>
      </nav>
      <p className="mt-9 flex items-center gap-3 text-sm text-[#634e52]"><ShieldCheck size={18}/>
        {copy.fulfilment}
      </p>
    </div>
  </div>;
}
