import type { Metadata } from "next";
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
import { isPublicShopProduct, isOrderableShopProduct, type ShopProduct } from "@/lib/manual-catalogue";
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
  return seo({title:item.name.en+" | Spiritual Catalogue",description:item.shortDescription.en,
    path:"/shop/"+encodeURIComponent(slug),keywords:["Naksharix",item.name.en,item.category,"Spiritual Products"]});
}
export default async function ProductDetails({params}:Props) {
  const {slug}=await params;
  const catalogue=await getShopCatalogue();
  if (!catalogue.storageReady) return <div role="alert" className="mx-auto min-h-[60vh] max-w-3xl px-5 py-20 text-[#412831]">
    <h1 className="font-cinzel text-3xl font-bold">Product details temporarily unavailable</h1>
    <p className="mt-4 leading-7">We cannot verify this item or its current price right now. No order or payment will be taken until the catalogue is available.</p>
    <Link href="/shop" className="mt-6 inline-block font-bold text-[#8e3442] underline">Return to Shop</Link>
  </div>;
  const product=catalogue.products.find(p=>p.slug===slug && isPublicShopProduct(p));
  if (!product) notFound();
  const orderable=isOrderableShopProduct(product);
  const image=imageFor(product);
  const illustrated=!(product.galleryImages?.length) && (image.endsWith("-illustration.svg")||image.endsWith("-placeholder.svg"));
  const canonicalOrigin = canonicalSeoOrigin(env.NEXT_PUBLIC_APP_URL);
  const productUrl = new URL("/shop/" + encodeURIComponent(product.slug), canonicalOrigin).toString();
  const relatedProducts = catalogue.products.filter(item => item.id !== product.id && item.status === "active" && Number.isSafeInteger(item.unitPricePaise) && (item.unitPricePaise ?? 0) > 0)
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
      <Link href="/shop" className="inline-flex items-center gap-2 text-sm font-bold text-[#8e3442]"><ArrowLeft size={16}/> Back to shop</Link>
      <div className="mt-4 grid items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <ProductGallery initialSrc={image} initialAlt={product.imageAlt.en||product.name.en} photos={product.galleryImages||[]} mainImageRights={product.imageRights} itemPhotoVerified={Boolean(discoverySchema)} />
        <div className="rounded-2xl border border-[#d8b372]/35 bg-white p-5 text-[#402a2d] md:p-7">
          <p className="text-sm font-bold uppercase tracking-widest text-[#8e3442]">{product.category} • {product.purpose}</p>
          <h1 className="mt-2 text-2xl font-bold md:text-3xl">{product.name.en}</h1>
          <p className="mt-3 text-sm leading-6 text-[#634e52]">{product.shortDescription.en}</p>
          <div className="mt-7 rounded-xl border border-[#e8c78f]/35 p-4">
            <p className="font-semibold text-[#8e3442]">{orderable?"Product details and secure checkout":"Planned product · Not yet for sale"}</p>
            <p className="mt-2 text-sm leading-7 text-[#67545a]">
              {orderable?"Review the listed price and use the existing cart and secure checkout. Naksharix manages fulfilment.":"Final specifications, exact supplier photos, price and availability are awaiting confirmation. You can browse this item; ordering is disabled."}
            </p>
          </div>
          <p className="mt-5 text-2xl font-bold text-[#762536]">{orderable && product.unitPricePaise
            ? new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(product.unitPricePaise/100)
            : "Price awaiting verification"}</p>
          {merchantItem?<p className="mt-2 text-sm font-semibold text-[#285d40]">In stock · New{merchantItem.brand ? ` · ${merchantItem.brand}` : ""}{merchantItem.mpn ? ` · MPN: ${merchantItem.mpn}` : ""}{merchantItem.gtin ? ` · GTIN: ${merchantItem.gtin}` : ""}</p>:null}
          {orderable?<><p className="mt-2 text-sm leading-6 text-[#67545a]">For orders delivered within India, the listed price covers shipping. Listed selling price includes delivery. International shipping and applicable charges are shown separately before checkout. Review your total before paying securely with Razorpay when checkout is available.</p><div className="mt-5"><AddToCartButton productId={product.id} allowQuantity /></div></>:<div className="mt-5 rounded-lg border border-[#ddc19b] bg-[#fff6e9] p-3 text-sm"><strong>Purchase unavailable</strong><p className="mt-1">No order or payment is accepted for an unverified planned product.</p><Link href="/contact" className="mt-2 inline-block font-semibold underline">Contact product support</Link></div>}
          <ProductShareActions name={product.name.en} productUrl={productUrl} />
          {illustrated?<p className="mt-5 text-xs leading-6 text-[#756267]">
            Image shown is for reference. Confirm product details before ordering.
          </p>:null}
        </div>
      </div>
      <section className="mt-5 rounded-xl border border-[#ddc19b] bg-white p-5"><h2 className="text-lg font-semibold text-[#702d3d]">Product description & specifications</h2><p className="mt-2 text-sm leading-6">{product.longDescription.en}</p><dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2"><div><dt className="font-semibold">Catalogue category</dt><dd>{product.category}</dd></div><div><dt className="font-semibold">SKU</dt><dd>{product.id}</dd></div><div><dt className="font-semibold">Item specifications</dt><dd>{merchantItem?"Review the confirmed description and supplied photographs.":"Final material, size, contents and other applicable specifications await seller confirmation."}</dd></div><div><dt className="font-semibold">Delivery and returns</dt><dd><Link href="/delivery-policy" className="underline">Delivery policy</Link> · <Link href="/refund-policy" className="underline">Refund policy</Link></dd></div></dl></section>
      <div className="mt-6 grid gap-3 md:grid-cols-3">
        {[
          ["Usage and tradition",product.howToUse.en],
          ["Care instructions",product.careNote.en],
          ["Important note",product.disclaimer.en]
        ].map(([title,body])=><section key={title} className="rounded-2xl border border-[#d4ac72]/35 bg-[#fffbf4] p-6 text-[#402a2d]">
          <h2 className="font-cinzel text-xl font-bold text-[#8e3442]">{title}</h2>
          <p className="mt-3 text-sm leading-7 text-[#67545a]">{body}</p>
        </section>)}
      </div>
      {relatedProducts.length ? <section className="mt-9" aria-labelledby="related-shop-heading">
        <h2 id="related-shop-heading" className="font-cinzel text-2xl font-bold text-[#702d3d]">Compare other spiritual products</h2>
        <p className="mt-2 text-sm leading-6 text-[#634e52]">Explore other currently listed items and their prices. Each item is optional, not a required remedy.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {relatedProducts.map(item => <article key={item.id} className="rounded-xl border border-[#ddc19b] bg-white p-5 text-[#402a2d]">
            <h3 className="font-semibold text-lg"><Link href={"/shop/"+encodeURIComponent(item.slug)} className="underline underline-offset-4">{item.name.en}</Link></h3>
            <p className="mt-2 text-sm leading-6">{item.shortDescription.en}</p>
            <p className="mt-3 font-bold text-[#762536]">{new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format((item.unitPricePaise ?? 0)/100)}</p>
          </article>)}
        </div>
      </section> : null}
      <nav className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-[#793746]" aria-label="Shop buying guidance">
        <Link href="/delivery-policy" className="underline underline-offset-4">Delivery policy</Link>
        <Link href="/refund-policy" className="underline underline-offset-4">Refund policy</Link>
        <Link href="/contact" className="underline underline-offset-4">Product support</Link>
      </nav>
      <p className="mt-9 flex items-center gap-3 text-sm text-[#634e52]"><ShieldCheck size={18}/>
        Final item specifications and delivery terms are confirmed before fulfilment.
      </p>
    </div>
  </div>;
}
