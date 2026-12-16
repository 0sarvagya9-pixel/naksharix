import { karanaFromElongation, tithis, yogas } from "@/lib/astrology/own-engine/panchang-lunar";
import { RevealDetailsFragment } from "@/components/reveal-details-fragment";

export type PanchangCycle = "tithi" | "yoga" | "karana";

export function panchangCycleAnchor(cycle: PanchangCycle, name: string) {
  return `panchang-${cycle}-${name.toLowerCase()}`;
}

type CycleRow = { name: string; cells: string[] };

function positionMap(names: string[]) {
  const positions = new Map<string, number[]>();
  names.forEach((name, index) => {
    const sequence = positions.get(name) ?? [];
    sequence.push(index);
    positions.set(name, sequence);
  });
  return positions;
}

function degreeRange(index: number) {
  return `${index * 12}°–${(index + 1) * 12}°`;
}

function yogaBoundary(index: number) {
  const minutes = index * 800;
  const remainder = minutes % 60;
  return `${Math.floor(minutes / 60)}°${remainder ? remainder + "′" : ""}`;
}

const tithiRows = Array.from(positionMap(tithis), ([name, positions]) => {
  const waxing = positions.find(index => index < 15);
  const waning = positions.find(index => index >= 15);
  return { name, cells: [waxing === undefined ? "—" : degreeRange(waxing), waning === undefined ? "—" : degreeRange(waning)] };
});
const yogaRows = yogas.map((name, index) => ({
  name, cells: [String(index + 1), `${yogaBoundary(index)}–${yogaBoundary(index + 1)}`],
}));
const halfTithis = Array.from({ length: 60 }, (_, index) => karanaFromElongation(index * 6 + 3));
const karanaRows = Array.from(positionMap(halfTithis), ([name, positions]) => ({
  name, cells: [positions.map(index => index + 1).join(", ")],
}));

function CycleTable({ cycle, title, description, columns, rows }: {
  cycle: PanchangCycle; title: string; description: string; columns: string[]; rows: CycleRow[];
}) {
  return <details className="rounded-xl border border-[#ddc7a9] bg-white/70 px-4 py-3">
    <summary className="cursor-pointer font-semibold text-[#70283d]">{title}</summary>
    <p className="my-3 max-w-3xl text-sm leading-6 text-[#525866]">{description}</p>
    <table className="w-full max-w-2xl text-left text-sm">
      <caption className="sr-only">{title}</caption>
      <thead><tr>
        {columns.map(column => <th key={column} scope="col" className="border-b border-[#ddc7a9] p-2">{column}</th>)}
      </tr></thead>
      <tbody>{rows.map(row => (
        <tr key={row.name} id={panchangCycleAnchor(cycle, row.name)} tabIndex={-1} className="scroll-mt-24 border-b border-[#eee2d3] target:bg-amber-100">
          <th scope="row" className="p-2 font-medium">{row.name}</th>
          {row.cells.map((cell, index) => <td key={columns[index + 1]} className="p-2 tabular-nums">{cell}</td>)}
        </tr>
      ))}</tbody>
    </table>
  </details>;
}

export function PanchangCycleReference() {
  return <section lang="en" dir="ltr" aria-labelledby="panchang-cycle-guide" className="mt-8 rounded-3xl border border-[#ddc7a9] bg-white/70 p-5 md:p-8">
    <RevealDetailsFragment idPrefix="panchang-" />
    <h2 id="panchang-cycle-guide" className="font-cinzel text-2xl font-bold">Reading the lunar cycles</h2>
    <p className="mt-3 max-w-3xl leading-7 text-[#525866]">
      Select a Tithi, Yoga or Karana in the Lunar Details card to find its position in the cycle.
      The card gives the value at local noon for the date and city you selected.
    </p>
    <div className="mt-4 grid gap-3">
      <CycleTable cycle="tithi" title="Tithi and the two fortnights"
        description="A Tithi lasts while the Moon gains 12° in longitude on the Sun. Read the waxing column for Shukla Paksha and the waning column for Krishna Paksha. Purnima ends at full moon (180°) and Amavasya ends at new moon (360°)."
        columns={["Tithi", "Waxing", "Waning"]} rows={tithiRows} />
      <CycleTable cycle="yoga" title="The 27 Nitya Yogas"
        description="Add the sidereal longitudes of the Sun and Moon and wrap the total into one 360° circle. Each span of 13°20′ gives a Nitya Yoga. At a shared boundary the next Yoga begins."
        columns={["Yoga", "Position", "Longitude sum"]} rows={yogaRows} />
      <CycleTable cycle="karana" title="Karana within the lunar month"
        description="Number the half-Tithis from 1 immediately after new moon to 60 just before the next new moon. Each spans 6° of the Moon’s gain on the Sun. Seven names recur in sequence, and four occupy a single position each."
        columns={["Karana", "Half-Tithi numbers"]} rows={karanaRows} />
    </div>
    <a className="mt-4 inline-block font-semibold text-[#70283d] underline underline-offset-4"
      href="https://packolkata.imd.gov.in/panchang/en/explanation">Calendar definitions from the India Meteorological Department</a>
  </section>;
}
