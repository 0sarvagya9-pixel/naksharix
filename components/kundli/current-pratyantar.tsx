import type { VimshottariDashaCalculation } from "@/lib/astrology/types";
import { translatePlanet, type ChartLanguage } from "@/lib/kundli/chart-mapping";

const labels = {
  en: ["Major / sub / third", "Model start (UTC)", "Model end (UTC)"],
  hi: ["महा / अंतर / प्रत्यंतर", "गणितीय आरंभ (UTC)", "गणितीय अंत (UTC)"],
  hinglish: ["Maha / antar / pratyantar", "Ganit se aarambh (UTC)", "Ganit se ant (UTC)"]
};

export function CurrentPratyantar({ period, language }: {
  period: VimshottariDashaCalculation["currentPratyantar"];
  language: ChartLanguage;
}) {
  if (!period) return null;
  const [hierarchy, start, end] = labels[language];
  const lords = [period.mahadashaLord, period.antardashaLord, period.lord];
  return (
    <dl className="grid gap-3 rounded-2xl border border-[#263957] p-4 sm:grid-cols-3">
      <div><dt className="text-xs nx-muted-copy">{hierarchy}</dt><dd>{lords.map(lord => translatePlanet(lord, language)).join(" / ")}</dd></div>
      {[ [start, period.startsAt], [end, period.endsAt] ].map(([label, utc]) => (
        <div key={label}>
          <dt className="text-xs nx-muted-copy">{label}</dt>
          <dd><time className="break-words" dateTime={utc}>{utc.replace("T", " ").replace(/Z$/, "")}</time></dd>
        </div>
      ))}
    </dl>
  );
}
