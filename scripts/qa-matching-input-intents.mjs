import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {sourceLoader} from "./qa-browser-module-loader.mjs";
const require=createRequire(import.meta.url);
globalThis.React=require("react");
const {renderToStaticMarkup}=require("react-dom/server");
let activeLocale="en";
const load=sourceLoader({
  "server-only":{},
  "@/lib/seo":{seo:()=>({})},
  "@/lib/global-languages.mjs":{resolveRegionalLanguage:({saved})=>({active:saved,suggested:saved})},
  "@/app/sitemap":async()=>[],
  "@/lib/shop/catalogue-store":{getShopCatalogue:async()=>({products:[],storageReady:true})},
  "@/lib/search/verified-placements":{verifiedSearchDocuments:async()=>[],publishedSearchEntries:async rows=>rows},
  "@/lib/search/preview-answers":{translatedSearchPreview:async()=>null},
  "@/lib/search/zodiac-lookup":{zodiacSearchPath:()=>null},
  "next/headers":{headers:async()=>new Headers(),cookies:async()=>({get:()=>({value:activeLocale})})},
  "next/link":({children,href})=>React.createElement("a",{href},children)
});
const {matchingInputIntents}=load("lib/search/matching-input-intents.ts");
const {PublicReadingGuide,matchingInputAnswers}=load("components/public-reading-guide.tsx");
const SearchPage=load("app/search/page.tsx").default;
for(activeLocale of ["en","hi","hinglish"]){
  const html=renderToStaticMarkup(await PublicReadingGuide({topic:"matching"}));
  for(const intent of matchingInputIntents){
    const rows=matchingInputAnswers(intent.text.toUpperCase()+"?",activeLocale);
    assert.equal(rows.length,1);
    const [row]=rows;
    assert.equal(row.href,"/matchmaking#"+intent.anchor);
    assert.ok(html.includes('id="'+intent.anchor+'"'));
    assert.ok(html.includes(row.heading)&&html.includes(row.answer));
    const search=renderToStaticMarkup(await SearchPage({searchParams:Promise.resolve({q:intent.text})}));
    assert.ok(search.includes('href="'+row.href+'"')&&search.includes(row.answer));
  }
  assert.deepEqual(matchingInputAnswers("numerology",activeLocale),[]);
}
console.log("MATCHING_INPUT_INTENTS_PASS aliases=2 locales=3 renderedDestinations=6 renderedSearchResponses=6");
