import {MakeTime} from "astronomy-engine";
import {julianDayFromUtc} from "../own-engine/time";
import {siderealLongitude} from "../own-engine/natal-coordinates";
import {longitudeToRashi, rashis, wholeSignHouse} from "../own-engine/zodiac";
import type {AstrologyLanguage, SadeSatiStatus} from "../types";

const phases = {
  rising: ["Rising / first sign", "पहला चरण / जन्म चंद्र से पिछली राशि", "Pehla charan / janm Chandra se pichhli rashi"],
  middle: ["Middle / natal Moon sign", "मध्य चरण / जन्म चंद्र राशि", "Madhya charan / janm Chandra rashi"],
  setting: ["Setting / next sign", "अंतिम चरण / जन्म चंद्र से अगली राशि", "Antim charan / janm Chandra se agli rashi"],
  outside: ["Outside three-sign Sade Sati", "साढ़ेसाती की तीन राशियों से बाहर", "Sade Sati ki teen rashiyon se baahar"]
} as const;

export function sadeSatiPhase(houseFromMoon: number) {
  if (!Number.isInteger(houseFromMoon) || houseFromMoon < 1 || houseFromMoon > 12) throw Error("Invalid Saturn house from Moon.");
  if (houseFromMoon === 12) return "rising";
  if (houseFromMoon === 1) return "middle";
  if (houseFromMoon === 2) return "setting";
  return "outside";
}

export function sadeSatiPhaseLabel(house: number, language: AstrologyLanguage = "en") {
  return phases[sadeSatiPhase(house)][language === "hi" ? 1 : language === "hinglish" ? 2 : 0];
}

/** Sign geometry at one timestamp, using the same Lahiri coordinate convention
 * as the specialist report. This is not a prediction of a person's experiences. */
export function currentSadeSati(natalMoon: string, instant: Date, language: AstrologyLanguage): SadeSatiStatus | null {
  const moon = rashis.findIndex(rashi => rashi === natalMoon);
  if (moon < 0 || !Number.isFinite(instant.getTime())) return null;
  const longitude = siderealLongitude("Saturn", MakeTime(instant), julianDayFromUtc(instant), "historical_nonlunar");
  const saturn = longitudeToRashi(longitude);
  const house = wholeSignHouse(saturn.rashiNumber, moon + 1);
  const active = sadeSatiPhase(house) !== "outside";
  const date = instant.toISOString().slice(0, 10);
  const copy = language === "hi"
    ? {status: active ? "सक्रिय" : "इस समय सक्रिय नहीं", guidance: `${date} (UTC) को गोचर शनि जन्म चंद्र राशि से भाव ${house} में है। यह पारंपरिक राशि-आधारित गणना है।`}
    : language === "hinglish"
      ? {status: active ? "Sakriya" : "Filhaal sakriya nahi", guidance: `${date} (UTC) ko gochar Shani janm Chandra rashi se bhav ${house} mein hai. Yeh paramparik rashi-aadharit ganana hai.`}
      : {status: active ? "Active" : "Currently outside the three signs", guidance: `On ${date} (UTC), transiting Saturn occupies house ${house} counted from the natal Moon sign in the traditional whole-sign calculation.`};
  return {...copy, phase: sadeSatiPhaseLabel(house, language), asOfUtc: instant.toISOString(),
    natalMoonSign: natalMoon, transitingSaturnSign: saturn.rashi, houseFromMoon: house};
}
