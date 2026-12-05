import { festivalGuide } from "@/lib/seo-festival-guide";
import { seasonalDateLabel } from "@/lib/seo-seasonal";
import type { PujaObservance } from "@/lib/puja/observances";

export function FestivalObservanceGuide({ locale, events }: { locale: "en" | "hi"; events: readonly PujaObservance[] }) {
  const hi = locale === "hi";
  return <section className="rounded-2xl border border-[#e4cbaa] bg-[#fffdf8] p-5 sm:p-7">
    <h2 className="text-2xl font-bold text-[#70283d]">{hi ? "पर्वों का अर्थ और परंपराएँ" : "Festival names and observances"}</h2>
    <div className="mt-5 grid gap-6 sm:grid-cols-2">
      {Object.entries(festivalGuide).map(([key, guide]) => {
        const next = events.find(event => event.name === guide.event);
        const { heading, answer } = guide[locale];
        return <article key={key}>
          <h3 id={"festival-" + key} className="font-semibold">{heading}</h3>
          <p className="mt-2 leading-7">{answer}</p>
          {next && <p className="mt-2">{hi ? "अगली संदर्भ तिथि " : "Next reference date "}
            <a className="underline underline-offset-4" href={next.sourceUrl}><time dateTime={next.date}>{seasonalDateLabel(next.date, locale)}</time></a>
          </p>}
          <a className="mt-2 inline-block font-semibold text-[#70283d] underline underline-offset-4" href={guide.source}>{hi ? "उत्सव के बारे में पढ़ें" : "Read about this observance"}</a>
        </article>;
      })}
    </div>
  </section>;
}
