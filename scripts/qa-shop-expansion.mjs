import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import sharp from "sharp";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
import {renderMerchantFeed} from "../lib/shop/merchant-feed.mjs";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),".."),cache=new Map();
function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file);assert.ok(file.startsWith(root+path.sep));const compiled=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const m={exports:{}};cache.set(file,m.exports);new Function("require","module","exports",compiled)(name=>{const resolved=name.startsWith("@/")?path.join(root,name.slice(2)):path.resolve(path.dirname(file),name);return load(resolved.endsWith(".mjs")?resolved:resolved+".ts");},m,m.exports);return m.exports;}
const {shopProducts,plannedShopProducts,shopCategories,isPublicShopProduct,isOrderableShopProduct,mergePlannedShopProducts,refreshPlannedReferenceGallery,earlierConceptImages}=load(path.join(root,"lib/manual-catalogue.ts"));
const all=mergePlannedShopProducts(shopProducts);
assert.equal(shopProducts.length,12);assert.equal(plannedShopProducts.length,100);assert.equal(all.length,112);
assert.equal(new Set(all.map(p=>p.id)).size,112);assert.equal(new Set(all.map(p=>p.slug)).size,112);
assert.equal(mergePlannedShopProducts(all).length,112);
const changed={...plannedShopProducts[0],name:{...plannedShopProducts[0].name,en:"Admin-edited name"}};
assert.equal(mergePlannedShopProducts([changed])[0],changed);
for(const p of plannedShopProducts){assert.equal(p.status,"inactive");assert.equal(p.unitPricePaise,null);assert.equal(p.merchantListing,undefined);assert.ok(p.galleryImages.length<=5);assert.ok(p.galleryImages.every(img=>img.url.startsWith("/shop/concept-reference/")&&img.alt.includes("not actual supplier inventory")&&!img.evidenceUrl));assert.ok(isPublicShopProduct(p));assert.ok(!isOrderableShopProduct(p));assert.ok(!isOrderableShopProduct({...p,status:"active",unitPricePaise:12300}));assert.ok(shopCategories.some(c=>c.key===p.category));for(const k of ["en","hi","hinglish"]){assert.ok(p.name[k]&&p.shortDescription[k]&&p.longDescription[k]&&p.howToUse[k]&&p.careNote[k]&&p.disclaimer[k]);assert.ok(p.longDescription[k].length<=1200);}}
const assets=plannedShopProducts.flatMap(product=>product.galleryImages);
// Preserve every previously accepted reference while allowing future valid gallery batches.
// Each added reference still has to pass the per-SKU limit, provenance, image metadata,
// distinct-byte and non-purchasability checks below.
const acceptedBaseline=[
  "/shop/concept-reference/7-chakra-bracelet/01-hero.jpg",
  "/shop/concept-reference/7-chakra-bracelet/02-angle.jpg",
  "/shop/concept-reference/green-aventurine-bracelet/01-hero.jpg",
  "/shop/concept-reference/green-aventurine-bracelet/02-angle.jpg",
  "/shop/concept-reference/green-aventurine-bracelet/03-detail.jpg",
  "/shop/concept-reference/green-aventurine-bracelet/04-alt.jpg",
  "/shop/concept-reference/green-aventurine-bracelet/05-alt.jpg",
  "/shop/concept-reference/lava-stone-bracelet/01-hero.jpg",
  "/shop/concept-reference/pyrite-bracelet/01-hero.jpg",
  "/shop/concept-reference/pyrite-bracelet/02-angle.jpg",
  "/shop/concept-reference/pyrite-bracelet/03-detail.jpg",
  "/shop/concept-reference/pyrite-bracelet/04-side.jpg",
  "/shop/concept-reference/pyrite-bracelet/05-styled.jpg",
  "/shop/concept-reference/rose-quartz-bracelet/01-hero.jpg",
  "/shop/concept-reference/rose-quartz-bracelet/02-angle.jpg",
  "/shop/concept-reference/rose-quartz-bracelet/03-pink-background.jpg",
  "/shop/concept-reference/rose-quartz-bracelet/04-directional-light.jpg",
  "/shop/concept-reference/rose-quartz-bracelet/05-warm-studio.jpg",
  "/shop/concept-reference/tiger-eye-bracelet/01-hero.jpg",
  "/shop/concept-reference/tiger-eye-bracelet/02-angle.jpg",
  "/shop/concept-reference/tiger-eye-bracelet/03-marble.jpg",
  "/shop/concept-reference/tiger-eye-bracelet/04-studio.jpg",
  "/shop/concept-reference/tiger-eye-bracelet/05-styled.jpg"
];
const assetUrls=new Set(assets.map(asset=>asset.url));
assert.equal(assetUrls.size,assets.length,"Each gallery reference must use a distinct asset URL");
const legacyUrls=new Set(plannedShopProducts.flatMap(earlierConceptImages));
for (const url of acceptedBaseline) {
  assert.ok(assetUrls.has(url) || legacyUrls.has(url), "Previously accepted gallery reference missing: " + url);
  assert.ok(fs.existsSync(path.join(root, "public", url)), "Missing legacy reference file: " + url);
}
const {acceptedConceptAssets}=load(path.join(root,"lib/shop/accepted-concept-assets.ts"));
const imported=Object.entries(acceptedConceptAssets);
assert.equal(imported.length,44);
const masters=new Set();
for(const [slug,records] of imported){
  const product=plannedShopProducts.find(p=>p.slug===slug);
  assert.ok(product,slug);
  assert.equal(records.length,5);
  assert.deepEqual(product.galleryImages.map(photo=>photo.url),records.map(asset=>asset.url));
  for (const asset of records) {
    assert.match(asset.masterSha256,/^[a-f0-9]{64}$/);
    masters.add(asset.masterSha256);
    const bytes=fs.readFileSync(path.join(root,"public",asset.url));
    assert.equal(createHash("sha256").update(bytes).digest("hex"),asset.webpSha256);
    const meta=await sharp(bytes).metadata();
    assert.deepEqual([meta.format,meta.width,meta.height],["webp",1440,1440]);
  }
}
assert.equal(masters.size,220);
assert.ok(assets.length>=acceptedBaseline.length&&assets.length<=plannedShopProducts.length*5,"Gallery slot count outside approved bounds");
const lava=plannedShopProducts.find(product=>product.slug==='nx-lava-stone-bracelet');
assert.ok(lava);assert.ok(lava.galleryImages.length>=1&&lava.galleryImages.length<=5);assert.equal(lava.imageUrl,lava.galleryImages[0].url);
const pyrite=plannedShopProducts.find(product=>product.slug==='nx-pyrite-bracelet');
assert.ok(pyrite);assert.equal(pyrite.galleryImages.length,5);assert.equal(pyrite.imageUrl,pyrite.galleryImages[0].url);
assert.ok(pyrite.galleryImages.every(image=>image.url.startsWith('/shop/concept-reference/pyrite-bracelet/')));
const hashes=new Set();for(const asset of assets){const bytes=fs.readFileSync(path.join(root,"public",asset.url));const meta=await sharp(bytes).metadata();assert.equal(meta.format,asset.url.endsWith(".webp")?"webp":"jpeg");assert.ok(meta.width>=800&&meta.height>=600,"Concept image too small: "+asset.url);hashes.add(createHash("sha256").update(bytes).digest("hex"));}
assert.equal(hashes.size,assets.length,"Distinct image bytes required");
const conceptProduct=plannedShopProducts.find(p=>p.galleryImages.length>0);assert.ok(!isOrderableShopProduct({...conceptProduct,status:"active",unitPricePaise:12300,merchantListing:{confirmed:true,identifiers:"none"}}));
assert.equal(renderMerchantFeed(plannedShopProducts,"https://www.naksharix.com",()=>null).count,0);
assert.ok(shopProducts.every(isOrderableShopProduct));
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
assert.ok(read("components/shop-coming-soon-content.tsx").includes("2xl:grid-cols-6"));
assert.ok(read("components/shop-coming-soon-content.tsx").includes("isOrderableShopProduct(product)"));
assert.ok(read("app/shop/[slug]/page.tsx").includes("isPublicShopProduct(p)")&&read("app/shop/[slug]/page.tsx").includes("orderable?<")&&read("app/shop/[slug]/page.tsx").includes("index:false,follow:true"));
assert.ok(read("app/api/admin/shop-catalogue/route.ts").includes("isExpansionProduct(item) && item.status")&&read("lib/shop/catalogue-store.ts").includes("!merchantFeedItem(product"));

 // A saved planned snapshot must see newly accepted reference assets without
 // a DB write. Custom/supplier photos, explicit blank, edited identity and
 // commercial fields are authoritative and must never be replaced.
 const seeded=plannedShopProducts.find(p=>p.slug==="nx-rose-quartz-bracelet");
 assert.ok(seeded && seeded.galleryImages.length===5);
 // Use the actual stable category placeholder rather than relying on an unfinished SKU.
 const blankDraft={...seeded,imageUrl:"/shop/bracelet-placeholder.svg",galleryImages:[],unitPricePaise:45600,priceLabel:{...seeded.priceLabel,en:"Owner draft price"},updatedAt:"2026-12-01T00:00:00.000Z"};
 const hydrated=refreshPlannedReferenceGallery(blankDraft);
 assert.notEqual(hydrated,blankDraft);
 assert.deepEqual(hydrated.galleryImages,seeded.galleryImages);
 assert.equal(hydrated.imageUrl,seeded.imageUrl);
 assert.equal(hydrated.status,"inactive");
 assert.equal(hydrated.unitPricePaise,45600);
 assert.deepEqual(hydrated.priceLabel,blankDraft.priceLabel);
 assert.equal(hydrated.updatedAt,blankDraft.updatedAt);
 assert.equal(blankDraft.galleryImages.length,0);
 assert.equal(refreshPlannedReferenceGallery(hydrated),hydrated);
 assert.ok(!isOrderableShopProduct(hydrated));
 const previous={...seeded,galleryImages:seeded.galleryImages.slice(0,2)};
 assert.deepEqual(refreshPlannedReferenceGallery(previous).galleryImages,seeded.galleryImages);
 assert.notEqual(refreshPlannedReferenceGallery(previous).galleryImages,seeded.galleryImages);
 const oldUrls=acceptedBaseline.filter(url=>url.startsWith("/shop/concept-reference/rose-quartz-bracelet/"));
 const legacySaved={...seeded,imageUrl:oldUrls[0],galleryImages:oldUrls.map((url,index)=>({...seeded.galleryImages[index],url}))};
 const ownerEdited={...legacySaved,galleryImages:legacySaved.galleryImages.map((photo,index)=>index===4?{...photo,alt:"Owner caption"}:photo)};
 assert.deepEqual(refreshPlannedReferenceGallery(legacySaved).galleryImages,seeded.galleryImages);
 assert.equal(refreshPlannedReferenceGallery(ownerEdited),ownerEdited);
 const custom={...blankDraft,imageUrl:"/shop/owner-photo.jpg"};
 const customGallery={...previous,galleryImages:[{...previous.galleryImages[0],alt:"Owner curated caption"}]};
 const licensed={...blankDraft,imageRights:"LICENSED",imageEvidenceUrl:"https://example.com/photo-license"};
 const actual={...blankDraft,status:"active",imageUrl:"/shop/actual.jpg",merchantListing:{confirmed:true,identifiers:"none"}};
 for(const unchanged of [custom,customGallery,licensed,actual,{...blankDraft,imageUrl:""},{...blankDraft,name:{...blankDraft.name,en:"Different item"}},{...blankDraft,slug:"nx-different"},{...blankDraft,category:"gemstones"},{...blankDraft,id:"not-planned"},{...blankDraft,merchantListing:{confirmed:true,identifiers:"none"}},{...previous,galleryImages:[{...previous.galleryImages[0],credit:"Custom credit"}]},{...previous,imageUrl:previous.galleryImages[1].url}]) {
   assert.equal(refreshPlannedReferenceGallery(unchanged),unchanged);
 }
 for(const original of shopProducts)assert.equal(refreshPlannedReferenceGallery(original),original);
 assert.equal(renderMerchantFeed([hydrated],"https://www.naksharix.com",()=>null).count,0);
 assert.ok(fs.readFileSync(path.join(root,"lib/shop/catalogue-store.ts"),"utf8").includes(".map(photoFallbackForLegacySeed).map(refreshPlannedReferenceGallery)"));

const {publishOwnerStock}=load(path.join(root,"lib/shop/owner-catalogue.ts"));
const published=all.map(publishOwnerStock);
assert.deepEqual(published.slice(0,12),shopProducts);
assert.equal(published.filter(isOrderableShopProduct).length,112);
assert.equal(published.find(p=>p.slug==="nx-tulsi-mala").unitPricePaise,35900);
assert.equal(published.find(p=>p.slug==="nx-rose-quartz-bracelet").unitPricePaise,63000);
assert.equal(new Set(published.slice(12).map(p=>p.longDescription.en)).size,100);
assert.equal(renderMerchantFeed(published,"https://www.naksharix.com",()=>null).count,0);
for(const product of published.slice(12)){
  assert.equal(publishOwnerStock(product),product);
  assert.equal(product.merchantListing,undefined);
  assert.ok([product.shortDescription,product.longDescription,product.priceLabel,product.imageAlt].every(record=>Object.values(record).every(value=>!/pending|planned product|प्रस्तावित|AI reference/i.test(value))));
  assert.ok(read("scripts/seo/submit-indexnow.mjs").includes('"/shop/'+product.slug+'"'));
  assert.ok(!isOrderableShopProduct({...product,tags:[]}));
  const withdrawn={...product,status:"inactive"};
  assert.equal(publishOwnerStock(withdrawn),withdrawn);
  assert.ok(!isOrderableShopProduct(withdrawn));
}
for(const custom of [changed,{...seeded,imageUrl:"/shop/custom.jpg"},{...seeded,unitPricePaise:56789},{...seeded,updatedAt:"2027-01-04T00:00:00.000Z"}]){
  assert.equal(publishOwnerStock(custom),custom);
}
console.log("SHOP_EXPANSION_SOURCE_QA=PASS;DRAFT_REFERENCE_REFRESH=PASS;ORIGINAL=12;DIRECT=100;UNIQUE=112;MERCHANT_DRAFT_EXCLUDED=YES;REFERENCE_ASSETS="+assets.length);

// Keep language wiring bound to the existing purchase and catalogue invariants.
const {storefrontCopy,purposeLabel}=load(path.join(root,"lib/shop/storefront-copy.ts"));
const copyKeys=Object.keys(storefrontCopy.en).sort();
for(const locale of ["en","hi","hinglish"]){assert.deepEqual(Object.keys(storefrontCopy[locale]).sort(),copyKeys);assert.ok(copyKeys.every(key=>typeof storefrontCopy[locale][key]==="string"&&storefrontCopy[locale][key].trim()));assert.ok(storefrontCopy[locale].under500.includes("₹500"));assert.ok(storefrontCopy[locale].over1000.includes("₹1,000"));assert.ok(storefrontCopy[locale].checkoutNote.includes("Razorpay"));}
assert.equal(purposeLabel("Peace","hi"),"शांति");assert.equal(purposeLabel("Peace","hinglish"),"Shanti");assert.equal(purposeLabel("Custom","hi"),"Custom");
for(const file of ["app/shop/page.tsx","app/shop/[slug]/page.tsx","components/shop-coming-soon-content.tsx","components/shop/product-gallery.tsx","components/shop/product-share-actions.tsx","components/shop/resilient-shop-photo.tsx"])assert.ok(read(file).includes("storefrontCopy[locale]"),"Storefront locale not bound: "+file);
assert.ok(read("app/shop/[slug]/page.tsx").includes("product.longDescription[locale]")&&read("app/shop/[slug]/page.tsx").includes("isOrderableShopProduct(item)"));
console.log("SHOP_STOREFRONT_LOCALE_CONTRACT_PASS: "+copyKeys.length+" keys x 3 editions; not independent native approval");
