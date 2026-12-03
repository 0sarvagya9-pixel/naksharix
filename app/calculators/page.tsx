import type { Metadata } from "next";
import { CalculatorSuite } from "@/components/calculator-suite";
import { Section } from "@/components/section";
import { seo } from "@/lib/seo";

export const metadata: Metadata = seo({
  title: "Astrology Calculators: Moon Sign & Lagna",
  description: "Use Naksharix calculators for Moon Sign, Sun Sign, Ascendant, Nakshatra, Ayanamsa and the numerology life path number.",
  path: "/calculators",
  keywords: ["Moon Sign Calculator", "Sun Sign Calculator", "Ascendant Calculator", "Nakshatra Calculator", "Ayanamsa Calculator"]
});

export default function CalculatorsPage() {
  return (
    <div className="star-field">
      <Section>
        <CalculatorSuite />
      </Section>
    </div>
  );
}
