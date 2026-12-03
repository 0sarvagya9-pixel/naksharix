import assert from "node:assert/strict";
import {PrismaClient} from "@prisma/client";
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
let original=null,stored=false;
try{
 original=await prisma.shopCatalogueSnapshot.findUnique({where:{id:key}});
 const first=fixture("merchant-qa-first",123400),second=fixture("merchant-qa-future",567800);
 await prisma.shopCatalogueSnapshot.upsert({where:{id:key},create:{id:key,products:[first],version:1,updatedBy:"merchant-feed-ci-fixture"},update:{products:[first],version:{increment:1},updatedBy:"merchant-feed-ci-fixture"}});
 stored=true;
 let feed=await readFeed();
 ok(feed.count===1&&feed.xml.includes("<g:id>merchant-qa-first</g:id>")&&feed.xml.includes("1234.00 INR"),"first actual saved catalogue");
 ok(!feed.xml.includes("merchant-qa-future")&&!feed.xml.includes("disposable-qa-proof")&&!feed.xml.includes("<g:shipping>"),"no future item/private evidence/shipping override");
 await prisma.shopCatalogueSnapshot.update({where:{id:key},data:{products:[first,second],version:{increment:1}}});
 feed=await readFeed();
 ok(feed.count===2&&feed.xml.includes("<g:id>merchant-qa-future</g:id>")&&feed.xml.includes("5678.00 INR"),"future saved product automatically appears");
 const page=await fetch(new URL("/shop/merchant-qa-future",base),{redirect:"manual",signal:AbortSignal.timeout(25000)});
 ok(page.status===200,"future product page HTTP 200");
 const body=await page.text();
 ok(body.includes("In stock")&&body.includes("5678.00")&&body.includes("https://schema.org/InStock"),"landing content / actual feed price and availability schema");
 await prisma.shopCatalogueSnapshot.update({where:{id:key},data:{products:[{...first,status:"inactive",merchantListing:undefined},{...second,unitPricePaise:678900}],version:{increment:1}}});
 feed=await readFeed();
 ok(feed.count===1&&!feed.xml.includes("merchant-qa-first")&&feed.xml.includes("6789.00 INR")&&!feed.xml.includes("5678.00 INR"),"deactivated product removed and price automatically updated");
 console.log("MERCHANT_FEED_DB_HTTP_QA=PASS;ASSERTIONS="+checks+";SYNTHETIC_ONLY=YES");
}finally{
 try{if(stored){if(original){await prisma.shopCatalogueSnapshot.update({where:{id:key},data:{products:original.products,version:original.version,updatedBy:original.updatedBy,updatedAt:original.updatedAt}});}else await prisma.shopCatalogueSnapshot.delete({where:{id:key}});}}finally{await prisma.$disconnect();}
}
