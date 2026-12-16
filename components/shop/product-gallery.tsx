"use client";
import { useEffect, useRef, useState } from "react";
import { ResilientShopPhoto } from "@/components/shop/resilient-shop-photo";
import type { ProductGalleryImage } from "@/lib/manual-catalogue";
import type { Locale } from "@/lib/i18n";
import { storefrontCopy } from "@/lib/shop/storefront-copy";
type GalleryProps={locale?:Locale;productName?:string;initialSrc:string;initialAlt:string;photos:ProductGalleryImage[];mainImageRights?:"OWNED"|"LICENSED"|"SUPPLIER_AUTHORIZED";itemPhotoVerified?:boolean};
export function ProductGallery({locale="en",initialSrc,initialAlt,productName=initialAlt,photos,mainImageRights,itemPhotoVerified=false}:GalleryProps){
 const copy=storefrontCopy[locale];
 const entries=photos.length ? photos.slice(0,8).map((photo,index)=>({src:photo.url,alt:photo.conceptScope==="closed packaging only"?copy.packagingConceptAlt+productName+" ("+(index+1)+")":photo.url.includes("/shop/concept-reference/")?copy.conceptAlt+productName+" ("+(index+1)+")":photo.alt,credit:photo.credit||"",licenseName:photo.licenseName||"",licenseUrl:photo.licenseUrl||"",source:photo.evidenceUrl,imageRights:photo.imageRights,conceptScope:photo.conceptScope})) :
 [{src:initialSrc,alt:initialAlt,credit:"",licenseName:"",licenseUrl:"",source:"",imageRights:mainImageRights,conceptScope:undefined}];
 const [active,setActive]=useState(0),[zoom,setZoom]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{const node=dialog.current;if(zoom&&!node?.open)node?.showModal();else if(!zoom&&node?.open)node.close();},[zoom]);
 const change=(n:number)=>setActive(i=>(i+n+entries.length)%entries.length);
 const chosen=entries[Math.min(active,entries.length-1)];
 const concept=entries.some(entry=>entry.src.includes("/shop/concept-reference/"));
 return <div className="overflow-hidden rounded-2xl border border-[#d3ab76]/45 bg-white p-3">
   <div className="relative overflow-hidden rounded-xl bg-[#fff8ed]">
    <button ref={trigger} type="button" aria-label={copy.enlarge} className="nx-shop-gallery-zoom block w-full cursor-zoom-in" onClick={()=>setZoom(true)}>
     <ResilientShopPhoto locale={locale} src={chosen.src} alt={chosen.alt} width={960} height={760} priority showFallbackLabel
       className="aspect-[4/3] max-h-[520px] w-full object-contain"/>
    </button>{entries.length>1?<><button type="button" onClick={()=>change(-1)} aria-label={copy.previousImage} className="absolute left-2 top-1/2 h-10 w-10 rounded-full border bg-white shadow">‹</button><button type="button" onClick={()=>change(1)} aria-label={copy.nextImage} className="absolute right-2 top-1/2 h-10 w-10 rounded-full border bg-white shadow">›</button></>:null}
   </div>
   <dialog ref={dialog} aria-label={copy.enlargement} onCancel={()=>setZoom(false)} onClose={()=>{setZoom(false);trigger.current?.focus()}} onKeyDown={e=>{if(e.key==="ArrowLeft")change(-1);if(e.key==="ArrowRight")change(1);}} className="m-auto max-h-[90vh] max-w-[92vw] rounded-xl bg-white p-4 text-[#402831] backdrop:bg-black/70"><div className="mb-2 flex items-center justify-between gap-3"><p>{active+1} / {entries.length}</p><button type="button" onClick={()=>setZoom(false)} className="min-h-10 rounded-lg border px-4">{copy.close}</button></div><ResilientShopPhoto locale={locale} src={chosen.src} alt={chosen.alt} width={1400} height={1200} className="max-h-[72vh] w-full object-contain"/>{entries.length>1?<div className="mt-2 flex justify-between"><button type="button" onClick={()=>change(-1)} className="min-h-10 rounded-lg border px-3">{copy.previous}</button><button type="button" onClick={()=>change(1)} className="min-h-10 rounded-lg border px-3">{copy.next}</button></div>:null}</dialog>
   {entries.length>1 ? <div className="mt-3 grid grid-cols-5 gap-2" aria-label={copy.gallery}>
     {entries.map((entry,i)=><button type="button" key={i} onClick={()=>setActive(i)}
       aria-label={copy.showImage+(i+1)} aria-pressed={active===i}
       className={"rounded-xl border-2 p-1 focus-visible:outline-2 focus-visible:outline-[#853045] "+(active===i?"border-[#8e3442]":"border-transparent")}>
       <ResilientShopPhoto locale={locale} src={entry.src} alt={entry.alt} width={200} height={160} className="aspect-[4/3] w-full rounded-lg object-cover"/>
     </button>)}
   </div>:null}
   <p className="mt-3 px-1 text-xs leading-5 text-[#584550]">{chosen.conceptScope==="closed packaging only"?copy.packagingConceptNote:concept?copy.conceptNote:itemPhotoVerified?copy.sellerPhotoNote:copy.galleryReference}</p>
 </div>
}
