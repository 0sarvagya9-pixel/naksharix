import { zodiacSigns, type ZodiacSlug } from "./zodiac";

type Rashi = { name: string; hindi: string; example: string };
const names = {
  aries: {name:"Mesha", hindi:"मेष", example:"At 12° the first 30° sector is still in progress. A Moon placed here is in Mesha. The rising sign can be different, even when both positions use the same zodiac."},
  taurus: {name:"Vrishabha", hindi:"वृषभ", example:"A Taurus Moon at 17° is 47° from the start of the zodiac. In a chart with Libra rising, Vrishabha is the Moon sign and Tula is the ascendant."},
  gemini: {name:"Mithuna", hindi:"मिथुन", example:"A chart might show a planet at 2° Gemini. It has passed two complete signs, so its longitude is 62°. The number 2 here is the distance into Mithuna."},
  cancer: {name:"Karka", hindi:"कर्क", example:"The first quarter of the 360° circle ends at 90°. A position of exactly 90° starts Karka. A printed figure rounded up from 89°59′ may need a closer look."},
  leo: {name:"Simha", hindi:"सिंह", example:"The 5 beside a planet in a numbered sign chart can stand for Simha. With Cancer rising, Leo is the second whole-sign house, even though its sign number remains five."},
  virgo: {name:"Kanya", hindi:"कन्या", example:"At 179° the Moon would be 29° into Virgo. A change of one degree reaches the start of Libra. Compare unrounded positions when a chart is close to that boundary."},
  libra: {name:"Tula", hindi:"तुला", example:"At 180° Tula begins directly opposite the start of Mesha. An ascendant at 186° reads as 6° Libra. Its opposite point is 6° Aries."},
  scorpio: {name:"Vrishchika", hindi:"वृश्चिक", example:"At 225° a planet sits halfway through Scorpio. Subtract the 210° starting point to get 15° Vrishchika. This is a position within a sign, independent of house numbering."},
  sagittarius: {name:"Dhanu", hindi:"धनु", example:"A position of 248°30′ lies 8°30′ inside Dhanu. In decimal notation that same position is 248.5°, since 30 arcminutes make half a degree."},
  capricorn: {name:"Makara", hindi:"मकर", example:"The fourth quarter of the zodiac begins at 270°. A Moon at 275° gives Makara as its sign. To find an ascendant for the same chart, look up the separate Lagna position."},
  aquarius: {name:"Kumbha", hindi:"कुंभ", example:"Kumbha begins after ten complete signs. At 315° the position is 15° Aquarius. A chart may use the spelling Kumbh for the same sign."},
  pisces: {name:"Meena", hindi:"मीन", example:"At 359° the position is 29° Meena. The next degree wraps back to 0° Mesha. There is no thirteenth sign at the end of the circle."}
} satisfies Record<ZodiacSlug, Rashi>;

export const rashis = zodiacSigns.map((sign, index) => ({
  slug: sign.slug, english:sign.name, element:sign.element, ...names[sign.slug],
  number:index+1, start:index*30, end:(index+1)*30
}));
export const referencePath = "/zodiac#rashi-reference";
export const csvPath = "/zodiac/rashi-reference.csv";

export function rashiCsv(origin: string) {
  const fields = ["Sign number","English","Rashi","Hindi","Element","Start degrees inclusive","End degrees exclusive","Reference"];
  const rows = rashis.map(r => [r.number,r.english,r.name,r.hindi,r.element,r.start,r.end,new URL("/zodiac/"+r.slug, origin).href]);
  return "\uFEFF"+[fields,...rows].map(row=>row.map(cell=>'"'+String(cell).replaceAll('"','""')+'"').join(",")).join("\r\n")+"\r\n";
}
