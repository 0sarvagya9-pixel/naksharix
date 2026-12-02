import Link from "next/link";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { shatabhishaDashaLord, shatabhishaDrikReference, shatabhishaPadas } from "@/lib/nakshatra/shatabhisha-guide";

export function ShatabhishaGuide() {
  return (
    <div className="star-field">
      <Section>
        <article className="mx-auto max-w-4xl rounded-3xl border border-[#e7cda3] bg-white/95 p-5 text-[#17181d] sm:p-9">
          <p className="text-sm font-semibold uppercase tracking-wide text-[#70531b]">Nakshatra guide</p>
          <h1 className="mt-3 font-cinzel text-3xl font-black sm:text-4xl">Shatabhisha Nakshatra</h1>
          <p className="mt-4 leading-7 text-[#414551]">
            Shatabhisha, also called Shatabhishak (<span lang="hi">शतभिषा</span>), is the 24th of the 27 lunar mansions in
            the commonly used sidereal Vedic chart system. It begins at {shatabhishaPadas[0].start} Aquarius (Kumbha)
            and ends just before {shatabhishaPadas[3].end} Aquarius.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild><Link href="/free-calculators/nakshatra-calculator">Calculate your birth Nakshatra</Link></Button>
            <Link href="/nakshatra" className="self-center rounded-md px-2 py-2 font-semibold text-[#70531b] underline underline-offset-4">
              See all 27 Nakshatras
            </Link>
          </div>
          <section aria-labelledby="shatabhisha-padas" className="mt-9">
            <h2 id="shatabhisha-padas" className="font-cinzel text-2xl font-bold">The four Shatabhisha padas</h2>
            <p className="mt-3 leading-7 text-[#414551]">
              A pada is a quarter of a Nakshatra. These boundaries are measured within sidereal Aquarius and each pada
              spans 3°20′. Read each row from the starting degree up to, but excluding, the ending degree.
            </p>
            <table className="mt-4 w-full border-collapse text-left text-sm sm:text-base">
              <caption className="sr-only">Shatabhisha pada boundaries within sidereal Aquarius</caption>
              <thead className="bg-[#fff0d3] text-[#35242b]">
                <tr>
                  <th scope="col" className="px-2 py-3 sm:px-4">Pada</th>
                  <th scope="col" className="px-2 py-3 sm:px-4">Starts at</th>
                  <th scope="col" className="px-2 py-3 sm:px-4">Ends before</th>
                </tr>
              </thead>
              <tbody>
                {shatabhishaPadas.map(({ pada, start, end }) => (
                  <tr key={pada} className="border-b border-[#deccb0]">
                    <th scope="row" className="px-2 py-3 sm:px-4">{pada}</th>
                    <td className="px-2 py-3 tabular-nums sm:px-4">{start}</td>
                    <td className="px-2 py-3 tabular-nums sm:px-4">{end}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-4 leading-7 text-[#414551]">
              For example, {shatabhishaPadas[2].start} Aquarius starts pada 3. At exactly {shatabhishaPadas[3].end} Aquarius,
              the next Nakshatra, Purva Bhadrapada, begins.
            </p>
          </section>
          <section aria-labelledby="shatabhisha-chart" className="mt-9">
            <h2 id="shatabhisha-chart" className="font-cinzel text-2xl font-bold">Checking a birth-chart result</h2>
            <p className="mt-3 leading-7 text-[#414551]">
              Use the recorded birth date, local time and birthplace. A time-zone error or a different ayanamsa
              (the offset used to define sidereal longitude) can change a result near a boundary. If a chart display
              rounds the Moon’s longitude to a boundary, use the calculator’s pada result for that chart’s settings.
              Only the part of Aquarius listed in the table belongs to Shatabhisha.
            </p>
            <p className="mt-3 leading-7 text-[#414551]">
              In Vimshottari Dasha, {shatabhishaDashaLord} is Shatabhisha’s traditional ruler. The timing calculation uses
              the Moon’s exact position inside the mansion to determine the remaining part of the first major period.
              Two people with the same Nakshatra or pada can have different timelines.
            </p>
          </section>
          <nav aria-label="Related Shatabhisha resources" className="mt-7 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-[#70531b]">
            <Link href="/learn/kundli-explained" className="underline underline-offset-4">Understand the birth chart</Link>
            <Link href="/free-calculators/dasha-calculator" className="underline underline-offset-4">Explore the Dasha calculation</Link>
            <Link href="/panchang" className="underline underline-offset-4">Check the Moon’s Nakshatra in Panchang</Link>
          </nav>
          <p className="mt-7 text-sm leading-6 text-[#414551]">
            The sign span and traditional ruler are also listed in{" "}
            <a href={shatabhishaDrikReference} className="font-semibold text-[#70531b] underline underline-offset-4">Drik Panchang’s Shatabhisha reference</a>.
            {" "}Use the range to identify the Moon’s lunar mansion within this traditional chart convention.
          </p>
        </article>
      </Section>
    </div>
  );
}
