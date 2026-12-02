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
const {shopProducts,plannedShopProducts,shopCategories,isPublicShopProduct,isOrderableShopProduct,mergePlannedShopProducts,refreshPlannedReferenceGallery}=load(path.join(root,"lib/manual-catalogue.ts"));
const all=mergePlannedShopProducts(shopProducts);
assert.equal(shopProducts.length,12);assert.equal(plannedShopProducts.length,100);assert.equal(all.length,112);
assert.equal(new Set(all.map(p=>p.id)).size,112);assert.equal(new Set(all.map(p=>p.slug)).size,112);
assert.equal(mergePlannedShopProducts(all).length,112);
const changed={...plannedShopProducts[0],name:{...plannedShopProducts[0].name,en:"Admin-edited name"}};
assert.equal(mergePlannedShopProducts([changed])[0],changed);
for(const p of plannedShopProducts){assert.equal(p.status,"inactive");assert.equal(p.unitPricePaise,null);assert.equal(p.merchantListing,undefined);assert.ok(p.galleryImages.length<=5);assert.ok(p.galleryImages.every(img=>img.url.startsWith("/shop/concept-reference/")&&img.alt.includes("not actual supplier inventory")&&!img.evidenceUrl));assert.ok(isPublicShopProduct(p));assert.ok(!isOrderableShopProduct(p));assert.ok(!isOrderableShopProduct({...p,status:"active",unitPricePaise:12300}));assert.ok(shopCategories.some(c=>c.key===p.category));for(const k of ["en","hi","hinglish"]){assert.ok(p.name[k]&&p.shortDescription[k]&&p.longDescription[k]&&p.howToUse[k]&&p.careNote[k]&&p.disclaimer[k]);assert.ok(p.longDescription[k].length<=1200);}}
const assets=plannedShopProducts.flatMap(product=>product.galleryImages);assert.equal(assets.length,23);
const lava=plannedShopProducts.find(product=>product.slug==='nx-lava-stone-bracelet');
assert.ok(lava);assert.equal(lava.galleryImages.length,1);assert.equal(lava.imageUrl,'/shop/concept-reference/lava-stone-bracelet/01-hero.jpg');
const pyrite=plannedShopProducts.find(product=>product.slug==='nx-pyrite-bracelet');
assert.ok(pyrite);assert.equal(pyrite.galleryImages.length,5);assert.equal(pyrite.imageUrl,pyrite.galleryImages[0].url);
assert.ok(pyrite.galleryImages.every(image=>image.url.startsWith('/shop/concept-reference/pyrite-bracelet/')));
const hashes=new Set();for(const asset of assets){const bytes=fs.readFileSync(path.join(root,"public",asset.url));const meta=await sharp(bytes).metadata();assert.equal(meta.format,"jpeg");assert.ok(meta.width>=800&&meta.height>=600,"Concept image too small: "+asset.url);hashes.add(createHash("sha256").update(bytes).digest("hex"));}
assert.equal(hashes.size,23,"Distinct image bytes required");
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
 const placeholder=plannedShopProducts.find(p=>p.category===seeded.category && !p.galleryImages.length);
 assert.ok(placeholder);
 const blankDraft={...seeded,imageUrl:placeholder.imageUrl,galleryImages:[],unitPricePaise:45600,priceLabel:{...seeded.priceLabel,en:"Owner draft price"},updatedAt:"2026-12-01T00:00:00.000Z"};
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

console.log("SHOP_EXPANSION_SOURCE_QA=PASS;DRAFT_REFERENCE_REFRESH=PASS;ORIGINAL=12;PLANNED=100;UNIQUE=112;NO_INVENTED_STOCK_OR_PRICE=YES;MERCHANT_DRAFT_EXCLUDED=YES;REFERENCE_ASSETS=23");
