import { nakshatraFromLongitude, nakshatraIndexFromLongitude } from "./nakshatra";
import { normalizeDegrees } from "./time";

const tithis = ["Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami", "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Purnima", "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami", "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Amavasya"];
const yogas = ["Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana", "Atiganda", "Sukarma", "Dhriti", "Shoola", "Ganda", "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra", "Siddhi", "Vyatipata", "Variyana", "Parigha", "Shiva", "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma", "Indra", "Vaidhriti"];
const repeatingKaranas = ["Bava", "Balava", "Kaulava", "Taitila", "Garaja", "Vanija", "Vishti"];

export function panchangLunarFields(sunLongitude: number, moonLongitude: number) {
  const elongation = normalizeDegrees(moonLongitude - sunLongitude);
  const tithiIndex = Math.floor(elongation / 12);
  const nakshatra = nakshatraFromLongitude(moonLongitude);
  const paksha = tithiIndex < 15 ? "Shukla Paksha" as const : "Krishna Paksha" as const;
  return {
    tithi: tithis[tithiIndex], paksha,
    nakshatra: nakshatra.name, nakshatraPada: nakshatra.pada,
    yoga: yogas[nakshatraIndexFromLongitude(normalizeDegrees(sunLongitude + moonLongitude))],
    karana: karanaFromElongation(elongation)
  };
}

function karanaFromElongation(elongation: number) {
  const halfTithi = Math.floor(elongation / 6) + 1;
  if (halfTithi === 1) return "Kimstughna";
  if (halfTithi === 58) return "Shakuni";
  if (halfTithi === 59) return "Chatushpada";
  if (halfTithi >= 60) return "Naga";
  return repeatingKaranas[(halfTithi - 2) % repeatingKaranas.length];
}

export { tithis, yogas, karanaFromElongation };
