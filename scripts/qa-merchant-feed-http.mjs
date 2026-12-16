import assert from "node:assert/strict";
import {PrismaClient} from "@prisma/client";
import htmlParser from "next/dist/compiled/node-html-parser/index.js";
const db=new URL(process.env.DATABASE_URL||"postgresql://invalid/invalid");
assert.ok(process.env.CI==="true"&&["localhost","127.0.0.1"].includes(db.hostname)&&db.port==="5432"&&db.pathname==="/naksharix","DISPOSABLE_DATABASE_ONLY");
const base=new URL("http://127.0.0.1:3000");
const prisma=new PrismaClient();
const key="default";
const txt=en=>({en,hi:en,hinglish:en});
const now="2026-12-02T00:00:00.000Z";
function fixture(id,price){
 return {id,slug:id,category:"mala",purpose:"Peace",name:txt("Synthetic QA beads "+id),shortDescription:txt("Synthetic fixture only"),longDescription:txt("Disposable test item & description"),imageUrl:"/og.png",imageRights:"OWNED",imageEvidenceUrl:"https://example.invalid/disposable-qa-proof",imageAlt:txt("Synthetic fixture"),priceLabel:txt("Synthetic test"),unitPricePaise:price,status:"active",featured:false,tags:[],howToUse:txt("Fixture"),careNote:txt("Fixture"),disclaimer:txt("Test only"),createdAt:now,updatedAt:now,merchantListing:{confirmed:true,identifiers:"none"}};
}
let checks=0;const ok=(condition,message)=>{assert.ok(condition,message);checks++};
async function readFeed(){
 const response=await fetch(new URL("/merchant-feed.xml",base),{redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(25000)});
 ok(response.status===200,"feed HTTP 200");
 ok((response.headers.get("content-type")||"").includes("xml"),"XML MIME");
 ok((response.headers.get("cache-control")||"").includes("no-store"),"no stale cache");
 return {count:Number(response.headers.get("x-merchant-items")),xml:await response.text()};
}
function productSchema(html, slug) {
 const element = htmlParser.parse(html).querySelector("script#shop-product-" + slug);
 assert.ok(element, "Product JSON-LD missing from its actual page");
 return JSON.parse(element.innerHTML);
}
async function assertSitemapProducts(products) {
 const response = await fetch(new URL("/sitemap.xml", base), {redirect:"manual", cache:"no-store", signal:AbortSignal.timeout(25000)});
 assert.equal(response.status, 200);
 const xml = htmlParser.parse(await response.text());
 const paths = xml.querySelectorAll("loc").map(node => new URL(node.text).pathname);
 assert.ok(paths.includes("/shop"), "Storefront remains discoverable");
 assert.deepEqual(paths.filter(path => path.startsWith("/shop/")).sort(),
   products.map(product => "/shop/" + encodeURIComponent(product.slug)).sort(), "Sitemap matches the currently indexable products");
 checks++;
}
let original=null,stored=false;
try{
 original=await prisma.shopCatalogueSnapshot.findUnique({where:{id:key}});
 const first=fixture("merchant-qa-first",123400),second=fixture("merchant-qa-future",567800);
 const organic = fixture("organic-qa-supplier-item", 90000);
 delete organic.merchantListing;
 second.merchantListing = {confirmed:true, identifiers:"assigned", brand:"Synthetic Maker", mpn:"QA-5678"};
 await prisma.shopCatalogueSnapshot.upsert({where:{id:key},create:{id:key,products:[first,organic],version:1,updatedBy:"merchant-feed-ci-fixture"},update:{products:[first,organic],version:{increment:1},updatedBy:"merchant-feed-ci-fixture"}});
 stored=true;
 await assertSitemapProducts([first, organic]);
 let feed=await readFeed();
 ok(feed.count===1&&feed.xml.includes("<g:id>merchant-qa-first</g:id>")&&feed.xml.includes("1234.00 INR"),"first actual saved catalogue");
 ok(!feed.xml.includes("merchant-qa-future")&&!feed.xml.includes("disposable-qa-proof")&&!feed.xml.includes("<g:shipping>"),"no future item/private evidence/shipping override");
 const primary = fixture("merchant-qa-primary-proof", 82000);
 const swapped = fixture("merchant-qa-other-photo", 74000);
 const ownGallery = fixture("merchant-qa-gallery-proof", 72000);
 const changedRights = fixture("merchant-qa-rights-mismatch", 88000);
 const otherPhoto = "/images/naksharix-final-logo-symbol.png";
 const photo = (url, evidenceUrl) => ({url, alt:"Synthetic test photo", imageRights:"OWNED", evidenceUrl});
 primary.galleryImages = [photo(primary.imageUrl, "")];
 swapped.galleryImages = [photo(otherPhoto, "")];
 ownGallery.galleryImages = [photo(otherPhoto, "https://example.invalid/gallery-specific-qa-proof")];
 changedRights.galleryImages = [{...photo(changedRights.imageUrl, ""), imageRights:"SUPPLIER_AUTHORIZED"}];
 await prisma.shopCatalogueSnapshot.update({where:{id:key},data:{products:[primary,swapped,ownGallery,organic,changedRights],version:{increment:1}}});
 const galleryFeed = await readFeed();
 ok(!galleryFeed.xml.includes(swapped.id), "a different gallery image cannot borrow primary-photo rights evidence");
 ok(!galleryFeed.xml.includes(changedRights.id), "a different rights declaration requires its own evidence");
 ok(galleryFeed.count === 2 && galleryFeed.xml.includes(primary.id) && galleryFeed.xml.includes(ownGallery.id),
   "matching primary and separately documented gallery photos retain eligibility");
 const detail = await fetch(new URL("/shop/" + organic.slug, base));
 ok(detail.status === 200, "unbranded organic listing is readable");
 const organicSchema = productSchema(await detail.text(), organic.slug);
 ok(organicSchema.offers.seller.name === "Naksharix", "organic listing identifies the seller");
 ok(!Object.hasOwn(organicSchema, "brand"), "seller must never be inferred as the product manufacturer");
 ok(!feed.xml.includes(organic.id), "organic product without a Merchant listing stays out of the feed");
 await prisma.shopCatalogueSnapshot.update({where:{id:key},data:{products:[first,second],version:{increment:1}}});
 await assertSitemapProducts([first, second]);
 feed=await readFeed();
 ok(feed.count===2&&feed.xml.includes("<g:id>merchant-qa-future</g:id>")&&feed.xml.includes("5678.00 INR"),"future saved product automatically appears");
 const page=await fetch(new URL("/shop/merchant-qa-future",base),{redirect:"manual",signal:AbortSignal.timeout(25000)});
 ok(page.status===200,"future product page HTTP 200");
 const body=await page.text();
 const confirmedSchema = productSchema(body, second.slug);
 ok(confirmedSchema.brand.name === "Synthetic Maker" && confirmedSchema.offers.seller.name === "Naksharix",
   "confirmed product brand and store seller are retained independently");
 ok(feed.xml.includes("<g:brand>Synthetic Maker</g:brand>"), "feed uses the same confirmed brand");
 ok(body.includes("In stock")&&body.includes("5678.00")&&body.includes("https://schema.org/InStock"),"landing content / actual feed price and availability schema");
 const unpriced = {...organic, unitPricePaise:null};
 await prisma.shopCatalogueSnapshot.update({where:{id:key},data:{products:[{...first,status:"inactive",merchantListing:undefined},{...second,unitPricePaise:678900},unpriced],version:{increment:1}}});
 await assertSitemapProducts([second]);
 feed=await readFeed();
 ok(feed.count===1&&!feed.xml.includes("merchant-qa-first")&&feed.xml.includes("6789.00 INR")&&!feed.xml.includes("5678.00 INR"),"deactivated product removed and price automatically updated");
 console.log("MERCHANT_FEED_DB_HTTP_QA=PASS;ASSERTIONS="+checks+";SYNTHETIC_ONLY=YES");
}finally{
 try{if(stored){if(original){await prisma.shopCatalogueSnapshot.update({where:{id:key},data:{products:original.products,version:original.version,updatedBy:original.updatedBy,updatedAt:original.updatedAt}});}else await prisma.shopCatalogueSnapshot.delete({where:{id:key}});}}finally{await prisma.$disconnect();}
}
