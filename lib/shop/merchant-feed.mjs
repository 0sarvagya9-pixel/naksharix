// Pure merchant feed generation. No inferred stock, supplier photo, barcode or brand.
function cleanText(value,max){return typeof value==="string"&&value.trim().length>0&&value.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/u.test(value);}
function validGtin(value){
 if(typeof value!=="string"||!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value)||/^0+$/.test(value))return false;
 const digits=value.split("").map(Number),check=digits.pop();let sum=0;
 for(let i=digits.length-1;i>=0;i--)sum+=digits[i]*((digits.length-1-i)%2===0?3:1);
 return (10-sum%10)%10===check;
}
export function validMerchantListing(value){
 if(!value||typeof value!=="object"||Array.isArray(value)||value.confirmed!==true||!["assigned","none"].includes(value.identifiers)||Object.keys(value).some(k=>!["confirmed","identifiers","brand","mpn","gtin"].includes(k)))return false;
 if(value.brand!==undefined&&!cleanText(value.brand,70)||value.mpn!==undefined&&!cleanText(value.mpn,70)||value.gtin!==undefined&&!validGtin(value.gtin))return false;
 const assigned=Boolean(value.gtin||value.brand&&value.mpn);
 return value.identifiers==="assigned"?assigned:!assigned;
}
function publicUrl(value){
 try{const u=new URL(value);return (u.protocol==="https:"||(u.protocol==="http:"&&["localhost","127.0.0.1"].includes(u.hostname)))&&!u.username&&!u.password&&!u.hash?u:null;}catch{return null;}
}
export function merchantFeedItem(product,origin,eligiblePhoto){
 if(!product||product.status!=="active"||!validMerchantListing(product.merchantListing)||!cleanText(product.id,50)||!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(product.id)||!(/^[a-z0-9][a-z0-9-]{0,100}$/).test(product.slug)||!Number.isSafeInteger(product.unitPricePaise)||product.unitPricePaise<100||product.unitPricePaise>100000000||!cleanText(product.name?.en,150)||!cleanText(product.longDescription?.en,5000)||product.category==="report-remedy")return null;
 const site=publicUrl(origin),image=publicUrl(eligiblePhoto(product,origin));
 if(!site||!image||/\.svg$/i.test(image.pathname)||/(?:placeholder|illustration|fallback|reference)/i.test(image.pathname))return null;
 const listing=product.merchantListing;
 return {id:product.id,title:product.name.en.trim(),description:product.longDescription.en.trim(),link:new URL("/shop/"+encodeURIComponent(product.slug),site).href,image:image.href,price:(product.unitPricePaise/100).toFixed(2),brand:listing.brand?.trim(),mpn:listing.mpn?.trim(),gtin:listing.gtin,identifierExists:listing.identifiers==="assigned",availability:"in_stock",condition:"new"};
}
function xmlEscape(value){return String(value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");}
export function renderMerchantFeed(products,origin,eligiblePhoto){
 if(!Array.isArray(products)||!publicUrl(origin))throw new Error("Invalid catalogue snapshot or origin");
 const ids=new Set(),slugs=new Set();
 for(const item of products){if(!item||typeof item.id!=="string"||typeof item.slug!=="string"||ids.has(item.id)||slugs.has(item.slug))throw new Error("Invalid or duplicate catalogue identity");ids.add(item.id);slugs.add(item.slug);}
 const items=products.map(p=>merchantFeedItem(p,origin,eligiblePhoto)).filter(Boolean).sort((a,b)=>a.id.localeCompare(b.id,"en"));
 const tag=(key,value)=>"<g:"+key+">"+xmlEscape(value)+"</g:"+key+">";
 const entries=items.map(p=>"<item>"+[
 tag("id",p.id),tag("title",p.title),tag("description",p.description),tag("link",p.link),tag("image_link",p.image),tag("price",p.price+" INR"),tag("condition",p.condition),tag("availability",p.availability),tag("identifier_exists",p.identifierExists?"yes":"no"),
 ...(p.brand?[tag("brand",p.brand)]:[]),...(p.mpn?[tag("mpn",p.mpn)]:[]),...(p.gtin?[tag("gtin",p.gtin)]:[]),
 tag("included_destination","Free_listings"),tag("excluded_destination","Shopping_ads"),tag("excluded_destination","Display_ads"),tag("excluded_destination","Local_inventory_ads")
 // Do not override account shipping: price-only product shipping suppresses
 // the configured handling/transit times. India delivery is included on site.
 ].join("")+"</item>").join("\n");
 return {xml:'<?xml version="1.0" encoding="UTF-8"?>\n<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0"><channel>\n<title>Naksharix Shop</title><link>'+xmlEscape(new URL("/shop",origin).href)+'</link><description>Verified physical shop products for India</description>\n'+entries+'\n</channel></rss>\n',count:items.length,withheld:products.length-items.length};
}
export function merchantProductSchema(item){
 return {"@context":"https://schema.org","@type":"Product",name:item.title,description:item.description,sku:item.id,image:[item.image],...(item.brand?{brand:{"@type":"Brand",name:item.brand}}:{}),...(item.mpn?{mpn:item.mpn}:{}),...(item.gtin?{["gtin"+item.gtin.length]:item.gtin}:{}),offers:{"@type":"Offer",url:item.link,price:item.price,priceCurrency:"INR",availability:"https://schema.org/InStock",itemCondition:"https://schema.org/NewCondition",seller:{"@type":"Organization",name:"Naksharix"}}};
}
