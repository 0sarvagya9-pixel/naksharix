import assert from "node:assert/strict";
import fs from "node:fs";
const read=path=>fs.readFileSync(path,"utf8");
const data=JSON.parse(read("lib/localization/public-copy.json"));
assert.equal(data.status,"DRAFT_NATIVE_REVIEW_REQUIRED");
const keys=data.sharedKeys;
assert.ok(keys.length>=90);
let entries=0;
for(const [locale,copy] of Object.entries(data.packs)){
  assert.ok(keys.every(key=>Object.hasOwn(copy,key)),locale+" shared copy missing");
  for(const source of Object.keys(copy)){
    const value=copy[source];
    assert.ok(typeof value==="string"&&value.trim()&&!value.includes("\uFFFD"),locale+":"+source);
    assert.deepEqual(value.match(/\d+/g)??[],source.match(/\d+/g)??[],locale+":"+source);
    if(source.includes("Naksharix"))assert.ok(value.includes("Naksharix"));
    entries++;
  }
}
const expansion=JSON.parse(read("lib/localization/public-copy-expansion.json"));
const approvedSources=new Set(Object.values(data.packs).flatMap(pack=>Object.keys(pack)));
assert.equal(expansion.status,"DRAFT_NATIVE_REVIEW_REQUIRED");
let expansionCount=0;
for(const [locale,pack] of Object.entries(expansion.packs)){
 assert.ok(Object.keys(pack).length>=40,locale);
 for(const [source,translated] of Object.entries(pack)){
  assert.ok(approvedSources.has(source),locale+":"+source);
  assert.ok(translated.trim()&&!/[\u0000-\u0008\uFFFD]/u.test(translated));
  assert.deepEqual(translated.match(/\d+/g)??[],source.match(/\d+/g)??[]);
  expansionCount++;
 }
}
const copyBoundary=read("lib/localization/public-copy.ts");
assert.ok(copyBoundary.includes("const activePreview=previewEnabled?preview:undefined"));
assert.ok(copyBoundary.includes("activePreview&&Object.hasOwn(draftPacks,active)"));
assert.ok(copyBoundary.includes("return key&&activePreview?activePreview.copy[key]:source"));
for(const code of ["de","fr","pt","ru","ja","zh-Hans","te","kn","ml","pa","ur","ne"])assert.ok(Object.hasOwn(expansion.packs,code),code+" curated draft pack missing");
console.log(JSON.stringify({result:"CURATED_PUBLIC_DRAFTS_PASS",locales:Object.keys(expansion.packs).length,entries:expansionCount,independentReview:0}));
const gallery=read("components/home/approved-gallery-home.tsx"),zodiac=read("components/home/editorial-home.tsx"),footer=read("components/footer.tsx");
for(const [source,needle] of [[gallery,'tx(card.copy)'],[gallery,'tx("Discover your")'],[gallery,'tx(subtitle)'],[zodiac,'tx(slide.body)'],[zodiac,'tx(item.copy)'],[zodiac,'tx(eyebrow)'],[zodiac,'tx("Discover what the sky")'],[footer,'tx(link.label)']])assert.ok(source.includes(needle),needle);
const kundli=read("app/kundli/page.tsx"),form=read("components/kundli-form.tsx"),panchang=read("app/panchang/page.tsx"),horoscope=read("app/horoscope/page.tsx");
for(const [s,marker] of [[kundli,'tx("Kundli Generator")'],[form,'if(!preview)setLocale(value)'],[form,'latitude: resolvedLocation.latitude'],[panchang,'data-panchang-value={label}'],[panchang,'calculatePremiumPanchang({'],[horoscope,'preview?.signs[sign.slug]']])assert.ok(s.includes(marker),marker);
assert.ok(!form.includes("navigator.geolocation"),"Device location must not alter birth details");
assert.ok(!zodiac.includes("key={tx("),"Language changes must not change React keys");
console.log(JSON.stringify({result:"PUBLIC_COPY_STRUCTURE_PASS",locales:Object.keys(data.packs).length,sharedSourceKeys:keys.length,hindiSourceKeys:Object.keys(data.packs.hi).length,entries,independentReview:0}));
