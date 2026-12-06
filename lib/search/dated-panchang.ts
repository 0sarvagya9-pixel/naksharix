import { cityPresets, panchangSelection } from "../astrology/panchang-presets";
import { normalizeBirthDate } from "../astrology/own-engine/time";

// Exact rendered field labels, not invented daily predictions or date pages.
// Explicit Panchang context is required for potentially ambiguous words such
// as Yoga and Nakshatra. This is only an English preview navigation surface.
export const datedPanchangFields = [
  ["Panchang", null],
  ["Tithi", "tithi"],
  ["Nakshatra", "nakshatra"],
  ["Yoga", "yoga"],
  ["Karana", "karana"],
  ["Vaar", "vaar"],
  ["Sunrise", "sunrise"],
  ["Sunset", "sunset"],
  ["Moonrise", "moonrise"],
  ["Moonset", "moonset"],
  ["Rahu Kaal", "rahuKaal"],
  ["Yamaganda", "yamaganda"],
  ["Gulika Kaal", "gulikaKaal"],
  ["Abhijit Muhurat", "abhijitMuhurat"],
] as const;
type CityKey = keyof typeof cityPresets;
const cityByName = new Map(Object.entries(cityPresets).map(([key, value]) =>
  [value.label.split(",")[0].trim().toLowerCase(), key as CityKey]));
const fieldByName = new Map(datedPanchangFields.map(row => [
  row[0] === "Panchang" ? "panchang" : "panchang " + row[0].toLowerCase(), row
]));

export function datedPanchangQuery(label: typeof datedPanchangFields[number][0], cityKey: CityKey, date: string) {
  const subject = label === "Panchang" ? label : "Panchang " + label;
  return `${subject} in ${cityPresets[cityKey].label.split(",")[0].trim()} on ${date}`;
}

export function resolveDatedPanchangQuery(query: string, locale: string, preview: boolean) {
  if (!preview || locale !== "en" || typeof query !== "string" || query.length > 160) return undefined;
  // Keep the date separators intact and require the whole query, not a loose
  // substring or token-dropping match. Never silently default an invalid city.
  const match = /^(panchang(?: [a-z ]+)?)[ ]+in[ ]+([a-z ]+)[ ]+on[ ]+(\d{4}-\d{2}-\d{2})$/iu.exec(query.normalize("NFKC").trim());
  if (!match) return undefined;
  const field = fieldByName.get(match[1].toLowerCase().trim());
  const cityKey = cityByName.get(match[2].toLowerCase().trim());
  const date = match[3];
  if (!field || !cityKey) return undefined;
  try {
    if (normalizeBirthDate(date) !== date) return undefined;
    const selected = panchangSelection({ city: cityKey, date });
    if (selected.selectedCity !== cityKey || selected.selectedDate !== date) return undefined;
    const href = "/panchang?" + new URLSearchParams({ city: cityKey, date }).toString();
    return {
      cityKey, date, field: field[1], label: field[0],
      path: "/panchang", href,
      locale: "en",
      heading: datedPanchangQuery(field[0], cityKey, date),
      answer: "Check the local Panchang for your city and date. Find sunrise, Tithi, Nakshatra, Yoga, Karana, Rahu Kaal and Muhurat timings for that location.",
    };
  } catch {
    return undefined;
  }
}

export function datedPanchangAnswers(query: string, locale: string, preview: boolean) {
  const match = resolveDatedPanchangQuery(query, locale, preview);
  return match ? [match] : [];
}
