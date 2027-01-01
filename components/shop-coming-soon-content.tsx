"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {ResilientShopPhoto} from "@/components/shop/resilient-shop-photo";
import {Search,Heart,SlidersHorizontal,ShoppingBag} from "lucide-react";
import {AddToCartButton} from "@/components/shop/quote-cart-controls";
import { usePublicCopy } from "@/components/localized-public-copy";
import { translateDisplayRecord } from "@/lib/localization/public-copy-formatter";
import {useLanguage} from "@/components/language-provider";
import {purposeLabel,storefrontCopy} from "@/lib/shop/storefront-copy";
import {categoryLabel,shopCategories,isPublicShopProduct,isOrderableShopProduct,type ShopProduct} from "@/lib/manual-catalogue";
const SAVED_KEY="naksharix-shop-saved-v1",PAGE_SIZE=24;
const money=(paise:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(paise/100);
export function ShopComingSoonContent({initialProducts}:{initialProducts:ShopProduct[]}){
 const { locale, preview, previewEnabled } = useLanguage();
 const { tx } = usePublicCopy();
 const draftDisplay = Boolean(previewEnabled && preview);
 const labels = draftDisplay ? translateDisplayRecord(shopLabels("en"), tx) : shopLabels(locale);
 const label = draftDisplay ? translateDisplayRecord(storefrontCopy.en, tx) : storefrontCopy[locale];
 const [hydrated,setHydrated]=useState(false);
 const [query,setQuery]=useState(""),[category,setCategory]=useState("all"),[purpose,setPurpose]=useState("all"),[price,setPrice]=useState("all"),[availability,setAvailability]=useState("all"),[sort,setSort]=useState("default"),[page,setPage]=useState(1),[saved,setSaved]=useState<string[]>([]),[savedOnly,setSavedOnly]=useState(false),[mobileFilters,setMobileFilters]=useState(false);
 useEffect(()=>{try{const v=JSON.parse(localStorage.getItem(SAVED_KEY)||"[]");if(Array.isArray(v))setSaved(v.filter(x=>typeof x==="string").slice(0,200));}catch{}finally{setHydrated(true);}},[]);
 function toggleSaved(id:string){const next=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id];setSaved(next);try{localStorage.setItem(SAVED_KEY,JSON.stringify(next));}catch{}}
 const all=useMemo(()=>initialProducts.filter(isPublicShopProduct),[initialProducts]);
 const counts=useMemo(()=>new Map<string,number>(shopCategories.map(c=>[c.key,all.filter(p=>p.category===c.key).length])),[all]);
 const purposes=useMemo(()=>Array.from(new Set(all.map(p=>p.purpose))).sort(),[all]);
 const filtered=useMemo(()=>{
  const terms=query.trim().normalize("NFKC").toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return all.filter(p=>{const orderable=isOrderableShopProduct(p),hay=[...Object.values(p.name),...Object.values(p.shortDescription),p.category,categoryLabel(p.category,locale),p.purpose,purposeLabel(p.purpose,locale),...(draftDisplay?[tx(p.name.en),tx(p.shortDescription.en),tx(categoryLabel(p.category,"en")),tx(p.purpose)]:[]),...p.tags].join(" ").normalize("NFKC").toLocaleLowerCase(),value=p.unitPricePaise??0;
   return terms.every(term=>hay.includes(term))&&(category==="all"||p.category===category)&&(purpose==="all"||p.purpose===purpose)&&(!savedOnly||saved.includes(p.id))&&(availability==="all"||(availability==="available"?orderable:!orderable))&&(price==="all"||orderable&&(price==="under500"?value<50000:price==="500to1000"?value>=50000&&value<=100000:value>100000));
  }).sort((a,b)=>Number(isOrderableShopProduct(b))-Number(isOrderableShopProduct(a))||(sort==="priceAsc"?(a.unitPricePaise??0)-(b.unitPricePaise??0):sort==="priceDesc"?(b.unitPricePaise??0)-(a.unitPricePaise??0):sort==="name"?a.name[locale].localeCompare(b.name[locale]):0));
 },[all,query,category,purpose,price,availability,sort,savedOnly,saved,locale,draftDisplay,tx]);
 const orderableCount=filtered.filter(isOrderableShopProduct).length;
 const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE)),current=Math.min(page,pages),visible=filtered.slice((current-1)*PAGE_SIZE,current*PAGE_SIZE);
 const reset=()=>{setQuery("");setCategory("all");setPurpose("all");setPrice("all");setAvailability("all");setSort("default");setSavedOnly(false);setPage(1);};
 const choose=(fn:(v:string)=>void,v:string)=>{fn(v);setPage(1);};
 const filterPanel=<div className="space-y-4 text-sm">
 <div className="flex items-center justify-between gap-1"><h2 className="font-bold">{label.filters}</h2><button type="button" onClick={reset} className="text-xs font-semibold text-[#822c40] underline">{labels.reset}</button></div>
 <fieldset className="space-y-1.5 border-t border-[#e5d5c4] pt-3"><legend className="font-semibold">{labels.categoryLabel}</legend>
 {[{key:"all",label:labels.allCategories,count:all.length},...shopCategories.filter(c=>(counts.get(c.key)??0)>0).map(c=>({key:c.key,label:draftDisplay?tx(c.en):c[locale],count:counts.get(c.key)??0}))].map(c=><label key={c.key} className="flex min-h-7 cursor-pointer items-center gap-2"><input type="radio" name="shop-category" checked={category===c.key} onChange={()=>choose(setCategory,c.key)} className="accent-[#822c40]"/><span className="flex-1">{c.label}</span><span className="text-xs text-[#685967]">{c.count}</span></label>)}
 </fieldset>
 <fieldset className="space-y-1.5 border-t border-[#e5d5c4] pt-3"><legend className="font-semibold">{label.price}</legend>{[["all",label.all],["under500",label.under500],["500to1000","₹500 – ₹1,000"],["over1000",label.over1000]].map(([v,t])=><label key={v} className="flex min-h-7 items-center gap-2"><input type="radio" name="shop-price" checked={price===v} onChange={()=>choose(setPrice,v)} className="accent-[#822c40]"/>{t}</label>)}</fieldset>
 <label className="block border-t border-[#e5d5c4] pt-3 font-semibold">{label.purpose}<select value={purpose} onChange={e=>choose(setPurpose,e.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[#d8c6b7] bg-white px-2 font-normal"><option value="all">{label.all}</option>{purposes.map(p=><option key={p} value={p}>{draftDisplay?tx(p):purposeLabel(p,locale)}</option>)}</select></label>
 <label className="block border-t border-[#e5d5c4] pt-3 font-semibold">{label.availability}<select value={availability} onChange={e=>choose(setAvailability,e.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[#d8c6b7] bg-white px-2 font-normal"><option value="all">{label.all}</option><option value="available">{label.orderable}</option><option value="planned">{label.planned}</option></select></label>
 <label className="flex min-h-10 items-center gap-2 border-t border-[#e5d5c4] pt-3"><input type="checkbox" checked={savedOnly} onChange={e=>{setSavedOnly(e.target.checked);setPage(1)}} className="accent-[#822c40]"/>{label.saved}</label></div>;
 return <section data-shop-ready={hydrated?"true":"false"} aria-busy={!hydrated} className="nx-compact-shop mx-auto max-w-[1800px] px-3 pb-14 pt-4 text-[#342331] sm:px-5 lg:px-6">
 <div id="catalogue" className="flex flex-wrap items-center gap-2 rounded-xl border border-[#dfcbbb] bg-white p-2">
 <div className="relative min-w-[160px] flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#80636e]"/><input aria-label={labels.searchPlaceholder} disabled={!hydrated} value={query} onChange={e=>choose(setQuery,e.target.value)} onInput={e=>choose(setQuery,e.currentTarget.value)} placeholder={labels.searchPlaceholder} className="h-10 w-full rounded-lg border border-[#e1d5c9] bg-white pl-10 pr-3 text-sm focus-visible:outline-[#822c40]"/></div>
 <select disabled={!hydrated} aria-label={labels.categoryLabel} value={category} onChange={e=>choose(setCategory,e.target.value)} className="h-10 max-w-[45%] rounded-lg border border-[#e1d5c9] bg-white px-2 text-sm"><option value="all">{labels.allCategories}</option>{shopCategories.filter(c=>(counts.get(c.key)??0)>0).map(c=><option key={c.key} value={c.key}>{draftDisplay?tx(c.en):c[locale]}</option>)}</select>
 <button type="button" disabled={!hydrated} onClick={()=>setMobileFilters(v=>!v)} aria-expanded={mobileFilters} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#e1d5c9] px-3 text-sm lg:hidden"><SlidersHorizontal size={17}/>{label.filters}</button>
 <Link href="/cart" className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#822c40] px-3 text-sm font-semibold text-white"><ShoppingBag size={17}/>{label.cart}</Link></div>
 <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:gap-4">
 <aside className={(mobileFilters?"block ":"hidden ")+"shrink-0 rounded-xl border border-[#dfcbbb] bg-[#fffaf4] p-3 lg:block lg:w-[210px]"} aria-label={label.filters}><button type="button" onClick={()=>setMobileFilters(false)} className="mb-3 h-10 w-full rounded-lg border lg:hidden">{label.closeFilters}</button>{filterPanel}</aside>
 <div className="min-w-0 flex-1"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="text-xs leading-5 text-[#685967]" role="status" data-testid="filtered-availability">
   <span className="font-semibold">{filtered.length} {label.products}</span>
   <span className="mx-1">·</span>{orderableCount} {label.orderable}
   <span className="mx-1">·</span>{filtered.length-orderableCount} {label.planned}
   <span className="block">{label.referenceNote}</span>
 </p><label className="flex items-center gap-2 text-xs">{label.sort}<select aria-label={label.sort} value={sort} onChange={e=>choose(setSort,e.target.value)} className="h-9 rounded-lg border border-[#e1d5c9] bg-white px-2"><option value="default">{label.defaultSort}</option><option value="priceAsc">{label.lowHigh}</option><option value="priceDesc">{label.highLow}</option><option value="name">{label.nameSort}</option></select></label></div>
 <div data-testid="compact-shop-grid" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
 {visible.map(product=>{const visual=safeProductVisual(product),packaging=product.galleryImages?.find(photo=>photo.url===visual)?.conceptScope==="closed packaging only",orderable=isOrderableShopProduct(product),href="/shop/"+encodeURIComponent(product.slug),name=draftDisplay?tx(product.name.en):product.name[locale]||product.name.en;return <article data-product-id={product.id} key={product.id} className="nx-compact-product-card flex min-w-0 flex-col rounded-xl border border-[#e1d3c4] bg-white p-2 shadow-sm">
 <div className="relative overflow-hidden rounded-lg bg-[#f9f3ea]"><Link href={href} aria-label={name} className="block"><ResilientShopPhoto locale={locale} src={visual} alt={packaging?label.packagingConceptAlt+name:visual.includes("/shop/concept-reference/")?label.conceptAlt+name:product.galleryImages?.[0]?.alt||product.imageAlt[locale]||name} width={400} height={400} showFallbackLabel className="aspect-square w-full object-contain"/></Link>{packaging||visual.includes("/shop/concept-reference/")?<span className="pointer-events-none absolute bottom-1 left-1 rounded bg-white/95 px-1 py-0.5 text-[10px] font-semibold text-[#58343f]">{packaging?label.packagingConcept:label.aiReference}</span>:null}<button type="button" aria-label={(saved.includes(product.id)?label.removeSaved:label.save)+name} aria-pressed={saved.includes(product.id)} onClick={()=>toggleSaved(product.id)} className="absolute right-1.5 top-1.5 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e6d3c3] bg-white text-[#822c40] focus-visible:outline-[#822c40]"><Heart size={16} fill={saved.includes(product.id)?"currentColor":"none"}/></button></div>
 <h2 className="mt-2 min-h-[42px] text-sm font-semibold leading-5 text-[#352632]"><Link href={href} className="line-clamp-2 hover:underline" title={name}>{name}</Link></h2><div className="mt-auto pt-1"><p className={orderable?"text-lg font-extrabold text-[#40232e]":"text-xs font-semibold text-[#72565b]"}>{orderable?money(product.unitPricePaise!):label.pricePending}</p>{orderable?<div className="mt-2"><AddToCartButton productId={product.id} compact/></div>:<Link href={href} className="mt-2 flex min-h-10 items-center justify-center rounded-lg border border-[#cbaea5] bg-[#fff8ef] px-1 text-center text-xs font-semibold text-[#822c40]">{label.details} · {label.plannedShort}</Link>}</div></article>})}</div>
 {!visible.length?<div className="rounded-xl border bg-white p-8 text-center"><p>{labels.noResults}</p><button type="button" onClick={reset} className="mt-4 font-semibold underline">{labels.reset}</button></div>:null}
 {pages>1?<nav aria-label={label.pages} className="mt-5 flex flex-wrap items-center justify-center gap-2"><button type="button" disabled={current===1} onClick={()=>setPage(current-1)} className="min-h-10 rounded-lg border bg-white px-3 disabled:opacity-40">{label.previous}</button><span className="text-sm">{current} / {pages}</span><button type="button" disabled={current===pages} onClick={()=>setPage(current+1)} className="min-h-10 rounded-lg border bg-white px-3 disabled:opacity-40">{label.next}</button></nav>:null}
 <div id="shop-information" className="mt-5 rounded-xl border border-[#e1d3c4] bg-white p-4 text-xs leading-6"><p>{label.totalNote}</p><p>{labels.footerNote}</p><div className="mt-2 flex flex-wrap gap-4 font-semibold text-[#822c40]"><Link href="/delivery-policy">{label.delivery}</Link><Link href="/refund-policy">{label.refund}</Link><Link href="/contact">{label.support}</Link></div></div></div></div></section>;
}
function safeProductVisual(product: ShopProduct): string {
  const gallery = product.galleryImages?.[0];
  if (gallery && /^https:\/\//i.test(gallery.url) && /^https:\/\//i.test(gallery.evidenceUrl) && gallery.imageRights) return gallery.url;
  if (gallery?.url.startsWith("/") && !gallery.url.startsWith("//") && !gallery.url.includes("\\")) return gallery.url;
  const source = product.imageUrl.trim();
  if (source.startsWith("/") && !source.startsWith("//") && !source.includes("\\")) return source;
  if (/^https:\/\//i.test(source) &&
      product.imageRights && /^https:\/\//i.test(product.imageEvidenceUrl || "")) {
    return source;
  }
  return "/shop/combo-placeholder.svg";
}


function shopLabels(locale: "en" | "hi" | "hinglish") {
  if (locale === "hi") return {
    eyebrow: "Spiritual Catalogue",
    title: "Naksharix आध्यात्मिक कैटलॉग",
    subtitle: "रुद्राक्ष, ब्रेसलेट, यंत्र, माला और symbolic remedy items की देखें, कार्ट में जोड़ें और सुरक्षित चेकआउट से ऑर्डर करें।",
    explore: "कैटलॉग देखें", contact: "उत्पाद सहायता", safetyTitle: "जानकारी पहले, बिक्री बाद में", safetyCopy: "यह एक वास्तविक informational catalogue है। खरीद, stock, authenticity और fulfilment की पुष्टि support द्वारा अलग से की जाती है।", safetyItems: ["Add to cart", "Price confirmation", "Faith-based items", "No guaranteed outcomes"],
    searchPlaceholder: "उत्पाद खोजें...", categoryLabel: "श्रेणी", allCategories: "सभी श्रेणियाँ", details: "विवरण और उपयोग", howToUse: "कैसे उपयोग करें", care: "देखभाल", askAvailability: "उत्पाद सहायता", noResults: "इस filter में कोई catalogue item नहीं मिला।", reset: "Filter reset करें", footerNote: "ये items आस्था और चिंतन के सहायक साधन हैं। चिकित्सा, कानूनी, वित्तीय या पेशेवर सलाह का विकल्प नहीं हैं और किसी परिणाम की गारंटी नहीं देते।"
  };
  if (locale === "hinglish") return {
    eyebrow: "Spiritual Catalogue", title: "Naksharix Spiritual Catalogue", subtitle: "Rudraksha, bracelets, yantras aur mala kharidein. Cart mein add karein aur secure checkout se order karein.", explore: "Explore Catalogue", contact: "Product support", safetyTitle: "Information first, sale only after confirmation", safetyCopy: "Yeh real informational catalogue hai. Purchase, stock, authenticity aur fulfilment support se separately confirm hota hai.", safetyItems: ["Add to cart", "Price confirmation", "Faith-based items", "No guaranteed outcomes"], searchPlaceholder: "Search products...", categoryLabel: "Category", allCategories: "All categories", details: "Details and use", howToUse: "How to use", care: "Care", askAvailability: "Product support", noResults: "Is filter me koi catalogue item nahi mila.", reset: "Reset Filters", footerNote: "Ye items faith aur reflection support ke liye hain. Medical, legal, financial ya professional advice ka replacement nahi hain aur kisi result ki guarantee nahi dete."
  };
  return {
    eyebrow: "Spiritual Catalogue", title: "Naksharix Spiritual Catalogue", subtitle: "Shop Rudraksha, Yantras, Malas and spiritual accessories. Add to cart and checkout securely.", explore: "Explore Catalogue", contact: "Product support", safetyTitle: "Information first, sale only after confirmation", safetyCopy: "Your order, payment and shipping updates are available in My Orders.", safetyItems: ["Add to cart", "Price confirmation", "Faith-based items", "No guaranteed outcomes"], searchPlaceholder: "Search products...", categoryLabel: "Category", allCategories: "All categories", details: "Details and use", howToUse: "How to use", care: "Care", askAvailability: "Product support", noResults: "No catalogue items match these filters.", reset: "Reset Filters", footerNote: "These items are faith-based aids for reflection. They do not replace medical, legal, financial, or professional advice and do not guarantee outcomes."
  };
}
