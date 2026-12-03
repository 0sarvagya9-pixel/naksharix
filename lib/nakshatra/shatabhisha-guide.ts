import { nakshatras } from "@/lib/astrology/own-engine/nakshatra";
import { rashis } from "@/lib/astrology/own-engine/zodiac";
import { lordForNakshatraIndex } from "@/lib/astrology/premium-engine/dasha";

export const shatabhishaSlug = "shatabhisha";
export const shatabhishaPath = `/nakshatra/${shatabhishaSlug}`;

const nakshatraIndex = nakshatras.indexOf("Shatabhisha");
const signIndex = rashis.indexOf("Aquarius");
const arcminutesPerSign = 30 * 60;
const arcminutesPerPada = (360 * 60) / (nakshatras.length * 4);
const absoluteStart = nakshatraIndex * 4 * arcminutesPerPada;
const aquariusStart = signIndex * arcminutesPerSign;

function formatLongitude(arcminutes: number) {
  return `${Math.floor(arcminutes / 60)}°${String(arcminutes % 60).padStart(2, "0")}′`;
}

/** The engine classifies a boundary as the start of its next pada. */
export const shatabhishaPadas = Array.from({ length: 4 }, (_, index) => {
  const start = absoluteStart + index * arcminutesPerPada;
  const end = start + arcminutesPerPada;
  return {
    pada: index + 1,
    start: formatLongitude(start - aquariusStart),
    end: formatLongitude(end - aquariusStart),
    startLongitude: start / 60,
    endLongitude: end / 60,
  };
});

export const shatabhishaDashaLord = lordForNakshatraIndex(nakshatraIndex);
export const shatabhishaDrikReference = "https://www.drikpanchang.com/tutorials/nakshatra/shatabhisha-nakshatra.html";
