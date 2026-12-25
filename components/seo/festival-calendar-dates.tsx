import { RevealDetailsFragment } from "@/components/reveal-details-fragment";
import type { PujaObservance } from "@/lib/puja/observances";
import { festivalHindi, seasonalDateLabel } from "@/lib/seo-seasonal";

type Locale = "en" | "hi";

function FestivalDates({ events, locale }: { events: readonly PujaObservance[]; locale: Locale }) {
  const hi = locale === "hi";
  return <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    {events.map(event => {
      const name = hi ? festivalHindi[event.name] : event.name;
      return <article key={event.id} className="rounded-xl border border-[#e8d5bb] bg-white p-4">
        <h3 id={`observance-${event.id}`} tabIndex={-1} lang={name ? locale : "en"} className="scroll-mt-24 font-semibold text-[#70283d]">{name || event.name}</h3>
        <time dateTime={event.date} className="mt-2 block">{seasonalDateLabel(event.date, locale)}</time>
        <a href={event.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#70283d] underline underline-offset-4">{hi ? "तिथि का स्रोत" : "Date source"}</a>
      </article>;
    })}
  </div>;
}

export function FestivalCalendarDates({ events, locale }: { events: readonly PujaObservance[]; locale: Locale }) {
  const hi = locale === "hi";
  if (!events.length) return <p>{hi ? "नई जाँची गई तिथियाँ उपलब्ध होने पर प्रकाशित होंगी।" : "Further dates will be added after review."}</p>;

  const months = new Map<string, PujaObservance[]>();
  for (const event of events.slice(24)) {
    const key = event.date.slice(0, 7);
    const month = months.get(key) ?? [];
    month.push(event);
    months.set(key, month);
  }
  const formatter = new Intl.DateTimeFormat(hi ? "hi-IN" : "en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

  return <>
    <RevealDetailsFragment idPrefix="observance-" />
    <FestivalDates events={events.slice(0, 24)} locale={locale} />
    {months.size > 0 && <div className="mt-6 space-y-2">
      <h3 className="font-semibold">{hi ? "आगे की तिथियाँ, महीने के अनुसार" : "Later dates by month"}</h3>
      {Array.from(months, ([month, dates]) => <details key={month} className="rounded-xl border border-[#e8d5bb] bg-white p-4">
        <summary className="cursor-pointer font-semibold text-[#70283d]">{formatter.format(new Date(`${month}-01T12:00:00Z`))}</summary>
        <FestivalDates events={dates} locale={locale} />
      </details>)}
    </div>}
  </>;
}
