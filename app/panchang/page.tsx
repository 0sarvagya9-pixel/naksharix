import { requestPublicCopy } from "@/lib/localization/request-public-copy";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { CalendarDays, Clock3, MapPin, MoonStar, ShieldCheck, Sparkles, SunMedium } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Section } from "@/components/section";
import { calculatePremiumPanchang } from "@/lib/astrology/premium-engine/panchang";
import { cityPresets, panchangSelection } from "@/lib/astrology/panchang-presets";
import { timezoneOffsetForDate } from "@/lib/astrology/timezone-offset";
import { seo } from "@/lib/seo";
import { PanchangCycleReference, panchangCycleAnchor } from "@/components/seo/panchang-cycle-reference";

export const metadata: Metadata = seo({
  title: "Aaj Ka Panchang - Today's Tithi & Nakshatra",
  description: "Check the local Panchang for your city and date. Find sunrise, Tithi, Nakshatra, Yoga, Karana, Rahu Kaal and Muhurat timings for that location.",
  path: "/panchang",
  keywords: ["Panchang", "Today Panchang", "Tithi", "Rahu Kaal", "Abhijit Muhurat"]
});

export default async function PanchangPage({
  searchParams,
}: {
  searchParams?: Promise<{ date?: string; city?: string }>;
}) {
  const {tx}=await requestPublicCopy();
  const {selectedCity, city, selectedDate} = panchangSelection(await searchParams);
  const resolvedOffset = timezoneOffsetForDate(selectedDate, city.timezone);
  const panchang = calculatePremiumPanchang({
    date: selectedDate,
    latitude: city.latitude,
    longitude: city.longitude,
    timezone: city.timezone,
    place: city.label,
    includeLunarTransitions: true,
  });

  const coreRows: Array<[string, string | null]> = [
    ["Date",     panchang.date],
    ["Location", panchang.location],
    ["Timezone", panchang.timezone],
    ["Vaar",     panchang.vaar],
    ["Sunrise",  panchang.sunrise],
    ["Sunset",   panchang.sunset],
  ];
  const lunarRows: Array<[string, string | null]> = [
    ["Tithi",     `${panchang.tithi} (${panchang.paksha})`],
    ["Nakshatra", `${panchang.nakshatra} Pada ${panchang.nakshatraPada}`],
    ["Yoga",      panchang.yoga],
    ["Karana",    panchang.karana],
    ["Moonrise",  panchang.moonrise],
    ["Moonset",   panchang.moonset],
  ];
  const muhuratRows: Array<[string, string | null]> = [
    ["Rahu Kaal",       panchang.rahuKaal],
    ["Yamaganda",       panchang.yamaganda],
    ["Gulika Kaal",     panchang.gulikaKaal],
    ["Abhijit Muhurat", panchang.abhijitMuhurat],
  ];

  return (
    <div className="inner-page-shell min-h-screen">
      <Section first>
        {/* Hero header */}
        <div className="glass-panel rounded-3xl p-6 md:p-10 mb-8">
          <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
            <div>
              <span
                className="inline-flex rounded-full px-3 py-1 text-xs font-semibold bg-[rgba(216,154,43,0.08)] border border-[rgba(216,154,43,0.18)] text-[#c98924]"
              >
                {tx("Daily Panchang")}
              </span>
              <h1 className="mt-4 font-cinzel text-4xl font-black text-[#17181d] sm:text-5xl">
                {tx("Today's Panchang")}
              </h1>
              <p className="mt-4 max-w-3xl text-base leading-8 text-[#525866]">
                {tx("Explore today's Tithi, Nakshatra, Yoga, Karana and other Panchang details for your selected place. Dates and timings may differ by local tradition.")}
              </p>
              <div className="mt-6 flex flex-wrap gap-3 text-sm">
                {[
                  { icon: <MapPin className="h-4 w-4 text-[#c98924]" />,   label: "Location-aware" },
                  { icon: <Clock3 className="h-4 w-4 text-[#c98924]" />,   label: "Timezone-based" },
                  { icon: <SunMedium className="h-4 w-4 text-[#c98924]" />, label: "Local noon lunar snapshot" },
                ].map(({ icon, label }) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-2 rounded-full px-4 py-2 border border-[rgba(255,255,255,0.50)] bg-[rgba(255,255,255,0.52)] text-[#525866] shadow-sm"
                  >
                    {icon}{tx(label)}
                  </span>
                ))}
              </div>
            </div>

            {/* Date / city form card */}
            <Card>
              <CardContent className="p-5">
                <form className="grid gap-4" action="/panchang">
                  <label className="grid gap-2 text-sm font-semibold text-[#17181d]">
                    {tx("Date")}
                    <input
                      type="date"
                      name="date"
                      defaultValue={selectedDate}
                      className="naksh-input"
                    />
                  </label>
                  <label className="grid gap-2 text-sm font-semibold text-[#17181d]">
                    {tx("Location preset")}
                    <select
                      name="city"
                      defaultValue={selectedCity}
                      className="naksh-input"
                    >
                      {Object.entries(cityPresets).map(([key, preset]) => (
                        <option key={key} value={key}>
                          {preset.label} ({timezoneOffsetForDate(selectedDate, preset.timezone)})
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button type="submit" className="h-12">
                    <CalendarDays className="h-4 w-4" />
                    {tx("Calculate Panchang")}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Panchang data cards */}
        <div className="grid gap-5 lg:grid-cols-3">
          <PanchangCard title={tx("Core Day")} tx={tx}      icon={<CalendarDays className="h-5 w-5" />} rows={coreRows} />
          <PanchangCard title={tx("Lunar Details")} tx={tx} icon={<MoonStar className="h-5 w-5" />}     rows={lunarRows} links={{
            Tithi: panchangCycleAnchor("tithi", panchang.tithi),
            Yoga: panchangCycleAnchor("yoga", panchang.yoga),
            Karana: panchangCycleAnchor("karana", panchang.karana),
          }} />
          <PanchangCard title={tx("Day Windows")} tx={tx}   icon={<Sparkles className="h-5 w-5" />}     rows={muhuratRows} />
        </div>

        {panchang.nextTransitions?.length ? (
          <Card className="mt-8">
            <CardContent className="p-5">
              <h2 className="font-cinzel text-xl font-bold">When the lunar factors change</h2>
              <p className="mt-2 text-sm">First change after local noon in {city.timezone}.</p>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                {panchang.nextTransitions.map(change => (
                  <div key={change.limb}>
                    <dt className="font-semibold capitalize">{change.limb}</dt>
                    <dd>{change.from} until <time dateTime={change.endsAtUtc}>{change.endsLocal}</time>, then {change.to}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        ) : null}

        <PanchangCycleReference />

        {/* About Panchang timings */}
        <Card className="mt-8">
          <CardContent className="p-5">
            <div className="flex gap-3">
              <ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-[#c98924]" />
              <div>
                <h2 className="font-cinzel text-xl font-bold text-[#17181d]">
                  {tx("Trust note")}
                </h2>
                <p className="mt-2 text-sm leading-7 text-[#525866]">
                  {tx("Panchang timings can vary by location, calendar method and tradition. For important ceremonies, confirm the local muhurat.")}
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button asChild variant="outline">
                    <Link href="/kundli">{tx("Use Kundli Generator")}</Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href="/reports/premium-kundli">{tx("Explore Detailed Reports")}</Link>
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Server-rendered context explains the calculator without changing its calculations. */}
        <section aria-labelledby="panchang-explained" className="mt-8 rounded-3xl border border-[rgba(216,154,43,0.22)] bg-white/60 p-6 md:p-8">
          <h2 id="panchang-explained" className="font-cinzel text-2xl font-bold text-[#17181d]">
            Aaj Ka Panchang: how to read today&apos;s Tithi and Nakshatra
          </h2>
          <p className="mt-4 text-base leading-8 text-[#525866]">
            The Panchang shown above is calculated for <strong>{city.label}</strong> on{" "}
            <strong>{selectedDate}</strong>, using the selected location and its timezone
            offset ({resolvedOffset}). Choosing another city or date recalculates the results;
            today&apos;s Tithi or Rahu Kaal for Delhi may not match another location.
          </p>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <div>
              <h3 className="font-semibold text-[#17181d]">The five elements of Panchang</h3>
              <p className="mt-2 text-sm leading-7 text-[#525866]">
                <strong>{tx("Tithi")}</strong> is the lunar day and <strong>{tx("Vaar")}</strong> is the weekday.
                <strong> Nakshatra</strong> describes the Moon&apos;s traditional lunar mansion;
                <strong> Yoga</strong> and <strong>{tx("Karana")}</strong> are additional calendar factors.
                Their names appear in the day and lunar-details cards above.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-[#17181d]">How the time windows work</h3>
              <p className="mt-2 text-sm leading-7 text-[#525866]">
                Rahu Kaal, Yamaganda, Gulika Kaal and Abhijit Muhurat are customary
                time windows calculated from the local day. Their interpretation varies
                between traditions. Cross-check a locally trusted Panchang before
                planning an important ceremony.
              </p>
            </div>
          </div>
          <h3 className="mt-7 font-semibold text-[#17181d]">Panchang questions</h3>
          <dl className="mt-3 space-y-4 text-sm leading-7 text-[#525866]">
            <div>
              <dt className="font-semibold text-[#17181d]">Why does today&apos;s Panchang change by city?</dt>
              <dd>Local sunrise, the selected calendar date and timezone can affect the displayed day and auspicious time windows. Use the city selector for the place you want to check.</dd>
            </div>
            <div id="answer-can-i-check-a-different-date">
              <dt className="font-semibold text-[#17181d]">Can I check a different date?</dt>
              <dd>Yes. Select a calendar date and location, then choose Calculate Panchang. The values above update for that selection rather than showing a generic national result.</dd>
            </div>
            <div id="answer-is-this-the-same-as-a-birth-nakshatra">
              <dt className="font-semibold text-[#17181d]">Is this the same as a birth Nakshatra?</dt>
              <dd>No. This Panchang shows details for a chosen day. A birth Nakshatra uses a person&apos;s exact birth time and place.</dd>
            </div>
          </dl>
          <nav aria-label="Related Vedic tools" className="mt-6 flex flex-wrap gap-3 text-sm font-semibold">
            <Link href="/free-calculators/nakshatra-calculator" className="rounded-lg border border-[#dca956]/30 px-4 py-2 text-[#8c571a] hover:underline">Birth Nakshatra calculator</Link>
            <Link href="/free-kundli" className="rounded-lg border border-[#dca956]/30 px-4 py-2 text-[#8c571a] hover:underline">Free Kundli</Link>
            <Link href="/festival-calendar" className="rounded-lg border border-[#dca956]/30 px-4 py-2 text-[#8c571a] hover:underline">Festival and Vrat calendar</Link>
            <Link href="/hi/free-kundli" className="rounded-lg border border-[#dca956]/30 px-4 py-2 text-[#8c571a] hover:underline">हिंदी जन्म कुंडली</Link>
          </nav>
        </section>

      </Section>
    </div>
  );
}

function PanchangCard({ title, icon, rows, tx, links }: { title: string; icon: ReactNode; rows: Array<[string, string | null]>; tx:(source:string)=>string; links?: Record<string, string> }) {
  return (
    <Card className="h-full">
      <CardContent className="p-5">
        <h2 className="flex items-center gap-2 font-cinzel text-xl font-bold text-[#17181d]">
          <span className="text-[#c98924]">{icon}</span>
          {title}
        </h2>
        <div className="mt-4 grid gap-3">
          {rows.map(([label, value]) => (
            <div
              key={label}
              className="rounded-xl p-3 border border-[rgba(255,255,255,0.50)] bg-[rgba(255,255,255,0.52)] shadow-sm"
            >
              <p className="text-xs uppercase tracking-[0.16em] text-[#525866]">
                {tx(label)}
              </p>
              <p data-panchang-value={label} className="mt-1 text-sm font-semibold text-[#17181d]">
                {links?.[label] && value ? (
                  <a className="underline underline-offset-4" href={`#${links[label]}`}>{value}</a>
                ) : value ?? tx("Unavailable")}
              </p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
