import fs from "node:fs";
import assert from "node:assert/strict";
const read=p=>fs.readFileSync(p,"utf8");
const s=read("lib/shop/checkout-copy.ts");
const base=JSON.parse(s.slice(s.indexOf("export const checkoutCopy=")+"export const checkoutCopy=".length,s.indexOf(" as const;")));
const start=s.indexOf("export const checkoutPreviewCopy=")+"export const checkoutPreviewCopy=".length;
const packs=JSON.parse(s.slice(start,s.indexOf(" as const satisfies",start)));
let count=0;
for(const code of ["es","ar","ta","bn"]){assert.deepEqual(Object.keys(packs[code]).sort(),Object.keys(base.en).sort());for(const [k,v] of Object.entries(packs[code])){assert.ok(v.trim()&&!v.includes("\uFFFD"));assert.deepEqual(v.match(/\d+/g)??[],base.en[k].match(/\d+/g)??[]);for(const token of ["Razorpay","INR","ZIP","PIN","Naksharix","10001","A1A 1A1","SW1A 1AA"])if(base.en[k].includes(token))assert.ok(v.includes(token),code+":"+k+":"+token);count++;}}
for(const p of ["components/shop/cart-page-client.tsx","components/shop/quote-cart-controls.tsx","components/shop/shop-order-pay-button.tsx"])assert.ok(read(p).includes("checkoutDisplayCopy(apiLocale,preview?.code,preview?.reviewedCheckoutCopy)"),p);
assert.ok(s.includes("Object.hasOwn(checkoutPreviewCopy,previewCode)"));assert.ok(s.includes(":checkoutCopy[locale]"));
console.log(JSON.stringify({result:"CHECKOUT_PREVIEW_COPY_STRUCTURE_PASS",locales:4,keys:Object.keys(base.en).length,entries:count,independentReview:0}));
