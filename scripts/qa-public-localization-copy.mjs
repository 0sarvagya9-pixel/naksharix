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
const gallery=read("components/home/approved-gallery-home.tsx"),zodiac=read("components/home/editorial-home.tsx"),footer=read("components/footer.tsx");
for(const [source,needle] of [[gallery,'tx(card.copy)'],[gallery,'tx("Discover your")'],[gallery,'tx(subtitle)'],[zodiac,'tx(slide.body)'],[zodiac,'tx(item.copy)'],[zodiac,'tx(eyebrow)'],[zodiac,'tx("Discover what the sky")'],[footer,'tx(link.label)']])assert.ok(source.includes(needle),needle);
console.log(JSON.stringify({result:"PUBLIC_COPY_STRUCTURE_PASS",locales:Object.keys(data.packs).length,sharedSourceKeys:keys.length,hindiSourceKeys:Object.keys(data.packs.hi).length,entries,independentReview:0}));
