/** Actual original catalogue, shared image predicate, Merchant and admin readiness.
 * Read-only synthetic fixtures; no stock, provider, production or image-generation writes.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { sourceLoader } from "./qa-browser-module-loader.mjs";
const origin="https://www.naksharix.com",load=sourceLoader({});
const {shopProducts,plannedShopProducts,isOrderableShopProduct}=load("lib/manual-catalogue.ts");
const {referenceProductPhotos}=load("lib/shop/real-photo-seeds.ts");
const {eligibleProductImage,productDiscoverySchema}=load("lib/shop/organic-discovery.ts");
const {merchantFeedItem}=load("lib/shop/merchant-feed.mjs");
const hash=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const before=hash([shopProducts,plannedShopProducts]),originalRows=[];
assert.equal(shopProducts.length,12);
assert.equal(plannedShopProducts.length,100);
for(const p of shopProducts){
  const ref=referenceProductPhotos[p.id];
  assert.ok(ref);
  assert.equal(isOrderableShopProduct(p),true);
  assert.equal(p.galleryImages.length,1);
  assert.equal(p.galleryImages[0].url,ref.url);
  assert.equal(ref.imageRights,"LICENSED");
  assert.equal(eligibleProductImage(p,origin),null);
  assert.equal(merchantFeedItem(p,origin,eligibleProductImage),null);
  originalRows.push({id:p.id,referenceViews:1,requiredGalleryViews:5,actualSkuPhotoEvidence:0,sourceDigest:hash(p)});
}
assert.ok(plannedShopProducts.every(p=>!isOrderableShopProduct(p)&&!merchantFeedItem(p,origin,eligibleProductImage)));
assert.equal(plannedShopProducts.filter(p=>p.galleryImages.length===5).length,64);
assert.equal(plannedShopProducts.flatMap(p=>p.galleryImages).length,320);
const fixture={...structuredClone(shopProducts[0]),id:"qa-fixture",slug:"qa-fixture",category:"mala",
  status:"active",imageUrl:"/shop/exact-owner-photo.webp",galleryImages:[],imageRights:"OWNED",
  imageEvidenceUrl:"https://example.invalid/disposable-qa-proof",merchantListing:{confirmed:true,identifiers:"none"}};
let checks=0;
function expected(p,eligible,reason){
  assert.equal(Boolean(eligibleProductImage(p,origin)),eligible,reason);
  assert.equal(Boolean(productDiscoverySchema(p,origin)),eligible,reason+" schema");
  assert.equal(Boolean(merchantFeedItem(p,origin,eligibleProductImage)),eligible,reason+" feed");
  checks++;
}
const photo=(url,evidenceUrl="",rights="OWNED")=>({url,evidenceUrl,imageRights:rights,alt:"Synthetic QA fixture"});
expected(fixture,true,"Valid isolated fixture");
expected({...fixture,galleryImages:[photo(fixture.imageUrl)]},true,"Matching primary evidence");
expected({...fixture,galleryImages:[photo("/shop/different-photo.webp","https://example.invalid/separate-proof")]},true,"Independent gallery evidence");
expected({...fixture,galleryImages:[photo("/shop/different-photo.webp")]},false,"No borrowed primary proof");
expected({...fixture,galleryImages:[photo(fixture.imageUrl,"","SUPPLIER_AUTHORIZED")]},false,"No borrowed different rights");
for(const imageEvidenceUrl of ["https://user:pass@example.invalid/proof","https://example.invalid:444/proof","http://example.invalid/proof","https://"]){
  expected({...fixture,imageEvidenceUrl},false,"Malformed or unsafe evidence");
}
for(const imageUrl of ["/shop/concept-reference/test.webp","/shop/concept-%72eference/test.webp","/%2fexample.org/p.webp","/shop/%2e%2e/photo.webp","/shop/%255cphoto.webp","/shop/photo.webp?x=1","/shop/photo.webp#other","//example.org/photo.webp"]){
  expected({...fixture,imageUrl},false,"Unsafe or reference image path");
}
for(const ref of Object.values(referenceProductPhotos)){
  expected({...fixture,imageUrl:ref.url,imageEvidenceUrl:ref.evidenceUrl},false,"Category photo cannot become SKU by rights relabelling");
  expected({...fixture,imageUrl:ref.url.replace(/960px-/u,"640px-"),imageEvidenceUrl:ref.evidenceUrl},false,"Alternate thumbnail size cannot change identity");
}
expected({...fixture,imageUrl:"https://images.owner.example.org/exact.webp",imageEvidenceUrl:"https://unrelated.example.org/rights"},false,"Unrelated external owned rights");
expected({...fixture,imageUrl:"https://images.owner.example.org/exact.webp",imageEvidenceUrl:"https://owner.example.org/rights"},true,"Matching external owned metadata");
expected({...fixture,id:"nx-exp-qa",galleryImages:[photo(fixture.imageUrl),{...photo("/shop/closed-package.webp","https://example.invalid/proof"),conceptScope:"closed packaging only"}]},false,"Expansion secondary concept held");
let state={products:[fixture],version:1,storageReady:true},outage=false;
const db={pujaPartner:{count:async()=>0},$queryRaw:async()=>["ShopCatalogueSnapshot","PujaOffering","ShopOrder","PujaBookingRequest","ManualReportOffering"].map(name=>({name,present:true}))};
const readiness=sourceLoader({"server-only":{},"@/lib/db":{prisma:db},"@/lib/shop/catalogue-store":{getShopCatalogue:async()=>{if(outage)throw Error("isolated outage");return state;}},
 "@/lib/puja/offerings":{getPublishedPujaOffers:async()=>({})},"@/lib/reports/manual-offerings":{getPublishedManualReportOffers:async()=>({})},
 "@/lib/puja/service-catalogue":{pujaTopics:[]},"@/lib/puja/editorial-photos":{editorialPujaPhotos:{},pujaEditorialPhoto:()=>null},
 "@/lib/reports/checkout-catalogue":{getManualReportCheckout:()=>null},"@/lib/env":{env:{NEXT_PUBLIC_APP_URL:origin}}
})("lib/ops/commercial-readiness.ts");
for(const [products,storageReady,expectedStatus,merchantStatus] of [
 [[fixture],true,"ready","ready"],
 [[{...fixture,merchantListing:undefined}],true,"ready","action_required"],
 [[{...fixture,imageUrl:"/shop/placeholder.webp",galleryImages:[photo("/shop/placeholder.webp"),photo("/shop/secondary.webp","https://example.invalid/proof")]}],true,"action_required","action_required"],
 [shopProducts,true,"action_required","action_required"],
 [[fixture],false,"unknown","unknown"]]){
  state={products,storageReady,version:1};const result=await readiness.getCommercialReadiness();
  const map=new Map(result.checks.map(c=>[c.key,c.status]));
  assert.equal(map.get("shop-images"),expectedStatus);
  assert.equal(map.get("shop-merchant-metadata"),merchantStatus);
  assert.equal(result.readyForAutomaticPayments,false);
  assert.equal(map.get("external-fulfilment"),"action_required");checks++;
}
outage=true;const fail=await readiness.getCommercialReadiness();
assert.equal(fail.checks.find(c=>c.key==="shop-images").status,"unknown");
assert.equal(fail.checks.find(c=>c.key==="shop-merchant-metadata").status,"unknown");checks++;
assert.equal(hash([shopProducts,plannedShopProducts]),before);
const receipt={status:"PASS_SCOPED_SKU_PHOTO_METADATA_QUALIFICATION",checks,originalProducts:12,plannedProducts:100,preparedFiveViewConceptSets:64,preparedConceptViews:320,originalReferenceViews:12,originalFiveViewSkuEvidence:0,originalRows,catalogueDigest:before,productionWrites:0,actualMerchantApprovals:0,actualSupplierProofs:0,imageGeneration:0,allCommercialAcceptance:false};
if(process.env.S2_SHOP_EVIDENCE)fs.writeFileSync(process.env.S2_SHOP_EVIDENCE,JSON.stringify(receipt,null,2)+"\n");
console.log(JSON.stringify(receipt));
