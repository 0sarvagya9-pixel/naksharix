import Link from "next/link";
import { Section } from "@/components/section";
import { numerologyMonthlyGuide } from "@/lib/numerology/reading-guide";
import { answerAnchor } from "@/lib/search/answer-anchor";

export function NumerologyReadingGuide() {
  return (
    <Section>
      <article lang="en" aria-labelledby="numerology-reading-guide" className="max-w-4xl">
        <h2 id="numerology-reading-guide" className="font-cinzel text-2xl font-bold">{numerologyMonthlyGuide.heading}</h2>
        <p className="mt-3 leading-7 nx-muted-copy">{numerologyMonthlyGuide.intro}</p>
        {Object.values(numerologyMonthlyGuide.sections).map(({ question, answer }) => (
          <section key={question} className="mt-6" aria-labelledby={answerAnchor(question)}>
            <h3 id={answerAnchor(question)} className="text-xl font-semibold">{question}</h3>
            <p className="mt-3 leading-7 nx-muted-copy">{answer}</p>
          </section>
        ))}
        <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-3">
          {numerologyMonthlyGuide.links.map(link => (
            <li key={link.href}><Link href={link.href} className="font-semibold underline underline-offset-4">{link.label}</Link></li>
          ))}
        </ul>
      </article>
    </Section>
  );
}
