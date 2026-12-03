import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {computeShipping,validPostal,shippingPayable,SHIPPING_COUNTRIES,normalizePostal,postalRequired,hasPublishedPostalPolicy} from "../lib/shop/shipping-rules.ts";
assert.equal(new Set(SHIPPING_COUNTRIES.map(x=>x.code)).size,SHIPPING_COUNTRIES.length);
assert.ok(SHIPPING_COUNTRIES.length>240);
for(const [country,postal,ok] of [["IN","452001",true],["IN","012345",false],["IN","10001",false],["US","10001",true],["US","10001-1234",true],["US","452001",false],["GB","SW1A 1AA",true],["GB","123456",false],["CA","K1A 0B1",true],["AE","",true],["AU","2000",true],["XX","12345",false]])assert.equal(validPostal(country,postal),ok,country+" "+postal);
const now=Date.parse("2026-11-24T00:00:00Z"),lines=[{productId:"sku-a",name:"Test A",quantity:2,unitPricePaise:100000,lineTotalPaise:200000},{productId:"sku-b",name:"Test B",quantity:1,unitPricePaise:150000,lineTotalPaise:150000}];
const rate=(id,productId,shippingPaisePerUnit,taxPaisePerUnit,postalPrefix="")=>({id,country:"US",productId,postalPrefix,shippingPaisePerUnit,taxPaisePerUnit,maxQuantity:5,carrier:"SYNTHETIC QA carrier",evidenceReference:"QA-only-rate",dutiesMode:"RECIPIENT_MAY_PAY",expiresAt:"2026-12-01T00:00:00Z",active:true,reviewedBy:"qa",version:1});
const rates=[rate("a","sku-a",90000,2000),rate("b","sku-b",50000,1000)];
const domestic=computeShipping("IN","452001",lines,[],now);assert.equal(domestic.totalPaise,350000);assert.equal(domestic.shippingPaise,0);
const missing=computeShipping("US","10001",lines,[],now);assert.equal(missing.kind,"QUOTE_REQUIRED");assert.equal(missing.totalPaise,null);
const q=computeShipping("US","10001",lines,rates,now);assert.equal(q.shippingPaise,230000);assert.equal(q.taxPaise,5000);assert.equal(q.totalPaise,585000);assert.equal(q.snapshot.dutiesMode,"RECIPIENT_MAY_PAY");
const order={deliveryCountry:"US",postalCode:"10001",shippingQuote:q.snapshot,subtotalPaise:q.subtotalPaise,shippingPaise:q.shippingPaise,taxPaise:q.taxPaise,totalPaise:q.totalPaise};
assert.equal(shippingPayable(order,now),true);assert.equal(shippingPayable({...order,shippingQuote:null},now),false);assert.equal(shippingPayable({...order,postalCode:"90210"},now),false);assert.equal(shippingPayable(order,Date.parse("2026-12-01T00:00:00Z")),false);
assert.equal(computeShipping("GB","SW1A 1AA",lines,rates,now).totalPaise,null);
assert.equal(computeShipping("US","10001",lines,[rates[0]],now).totalPaise,null);
assert.equal(computeShipping("US","10001",lines,rates.map(r=>({...r,expiresAt:"2026-11-23T00:00:00Z"})),now).totalPaise,null);
assert.equal(computeShipping("US","10001",lines,[...rates,rate("specific","sku-a",120000,2000,"100")],now).shippingPaise,290000);
assert.equal(computeShipping("US","90210",lines,[...rates,rate("specific","sku-a",120000,2000,"100")],now).shippingPaise,230000);
assert.equal(computeShipping("US","10001",lines,rates.map(r=>({...r,maxQuantity:1})),now).totalPaise,null);
assert.equal(computeShipping("US","10001",lines,rates.map(r=>({...r,evidenceReference:""})),now).totalPaise,null);
assert.equal(normalizePostal("GB"," sw1a 1aa "),"SW1A 1AA");
const migration=readFileSync("deploy/sql/20261124-country-aware-shop-shipping.sql","utf8");
assert.match(migration,/ADD COLUMN IF NOT EXISTS "deliveryCountry"/);assert.match(migration,/CREATE TABLE IF NOT EXISTS public\."ShopShippingRate"/);assert.doesNotMatch(migration,/\b(?:DROP|TRUNCATE|DELETE|INSERT INTO)\b/i);
console.log("COUNTRY_AWARE_SHIPPING_QA=PASS;DOMESTIC_INCLUDED;MULTI_SKU_RATE;POSTAL_VALIDATION;UNQUOTED_FAIL_CLOSED;EXPIRED_RATES;IMMUTABLE_SNAPSHOT;NO_SEEDED_TARIFFS");

import {checkoutCopy,checkoutPreviewCopy,checkoutDisplayCopy,checkoutCountryLabel,checkoutPostalHint} from "../lib/shop/checkout-copy.ts";
import {normalizeCartLines,cartFingerprint,readCheckoutQuote,quoteStillCurrent,readCheckoutOrder,checkoutErrorKey} from "../lib/shop/checkout-contract.ts";
const key="a".repeat(64),expectedSubtotal=350000;
const pendingQuote={kind:"QUOTE_REQUIRED",subtotalPaise:expectedSubtotal,shippingPaise:null,taxPaise:null,totalPaise:null,carrier:null,dutiesMode:null,expiresAt:null,quoteKey:key};
const published={kind:"PUBLISHED_RATE",subtotalPaise:expectedSubtotal,shippingPaise:230000,taxPaise:5000,totalPaise:585000,carrier:"fixture carrier",dutiesMode:"RECIPIENT_MAY_PAY",expiresAt:"2026-12-01T00:00:00Z",quoteKey:key};
assert.ok(readCheckoutQuote(pendingQuote,expectedSubtotal,now));
assert.ok(readCheckoutQuote(published,expectedSubtotal,now));
for(const bad of [null,[],{}, {...published,quoteKey:"bad"},{...published,subtotalPaise:1},{...published,totalPaise:1},{...published,shippingPaise:-1},{...published,taxPaise:"5000"},{...published,carrier:" "},{...published,dutiesMode:"UNKNOWN"},{...published,expiresAt:"bad"},{...published,expiresAt:"2026-11-24T00:00:00Z"},{...pendingQuote,totalPaise:0},{...pendingQuote,carrier:"carrier"},{...pendingQuote,expiresAt:"2026-12-01T00:00:00Z"},{...published,kind:"DOMESTIC_INCLUDED"}])assert.equal(readCheckoutQuote(bad,expectedSubtotal,now),null);
assert.equal(quoteStillCurrent(published,Date.parse(published.expiresAt)),false);
assert.equal(quoteStillCurrent(pendingQuote,now),true);
assert.deepEqual(normalizeCartLines([null,{}, {productId:"sku-a",quantity:7},{productId:"sku-a",quantity:7},{productId:"sku-b",quantity:1},{productId:"bad/",quantity:1},{productId:"sku-c",quantity:0}]),[{productId:"sku-a",quantity:10},{productId:"sku-b",quantity:1}]);
assert.equal(normalizeCartLines(Array.from({length:30},(_,i)=>({productId:"sku-"+i,quantity:1}))).length,20);
assert.equal(cartFingerprint([{productId:"a",quantity:2},{productId:"b",quantity:1}]),cartFingerprint([{productId:"b",quantity:1},{productId:"a",quantity:2}]));
assert.notEqual(cartFingerprint([{productId:"a",quantity:1}]),cartFingerprint([{productId:"a",quantity:2}]));
const expected={country:"US",postalCode:"10001",subtotalPaise:expectedSubtotal,quote:published};
const snap={kind:"PUBLISHED_RATE",country:"US",postalCode:"10001",shippingPaise:230000,taxPaise:5000,carrier:published.carrier,dutiesMode:published.dutiesMode,expiresAt:published.expiresAt,rateVersions:["fixture:1"]};
const confirmedOrder={id:"fixture-1",status:"CONFIRMED",paymentStatus:"UNPAID",subtotalPaise:expectedSubtotal,shippingPaise:230000,taxPaise:5000,totalPaise:585000,deliveryCountry:"US",shippingQuote:snap,version:1};
const ack=(order=confirmedOrder,patch={})=>({data:{order,onlineCheckoutAvailable:true,charged:false,...patch}});
assert.ok(readCheckoutOrder(ack(),expected));
for(const patch of [{status:"PAID"},{paymentStatus:"PAID"},{id:""},{totalPaise:0},{subtotalPaise:1},{version:0},{deliveryCountry:"IN"},{shippingQuote:null},{shippingQuote:{...snap,postalCode:"90210"}},{shippingQuote:{...snap,expiresAt:"2026-12-02T00:00:00Z"}},{shippingQuote:{...snap,rateVersions:[]}}])assert.equal(readCheckoutOrder(ack({...confirmedOrder,...patch}),expected),null);
assert.equal(readCheckoutOrder(ack(confirmedOrder,{charged:true}),expected),null);
assert.equal(readCheckoutOrder(ack({...confirmedOrder,status:"REQUESTED"}),expected),null);
const pendingOrder={...confirmedOrder,status:"REQUESTED",shippingPaise:null,taxPaise:null,totalPaise:null,shippingQuote:null};
assert.ok(readCheckoutOrder(ack(pendingOrder,{onlineCheckoutAvailable:false}),{...expected,quote:pendingQuote}));
assert.equal(readCheckoutOrder(ack(pendingOrder),{...expected,quote:pendingQuote}),null);
const domesticOrder={...confirmedOrder,deliveryCountry:"IN",shippingPaise:0,taxPaise:0,totalPaise:expectedSubtotal,shippingQuote:{kind:"DOMESTIC_INCLUDED",country:"IN",postalCode:"452001",shippingPaise:0,taxPaise:0,carrier:"Domestic seller fulfilment",dutiesMode:"INCLUDED",expiresAt:null,rateVersions:[]}};
assert.ok(readCheckoutOrder(ack(domesticOrder),{country:"IN",postalCode:"452001",subtotalPaise:expectedSubtotal,quote:null}));
assert.equal(readCheckoutOrder(ack({...domesticOrder,shippingPaise:1}),{country:"IN",postalCode:"452001",subtotalPaise:expectedSubtotal,quote:null}),null);
for(const [status,errorKey] of [[401,"sessionExpired"],[403,"sessionExpired"],[409,"changed"],[422,"invalid"],[429,"limited"],[500,"uncertain"],[503,"uncertain"]])assert.equal(checkoutErrorKey(status),errorKey);
const copyKeys=Object.keys(checkoutCopy.en).sort();
for(const locale of ["en","hi","hinglish"]){assert.deepEqual(Object.keys(checkoutCopy[locale]).sort(),copyKeys);assert.ok(Object.values(checkoutCopy[locale]).every(v=>typeof v==="string"&&v.trim().length>0));}
console.log("CART_RESPONSE_CONTRACT_AND_LOCALIZATION_PASS",JSON.stringify({localizedMessages:copyKeys.length,locales:3}));

assert.equal(checkoutPostalHint("IN",true,"hi"),checkoutCopy.hi.pinHint);
assert.equal(checkoutPostalHint("US",true,"hinglish"),checkoutCopy.hinglish.zipHint);
assert.equal(checkoutPostalHint("AE",false,"hi"),checkoutCopy.hi.postalOptional);
assert.equal(checkoutCountryLabel("IN","India","en"),"India");
assert.equal(checkoutCountryLabel("IN","India","hi"),"भारत");
assert.equal(checkoutCountryLabel("not-a-code","Unknown","hi"),"Unknown");
for(const path of ["components/shop/cart-page-client.tsx","components/shop/shop-order-pay-button.tsx","components/shop/quote-cart-controls.tsx"]){
 const source=readFileSync(path,"utf8");
 assert.ok(source.includes("checkoutDisplayCopy(apiLocale,preview?.code,preview?.reviewedCheckoutCopy)"),path+" must use selected language");
 for(const match of source.matchAll(/\bcopy\.([A-Za-z][A-Za-z0-9]*)/g))assert.ok(match[1] in checkoutCopy.en,path+" missing copy key "+match[1]);
}
console.log("SHOP_CHECKOUT_LOCALIZED_UI_CONTRACT_PASS");

import {validCheckoutIntent,readCartIntent,checkoutIntentAlreadyUsed} from "../lib/shop/checkout-contract.ts";
import {shopOrderIntentId} from "../lib/shop/order-intent.ts";
const fixtureIntent="63c576ba-7523-4e44-a8b0-f3929d888908",fixtureFingerprint=cartFingerprint([{productId:"sku-a",quantity:1}]);
assert.ok(validCheckoutIntent(fixtureIntent));
for(const bad of [null,"",{},"63c576ba-7523-1e44-a8b0-f3929d888908","63c576ba-7523-4e44-78b0-f3929d888908"])assert.equal(validCheckoutIntent(bad),false);
assert.equal(readCartIntent({version:1,fingerprint:fixtureFingerprint,intent:fixtureIntent},fixtureFingerprint),fixtureIntent);
assert.equal(readCartIntent({version:1,fingerprint:"different",intent:fixtureIntent},fixtureFingerprint),null);
assert.equal(readCartIntent({version:2,fingerprint:fixtureFingerprint,intent:fixtureIntent},fixtureFingerprint),null);
assert.equal(readCartIntent({version:1,fingerprint:fixtureFingerprint,intent:"bad"},fixtureFingerprint),null);
const same=shopOrderIntentId("fixture-user",fixtureIntent);
assert.match(same,/^shop_[a-f0-9]{64}$/);
assert.equal(shopOrderIntentId("fixture-user",fixtureIntent.toUpperCase()),same);
assert.notEqual(shopOrderIntentId("another-user",fixtureIntent),same);
assert.notEqual(shopOrderIntentId("fixture-user","63c576ba-7523-4e44-a8b0-f3929d888909"),same);
assert.throws(()=>shopOrderIntentId("fixture-user","bad"));
assert.equal(checkoutIntentAlreadyUsed(409,{details:{code:"ORDER_INTENT_ALREADY_USED"}}),true);
for(const v of [null,{}, {details:{code:"STALE_QUOTE"}}])assert.equal(checkoutIntentAlreadyUsed(409,v),false);
assert.equal(checkoutIntentAlreadyUsed(200,{details:{code:"ORDER_INTENT_ALREADY_USED"}}),false);
const orderSource=readFileSync("app/api/commerce/orders/route.ts","utf8");
assert.ok(orderSource.includes("shopOrderIntentId(user.id,input.checkoutIntent)")&&orderSource.includes("where:{id:intentId,userId:user.id}")&&orderSource.includes("...(intentId?{id:intentId}:{})"));
assert.ok(orderSource.indexOf("pg_advisory_xact_lock")<orderSource.indexOf("throw new OrderIntentConflict(existing.id)")&&orderSource.indexOf("throw new OrderIntentConflict(existing.id)")<orderSource.indexOf("const recent=await tx.shopOrder.count"));
console.log("DURABLE_SHOP_ORDER_INTENT_CONTRACT_PASS; NO_SCHEMA_CHANGE");

assert.equal(postalRequired("BH"),true);
assert.equal(postalRequired("OM"),true);
for(const [country,postal,expected] of [["BH","",false],["BH","317",true],["BH","1200",true],["BH","1300",false],["BH","ABC",false],["OM","",false],["OM","133",true],["OM","1234",false]])assert.equal(validPostal(country,postal),expected,country+" "+postal);
assert.equal(hasPublishedPostalPolicy("AR"),false);
assert.equal(validPostal("AR","1234"),true);
assert.equal(computeShipping("AR","1234",lines,rates.map(r=>({...r,country:"AR"})),now).kind,"QUOTE_REQUIRED");
for(const rateVersions of [[],[123],["same:1","same:1"]])assert.equal(shippingPayable({...order,shippingQuote:{...q.snapshot,rateVersions}},now),false);
assert.equal(shippingPayable({...order,subtotalPaise:-100,totalPaise:order.shippingPaise+order.taxPaise-100},now),false);
assert.equal(shippingPayable({...order,deliveryCountry:"AR",postalCode:"1234",shippingQuote:{...q.snapshot,kind:"MANUAL_QUOTE",country:"AR",postalCode:"1234",rateVersions:[]}},now),true);
const adminRateSource=readFileSync("app/api/admin/shop-shipping/route.ts","utf8");
assert.ok(adminRateSource.includes("!hasPublishedPostalPolicy(input.country)"));
console.log("POSTAL_POLICY_AND_SNAPSHOT_GUARDS_PASS");

const savedDomestic={deliveryCountry:"IN",postalCode:"452001",subtotalPaise:domestic.subtotalPaise,shippingPaise:0,taxPaise:0,totalPaise:domestic.totalPaise,shippingQuote:domestic.snapshot};
assert.equal(shippingPayable(savedDomestic,now),true);
assert.equal(shippingPayable({...savedDomestic,shippingQuote:null},now),true);
for(const patch of [{kind:"MANUAL_QUOTE"},{postalCode:"560001"},{taxPaise:100},{dutiesMode:"RECIPIENT_MAY_PAY"},{expiresAt:"2027-01-01"}]){
 assert.equal(shippingPayable({...savedDomestic,shippingQuote:{...domestic.snapshot,...patch}},now),false);
}
assert.equal(shippingPayable({...savedDomestic,taxPaise:100,totalPaise:domestic.totalPaise+100},now),false);
console.log("DOMESTIC_SNAPSHOT_AND_LEGACY_COMPATIBILITY_PASS");
for(const code of ['ta','bn','ar','es']){assert.deepEqual(Object.keys(checkoutPreviewCopy[code]).sort(),Object.keys(checkoutCopy.en).sort());assert.deepEqual(checkoutDisplayCopy('en',code),checkoutPreviewCopy[code]);assert.equal(checkoutPostalHint('IN',true,'en',code),checkoutPreviewCopy[code].pinHint);}
for(const code of [undefined,'__proto__','constructor','unknown'])assert.deepEqual(checkoutDisplayCopy('hi',code),checkoutCopy.hi);
console.log('CHECKOUT_PREVIEW_RUNTIME_PARITY_PASS');
