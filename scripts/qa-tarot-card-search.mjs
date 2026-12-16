import assert from "node:assert/strict";
import { sourceLoader } from "./qa-browser-module-loader.mjs";

const load = sourceLoader({});
const { tarotCardAnswers } = load("lib/search/tarot-card-answers.ts");
const { tarotReferenceCards, tarotLang } = load("lib/astrology/tarot-reading.ts");
const languages = [
  { base:"en", display:"en", marker:"tarot card", upright:"upright", reversed:"reversed" },
  { base:"hi", display:"hi", marker:"टैरो कार्ड", upright:"सीधा", reversed:"उल्टा" },
  { base:"hinglish", display:"hinglish", marker:"tarot card", upright:"seedha", reversed:"ulta" },
  { base:"en", display:"es", preview:"es", marker:"carta de tarot", upright:"al derecho", reversed:"invertida" },
];
let checked = 0;
for (const {base, display, preview, marker, upright, reversed} of languages) {
  const cards = tarotReferenceCards(display);
  assert.equal(cards.length,22);
  for (const card of cards) {
    const queries = [
      [`${marker} ${card.name}`, null],
      [`${card.name} ${marker} ${upright}`, card.upright],
      [`${marker} ${reversed}: ${card.name}`, card.reversed],
    ];
    for (const [query, expectedAnswer] of queries) {
      const results = tarotCardAnswers(query,base,preview);
      assert.equal(results.length,1,query);
      const [answer] = results;
      assert.equal(answer.href,`/tarot#${card.id}`);
      assert.equal(answer.path,"/tarot");
      assert.equal(answer.locale,tarotLang(display));
      assert.equal(answer.heading,card.name);
      if(expectedAnswer) assert.equal(answer.answer,expectedAnswer);
      else { assert.ok(answer.answer.includes(card.upright));assert.ok(answer.answer.includes(card.reversed)); }
      checked++;
    }
    assert.deepEqual(tarotCardAnswers(card.name,base,preview),[]);
  }
  assert.deepEqual(tarotCardAnswers(`${marker} ${cards[0].name} ${cards[1].name}`,base,preview),[]);
}
for(const query of ["tarot", "sun horoscope", "sunrise tarot calculator", "tarot sun sign", "tarot stock market moon", "sunny tarot", "tarot card meaning", "Tarot The Sun and The Moon", "how many cards in a tarot deck", "tartot death", "tarot the magician conspiracy", "tarot death of the sun"]) assert.deepEqual(tarotCardAnswers(query,"en"),[]);
assert.equal(tarotCardAnswers("TAROT: SUN!","en")[0]?.href,"/tarot#tarot-card-the-sun");
assert.equal(tarotCardAnswers("carta del tarot luna al revés","hi","es")[0]?.answer,tarotReferenceCards("es").find(c=>c.id==="tarot-card-the-moon").reversed);
assert.deepEqual(tarotCardAnswers("carta de tarot El Mago","en"),[]);
assert.deepEqual(tarotCardAnswers("tarot The Magician","hi","es"),[]);
assert.deepEqual(tarotCardAnswers("tarot El Mago","hi",()=>"fr"),[]);
assert.equal(tarotCardAnswers("जादूगर टैरो","hi",()=>"fr")[0]?.locale,"hi");
assert.equal(tarotCardAnswers("What does The Star mean in tarot?","en")[0]?.href,"/tarot#tarot-card-the-star");
assert.equal(tarotCardAnswers("टैरो में तारा का क्या मतलब होता है?","hi")[0]?.href,"/tarot#tarot-card-the-star");
assert.equal(tarotCardAnswers("tarot mein Taara ka kya arth hai","hinglish")[0]?.href,"/tarot#tarot-card-the-star");
assert.equal(tarotCardAnswers("¿Qué significa La Estrella en el tarot?","en","es")[0]?.href,"/tarot#tarot-card-the-star");
console.log(JSON.stringify({cardOrientationQueries:checked,distinctLanguageCardPairs:88,bareNamesRejected:88,locales:languages.map(l=>l.display)}));

assert.deepEqual(tarotCardAnswers("moon sign", "en", "es"), []);
