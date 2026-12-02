import { nakshatras } from "@/lib/astrology/own-engine/nakshatra";
import { rashis } from "@/lib/astrology/own-engine/zodiac";
import { lordForNakshatraIndex } from "@/lib/astrology/premium-engine/dasha";
import { nakshatraSearchNames } from "@/lib/matching/kundli-matching";

function degrees(arcminutes: number) {
  return `${Math.floor(arcminutes / 60)}°${String(arcminutes % 60).padStart(2, "0")}′`;
}

export const nakshatraDirectory = nakshatras.map((name, index) => {
  const names = nakshatraSearchNames(name);
  if (!names) throw new Error("Missing matching reference for " + name);
  // Each of the 108 equal quarters covers exactly 200 arcminutes.
  // Express both endpoints in the same sign so a quarter can end at 30°00′.
  const padas = Array.from({ length: 4 }, (_, offset) => {
    const absoluteStart = (index * 4 + offset) * 200;
    const start = absoluteStart % 1800;
    return {
      number: offset + 1,
      sign: rashis[Math.floor(absoluteStart / 1800)],
      start: degrees(start),
      end: degrees(start + 200),
      startMinutes: absoluteStart,
      endMinutes: absoluteStart + 200,
    };
  });
  return { name, slug: name.toLowerCase().replaceAll(" ", "-"), ...names, lord: lordForNakshatraIndex(index), padas };
});
