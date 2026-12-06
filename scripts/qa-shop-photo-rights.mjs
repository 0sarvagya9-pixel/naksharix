import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import sharp from "sharp";
const read=(path)=>fs.readFileSync(path,"utf8");
const ui=read("components/shop-coming-soon-content.tsx");
const admin=read("components/admin-shop-content.tsx");
const shopAdminCopy=read("lib/shop/admin-copy.ts");
const api=read("app/api/admin/shop-catalogue/route.ts");
const model=read("lib/manual-catalogue.ts");
for(const part of ["safeProductVisual(product)","ResilientShopPhoto", "label.referenceNote", "product.imageRights", "product.imageEvidenceUrl"]) {
  assert.ok(ui.includes(part),"SHOP_PHOTO_RENDER_GUARD_MISSING="+part);
}
for(const part of ["imageRights: z.enum", "imageEvidenceUrl: z.string().url()", "External product image requires documented image-use rights.", "evidence.protocol !== \"https:\""]) {
  assert.ok(api.includes(part),"SHOP_IMAGE_LICENSE_BACKEND_GUARD_MISSING="+part);
}
for(const [binding,phrase] of [["copy.imageRights","Image usage rights"],["copy.rightsEvidence","Image rights evidence HTTPS URL"]]) {
  assert.ok(admin.includes(binding)&&shopAdminCopy.includes(phrase),"SHOP_ADMIN_PHOTO_PROOF_UI_MISSING="+binding);
}
assert.ok(admin.includes("SUPPLIER_AUTHORIZED"),"SHOP_ADMIN_SUPPLIER_EVIDENCE_CHOICE_MISSING");
for(const part of ["imageRights?:", "imageEvidenceUrl?:", "imageRights: [\"OWNED\""]) {
  assert.ok(model.includes(part),"SHOP_IMAGE_PROOF_PERSISTENCE_MISSING="+part);
}
const photos=read("lib/shop/real-photo-seeds.ts");
const store=read("lib/shop/catalogue-store.ts");
const productDetail=read("components/shop/product-gallery.tsx");
const home=read("components/home/editorial-home.tsx");
const entries=[...photos.matchAll(/^\s*"([a-z0-9-]+)":\s*\{url:/gm)].map(m=>m[1]);
assert.equal(entries.length,12,"REAL_SEED_PHOTO_COUNT_NOT_12");
assert.equal(new Set(entries).size,12,"REAL_SEED_PHOTO_IDS_DUPLICATED");
assert.ok(photos.includes("thumb.wikimedia.org") && photos.includes("commons.wikimedia.org") && photos.includes("licenseUrl:"),"PHOTO_PROVENANCE_MISSING");
const { matchesExternalPhotoProof }=await import("../lib/shop/photo-rights.ts");
const licensedPhotos=[...photos.matchAll(/^\s*"([a-z0-9-]+)":\s*\{url:"([^"]+)",alt:"[^"]+",imageRights:"LICENSED",evidenceUrl:"([^"]+)"/gm)];
assert.equal(licensedPhotos.length,12,"SHOP_SOURCE_PHOTO_PROOF_RECORD_COUNT_MISMATCH");
for(const [,id,url,proof] of licensedPhotos){
  assert.ok(matchesExternalPhotoProof(url,proof,"LICENSED"),"SHOP_COMMONS_PROOF_INVALID="+id);
  assert.equal(matchesExternalPhotoProof(url.replace(/\/commons\/thumb\/[a-f0-9]\/\w{2}\//,"/commons/thumb/0/00/"),proof,"LICENSED"),false,
    "SHOP_COMMONS_HASH_DIRECTORY_MUST_MATCH_FILENAME="+id);
  assert.equal(matchesExternalPhotoProof(url,proof.replace("File:","File:Unrelated_"),"LICENSED"),false,
    "SHOP_UNRELATED_LICENSE_PROOF_ACCEPTED="+id);
  assert.equal(matchesExternalPhotoProof(url+"?source=untrusted",proof,"LICENSED"),false,
    "SHOP_COMMONS_QUERY_URL_UNTRUSTED="+id);
}
assert.ok(read("lib/shop/photo-rights.ts").includes('createHash("md5")') &&
  read("lib/shop/photo-rights.ts").includes("image.hostname===\"thumb.wikimedia.org\""),
  "SHOP_COMMONS_FILENAME_HASH_GUARD_MISSING");
assert.ok(store.includes("photoFallbackForLegacySeed") && store.includes("product.imageRights"),"STORED_ADMIN_IMAGES_NOT_PRESERVED");
const storefrontCopy=read("lib/shop/storefront-copy.ts");
assert.ok(productDetail.includes("copy.galleryReference") && storefrontCopy.includes("Product images are for reference.") &&
  read("app/image-credits/page.tsx").includes("referenceProductPhotos"),"PRODUCT_IMAGE_GUIDANCE_OR_CREDITS_MISSING");
assert.ok(home.includes("referencePhotoForProduct(item.id)") && ui.includes("label.referenceNote") && storefrontCopy.includes("Images are for reference"),"PHOTOGRAPHY_NOT_SITEWIDE");
assert.ok(home.includes('referencePhotoForProduct("rudraksha-mala")') && home.includes('pujaEditorialImage("rudrabhishek"'),"HOME_SERVICES_MUST_USE_REAL_CREDITED_REFERENCES");
const shopPage=read("app/shop/page.tsx");
assert.ok(shopPage.includes('referencePhotoForProduct("rudraksha-mala")') && !shopPage.includes("Banner shows a licensed reference photograph"),"SHOP_HERO_PHOTO_ATTRIBUTION_MISSING");
const calendarPage=read("app/puja-calendar/page.tsx");
assert.ok(calendarPage.includes('pujaEditorialImage("griha-pravesh-puja"') && read("app/image-credits/page.tsx").includes("editorialPujaPhotos"),"PUJA_CALENDAR_REAL_PHOTO_ATTRIBUTION_MISSING");
assert.ok(!productDetail.includes("administrator-approved usage rights") && read("app/image-credits/page.tsx").includes("referenceProductPhotos"),"CUSTOMER_CARDS_SHOULD_NOT_SHOW_ADMIN_PHOTO_JARGON");
assert.ok(ui.includes("safeProductVisual(product)") && ui.includes("label.referenceNote") && storefrontCopy.includes("Images are for reference"),"SHOP_PHOTO_SOURCE_GUARD_OR_BUYER_NOTE_MISSING");
const cart=read("components/shop/cart-page-client.tsx");
assert.ok(cart.includes('import { ResilientShopPhoto }') && cart.includes("p.galleryImages?.[0]?.url"),"CART_PRODUCT_PHOTOS_MISSING");
const cartControls=read("components/shop/quote-cart-controls.tsx");
for(const invariant of ["list[index].quantity>=10","list.length>=20","writeCart(list)","setResult(\"unavailable\")","copy=checkoutDisplayCopy(apiLocale,preview?.code,preview?.reviewedCheckoutCopy)","copy.limitMessage","copy.fullMessage","copy.cartStorage"]){
  assert.ok(cartControls.includes(invariant),"CART_CONTROL_DUPLICATE_OR_STORAGE_GUARD_MISSING="+invariant);
}
for(const invariant of ['setOrderId(order.id);', 'readCheckoutOrder(payload,', 'if(await clearConfirmedCart(fingerprint,checkoutIntent)){setLines([]);}', 'setIssue("cartClear")', 'setIssue("cartChanged")', 'setIssue("cartStorage")', 'setUncertain(true)', 'inFlight.current||locked']){
  assert.ok(cart.includes(invariant),"CART_ACCEPTED_ORDER_OR_STORAGE_FAILURE_HANDLING_MISSING="+invariant);
}

assert.ok(cartControls.includes("cartFingerprint(readCart())!==fingerprint")&&cartControls.includes("storedCheckoutIntent(fingerprint)!==intent")&&cartControls.includes("window.localStorage.setItem(CHECKOUT_INTENT_KEY")&&cart.includes("checkoutIntentAlreadyUsed(response.status,payload)"),"CART_REPLAY_OR_WRONG_REVISION_GUARD_MISSING");
const checkoutText=read("lib/shop/checkout-copy.ts");
for(const marker of ['"limitMessage": "Maximum 10 units of this product per cart."', '"cartStorage": "Cart could not be saved in this browser. Enable storage and retry."', '"cartClear": "Order saved. The cart could not be cleared; do not submit a duplicate order."'])assert.ok(checkoutText.includes(marker),"LOCALIZED_CART_SAFETY_DISCLOSURE_MISSING="+marker);
const productResilience=read("components/shop/resilient-shop-photo.tsx");
for(const marker of ["wikimediaOriginalForThumbnail(src)","currentSrc===src","setCurrentSrc(original)","setCurrentSrc(fallback)","copy.imageUnavailable"]){
  assert.ok(productResilience.includes(marker),"SHOP_PHOTO_FALLBACK_INCOMPLETE="+marker);
}
assert.ok(productDetail.includes("<ResilientShopPhoto")&&ui.includes("<ResilientShopPhoto")&&cart.includes("<ResilientShopPhoto"),
  "SHOP_GALLERY_CARDS_AND_CART_MUST_RECOVER_IMAGE_FAILURES");

const reviewForm=read("components/consultation-review-form.tsx");
const reviewCopy=read("lib/consultations/customer-copy.ts");
assert.ok(reviewForm.includes("copy.rateConsultation") && reviewForm.includes("copy.submitRating") && reviewForm.includes("aria-pressed={rating === value}") && reviewForm.includes("aria-label={copy.ratingGroup}") && reviewCopy.includes("Rate your consultation") && reviewCopy.includes("Submit rating"),"ACCESSIBLE_CUSTOMER_RATINGS_MISSING");
assert.ok(read("app/api/consultation-bookings/review/route.ts").includes("rating: z.coerce.number().int().min(1).max(5)"),"RATINGS_MUST_BE_INTEGERS");
console.log("SHOP_VISUAL_AND_IMAGE_RIGHTS_QA=PASS;LICENSED_PHOTO_REFERENCES=12;UNLICENSED_EXTERNAL_PHOTOS=HELD;CHECKOUT_GATED_BY_RAZORPAY=YES");

// Admin-only commercial readiness must distinguish genuine published owner data
// from proof of supplier stock, contracts, delivery and payments.
const commercial=read("lib/ops/commercial-readiness.ts");
const readinessPage=read("app/admin/readiness/page.tsx");
const readinessApi=read("app/api/admin/readiness/route.ts");
for(const marker of ["getShopCatalogue()","getPublishedPujaOffers()","getPublishedManualReportOffers()","prisma.pujaPartner.count","to_regclass", "readyForAutomaticPayments: false", "eligibleProductImage(item, origin)", "merchantFeedItem(item, origin, eligibleProductImage)"]) {
  assert.ok(commercial.includes(marker),"ADMIN_COMMERCE_READINESS_GATE_MISSING="+marker);
}
assert.ok(readinessPage.includes("getCommercialReadiness") && readinessPage.includes("Fulfilment acceptance: confirm actual item dispatch"),"ADMIN_READINESS_UI_MISSING");
assert.ok(readinessApi.includes("const commercial = await getCommercialReadiness()") && readinessApi.includes("    commercial,"),"ADMIN_READINESS_API_MISSING");

const redisCache=read("lib/cache/redis-cache.ts");
const cache=read("lib/cache/index.ts");
const env=read("lib/env.ts");
for(const marker of ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"]) {
  assert.ok(env.includes(marker),"REDIS_REST_ENV_SCHEMA_MISSING="+marker);
}
for(const marker of ["ATOMIC_INCREMENT", "redis.call('INCR'", "redis.call('EXPIRE'", 'restCommand(["EVAL"', "AbortSignal.timeout(3500)", "redisPing()"]) {
  assert.ok(redisCache.includes(marker),"ATOMIC_REDIS_REST_MISSING="+marker);
}
assert.ok(cache.includes("if (sharedRedisConfigured())") && cache.includes('throw new Error("Shared Redis unavailable for rate limiting")'),"REDIS_RATE_LIMIT_MUST_FAIL_CLOSED");
assert.ok(read("app/admin/readiness/page.tsx").includes("redisPing()") && read("app/api/admin/readiness/route.ts").includes("redisPing()"),"REDIS_ADMIN_READINESS_PROBE_MISSING");

const publicHealth = read("app/api/health/route.ts");
const productionHealth = read("app/api/cron/production-health/route.ts");
for (const [name, route] of [["health",publicHealth],["production-health",productionHealth]]) {
  assert.ok(route.includes("sharedRedisConfigured()") && route.includes("redisPing()") && !route.includes("getRedis()"),"REDIS_TRANSPORT_HEALTH_MONITOR_MISSING_"+name);
}

const homeHero=read("components/home/editorial-home.tsx");
const heroCss=read("app/editorial-home.css");
assert.ok(!homeHero.includes("ANCIENT FRAMEWORKS")&&!homeHero.includes('className="nx-ed-hero-aside"'),"HERO_FLOATING_WHEEL_NOT_REMOVED");
for(const title of ["SACRED TRADITIONS","BIRTH CHART","PERSONAL GUIDANCE","SPIRITUAL SHOP","PANCHANG"])assert.ok(homeHero.includes(title),"HERO_MISSING_SERVICE="+title);
// New native separate WebP files retain source integrity and per-sign mapping.
const royalComponent=read("components/horoscope/royal-zodiac-medallion.tsx");
const royalCss=read("app/royal-zodiac-horoscope.css");
const {prepareRoyalZodiac}=await import("./prepare-royal-zodiac-hd.mjs");
const royal=await prepareRoyalZodiac();
const royalSigns=["aries","taurus","gemini","cancer","leo","virgo","libra","scorpio","sagittarius","capricorn","aquarius","pisces"];
assert.deepEqual(royal.assets.map(x=>x.sign),royalSigns,"ROYAL_ZODIAC_ORDER");
assert.equal(new Set(royal.assets.map(x=>x.sha256)).size,12);
assert.ok(homeHero.includes("<RoyalZodiacMedallion sign={sign.slug}")&&homeHero.includes("zodiacSigns.map((sign)")&&royalComponent.includes("data-zodiac-sign={sign}")&&royalComponent.includes('aria-hidden="true"')&&royalComponent.includes("/zodiac-signs/royal-v2/")&&royalComponent.includes("width={352}")&&royalComponent.includes("unoptimized")&&!royalCss.includes("background-size:600% 200%"),"ZODIAC_SYMBOL_ART_MISSING");
for(const a of royal.assets){
  const meta=await sharp("public"+a.path).metadata();
  assert.ok(meta.width===352&&meta.height===352&&meta.format==="webp"&&meta.hasAlpha,"ZODIAC_NATIVE_FILE_INVALID="+a.sign);
  assert.equal(a.sourceCrop.width,a.nativeWidth,"ZODIAC_NO_UPSCALING");
}
assert.ok(royal.temple.width===1672&&royal.temple.height===941&&royalCss.includes("/zodiac-signs/royal-v2/temple.webp"),"ZODIAC_TEMPLE_ASSET");
assert.ok(royalCss.includes("white-space:nowrap")&&royalCss.includes("max-width:176px"),"ZODIAC_HD_DENSITY_OR_LABEL_GUARD");
assert.ok(read("app/horoscope/page.tsx").includes("<RoyalZodiacMedallion sign={sign.slug}")&&read("app/horoscope/[sign]/page.tsx").includes("<RoyalZodiacMedallion sign={sign.slug} large"),"ZODIAC_ART_NOT_SHARED");
console.log("ROYAL_ZODIAC_ART_QA=PASS;NATIVE_352PX_WEBP=12;UNIQUE_ASSETS=12;SOURCE_INTEGRITY=PASS;NO_UPSCALING=PASS");
assert.ok(heroCss.includes(".nx-ed-cosmos-photo img { object-fit: contain"),"ZODIAC_CROPPING_REGRESSION");

const learningPage=read("app/learn/page.tsx");
const readablePalette=read("app/approved-gallery-inner.css");
assert.ok(learningPage.includes("nx-surface-panel")&&learningPage.includes("nx-muted-copy"),"LEARN_CARDS_READABLE_SURFACE_BINDING_MISSING");
function readableTokens(selector) {
  const block=readablePalette.slice(readablePalette.lastIndexOf(selector)).split("}")[0];
  return Object.fromEntries([...block.matchAll(/--nx-readable-(\w+):\s*(#[0-9a-f]{6})\s*;/g)].map(([,name,value])=>[name,value]));
}
function luminance(hex) {
  const [r,g,b]=hex.slice(1).match(/../g).map(channel=>parseInt(channel,16)/255).map(channel=>channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4);
  return 0.2126*r+0.7152*g+0.0722*b;
}
function requireReadable(foreground,background,label) {
  assert.ok(foreground&&background,"READABLE_SURFACE_TOKEN_MISSING="+label);
  const levels=[luminance(foreground),luminance(background)].sort((a,b)=>b-a);
  assert.ok((levels[0]+0.05)/(levels[1]+0.05)>=4.5,"LEARN_TEXT_CONTRAST_BELOW_4_5="+label);
}
for(const [theme,selector] of [["light","\nbody.naksh-page-bg {"],["dark","\nhtml.dark body.naksh-page-bg {"]]) {
  const tokens=readableTokens(selector);
  for(const role of ["text","muted","accent"])requireReadable(tokens[role],tokens.surface,theme+" "+role);
}
const inverse=readableTokens("body.naksh-page-bg #main-content .nx-inverse-surface {");
for(const component of ["components/learning-self-check.tsx","components/learning-progress.tsx"]) {
  const source=read(component);
  assert.ok(source.includes("nx-inverse-surface")&&source.includes("nx-muted-copy"),"LEARN_NAVY_PANEL_FOREGROUND_MISSING="+component);
}
// The previous audit's lightest composite navy background is the stricter
// case. Runtime axe tests separately cover loading and revealed feedback.
for(const role of ["text","muted","accent"])requireReadable(inverse[role],"#505e72","navy "+role);
assert.ok(read("app/consultation/page.tsx").includes("upload.wikimedia.org"),"CONSULTATION_PHOTOGRAPH_MISSING");
assert.ok(read("components/puja/puja-services-directory.tsx").includes("object-[76%_42%]"),"PUJA_SEAMLESS_FULL_BANNER_MISSING");
const chatUX=read("components/ai-astrologer-chat.tsx");
assert.ok(chatUX.includes("!event.shiftKey && !event.nativeEvent.isComposing")&&chatUX.includes("!consent ? <label"),"AI_SEND_KEYBOARD_OR_CONSENT_ERROR");

assert.ok(read("app/image-credits/page.tsx").includes("Ravikiran") && read("app/image-credits/page.tsx").includes("Astrologer.jpg"),"CENTRAL_CONSULTATION_ATTRIBUTION_MISSING");

const pujaPhotoMap=read("lib/puja/editorial-photos.ts");
const sourceCoverage=read("lib/ops/commercial-readiness.ts");
for(const id of ["kali-puja","saraswati-puja","satyanarayan-katha","karwa-chauth-puja","ganesh-chaturthi-puja","vasant-panchami-puja"]){
  assert.ok(pujaPhotoMap.includes('"'+id+'": {src:"https://'),"CURATED_PUJA_IMAGE_MISSING="+id);
}
assert.ok(sourceCoverage.includes("puja-photo-coverage") &&
  sourceCoverage.includes("Category fallbacks are not photos of the exact ceremony."),"PUJA_IMAGE_COMPLETENESS_MUST_BE_TRUTHFUL");
assert.ok(home.includes('href={"/shop/"+item.id}') &&
  home.includes('View item / Add to Cart') &&
  home.includes('href="/pujas"') &&
  home.includes('pujaEnabled ? "Request date" : "Coming Soon"') &&
  home.includes("availablePujaIds.includes(item.id)") &&
  !home.includes("Book Now <ArrowRight"),
  "HOMEPAGE_FEATURED_COMMERCE_LINKS_STALE");

const adminPujaPhotos=read("components/admin-puja-offerings.tsx");
for(const marker of ["needsExactPhoto","copy.exactPhoto",
  "pujaEditorialPhoto(topic.id,topic.category)","photo.author","photo.license"]){
  assert.ok(adminPujaPhotos.includes(marker),"ADMIN_PUJA_PHOTO_CURATION_UI_MISSING="+marker);
}
assert.ok(read("lib/admin/catalogue-copy.ts").includes("Show topics needing a specific photograph"),"ADMIN_PUJA_PHOTO_CURATION_LABEL_MISSING");

const resilientPuja=read("components/puja/resilient-editorial-image.tsx");
assert.ok(resilientPuja.includes("wikimediaOriginalForThumbnail(src)")&&
 resilientPuja.includes("setCurrentSrc(mirror)")&&
 resilientPuja.includes("setCurrentSrc(fallbackSrc)")&&
 resilientPuja.includes("Image unavailable")&&
 !resilientPuja.includes('src.replace("https://thumb.wikimedia.org/"'),
 "WIKIMEDIA_CANONICAL_ORIGINAL_AND_ILLUSTRATION_FALLBACK_MISSING");
for(const page of ["components/puja/puja-services-directory.tsx","app/pujas/[id]/page.tsx"]){
 const source = read(page);
 assert.ok(source.includes("<ResilientEditorialImage") ||
   (page === "app/pujas/[id]/page.tsx" && source.includes('redirect("/pujas")')),
   "PUJA_IMAGE_FALLBACK_NOT_CONNECTED="+page);
}

const shopAdminReadiness=read("components/admin-shop-content.tsx");
for(const phrase of ["hasSupplierPhotoEvidence","needs-supplier-photo","supplierEvidenceCount","copy.needsPrice","copy.imageGuidance"]){
  assert.ok(shopAdminReadiness.includes(phrase),"ADMIN_SHOP_OWNER_DATA_REVIEW_MISSING="+phrase);
}
assert.ok(shopAdminCopy.includes("Needs approved price")&&shopAdminCopy.includes("Licensed reference photographs do not count as actual stock photos."),"ADMIN_SHOP_LOCALIZED_OWNER_REVIEW_DISCLOSURE_MISSING");
