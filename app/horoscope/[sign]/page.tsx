import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, Briefcase, CalendarDays, Heart, Leaf, Shield, Sunrise, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RoyalZodiacMedallion } from "@/components/horoscope/royal-zodiac-medallion";
import { Section } from "@/components/section";
import { getZodiacSign, zodiacSigns } from "@/lib/zodiac";
import { seo } from "@/lib/seo";

type PageProps = {
  params: Promise<{ sign: string }>;
};

const signMetadata: Record<string, { modality: string; ruler: string; dailyNote?: string }> = {
  aries: { modality: "Cardinal", ruler: "Mars" },
  taurus: { modality: "Fixed", ruler: "Venus" },
  gemini: { modality: "Mutable", ruler: "Mercury" },
  cancer: { modality: "Cardinal", ruler: "Moon" },
  leo: { modality: "Fixed", ruler: "Sun" },
  virgo: { modality: "Mutable", ruler: "Mercury", dailyNote: "Use the daily Virgo horoscope as a prompt to choose one detail that deserves your attention today. You might check a commitment or make time to help someone." },
  libra: { modality: "Cardinal", ruler: "Venus" },
  scorpio: { modality: "Fixed", ruler: "Mars" },
  sagittarius: { modality: "Mutable", ruler: "Jupiter" },
  capricorn: { modality: "Cardinal", ruler: "Saturn" },
  aquarius: { modality: "Fixed", ruler: "Saturn" },
  pisces: { modality: "Mutable", ruler: "Jupiter" }
};

export function generateStaticParams() {
  return zodiacSigns.map((sign) => ({ sign: sign.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { sign: slug } = await params;
  const sign = getZodiacSign(slug);
  if (!sign) return {};
  return seo({
    title: `${sign.name} Daily & Weekly Horoscope, Zodiac Insights - Naksharix`,
    description: `Read premium daily, weekly, and yearly horoscope guidance for ${sign.name}. Explore love, career, wellbeing, and spiritual alignment.`,
    path: `/horoscope/${sign.slug}`,
    keywords: [`${sign.name} Horoscope`, `${sign.name} Zodiac`, "Astrology", "Daily Horoscope"]
  });
}

export default async function ZodiacDetailPage({ params }: PageProps) {
  const { sign: slug } = await params;
  const sign = getZodiacSign(slug);
  if (!sign) notFound();

  const meta = signMetadata[sign.slug] || { modality: "Cardinal", ruler: "Unknown" };

  // Keep the established general sign-based guidance and destinations.
  // The approved redesign changes presentation, not astrology calculations.
  const periods = [
    { title: "Daily Insight", icon: Sunrise, text: meta.dailyNote ?? "Focus on grounding today. Small, practical actions will support your natural drive and create steady progress." },
    { title: "Weekly Theme", icon: CalendarDays, text: "This week emphasizes building consistency. Refine active plans rather than launching raw, unchecked concepts." },
    { title: "Yearly Overview", icon: TrendingUp, text: "2026 demands patient planning and structural growth. Consolidate your resources to secure professional stability." }
  ];
  const lifeAreas = [
    { title: "Love & Relationships", tone: "love", icon: Heart, text: "Leaning on emotional clarity and realistic expectations keeps bonds stable. Avoid rushing responses or testing connections." },
    { title: "Career & Finance", tone: "career", icon: Briefcase, text: "Leaning on structure and slow diligence gets recognized. Impulsive money choices are best avoided; keep records detailed." },
    { title: "Wellbeing & Routine", tone: "wellbeing", icon: Leaf, text: "Hydration, steady rest, and mindful movement build resilience. This serves as a reminder for physical check-ins." },
    { title: "Spiritual Guidance", tone: "spiritual", icon: null, text: "Take three quiet minutes before important choices. Self-observation offers more clarity than external advice." }
  ] as const;

  return (
    <div className="nx-horoscope-detail" data-horoscope-sign={sign.slug}>
      <Section className="nx-horoscope-section">
        <div className="nx-horoscope-hero">
          <div className="nx-horoscope-hero-emblem">
            <RoyalZodiacMedallion sign={sign.slug} large />
          </div>
          <div className="nx-horoscope-hero-copy">
            <nav aria-label="Breadcrumb" className="nx-horoscope-breadcrumb">
              <Link href="/horoscope">Horoscope</Link><span aria-hidden="true">›</span>
              <span aria-current="page">{sign.name}</span>
            </nav>
            <h1><span>{sign.name}</span> Horoscope</h1>
            <p className="nx-horoscope-sign-meta">{sign.element} Sign <span aria-hidden="true">·</span> {meta.modality} <span aria-hidden="true">·</span> Ruled by {meta.ruler}</p>
            <p className="nx-horoscope-intro">
              {sign.name} is centered on {sign.focus}. Reflect on your current alignment below, and verify details with a personalized chart.
            </p>
          </div>
        </div>

        <div className="nx-horoscope-periods" aria-label="Daily, weekly and yearly horoscope">
          {periods.map(({ title, icon: Icon, text }) => (
            <article key={title} className="nx-horo-card nx-horo-period">
              <span className="nx-horo-period-icon"><Icon aria-hidden="true" size={30} strokeWidth={1.7} /></span>
              <div className="nx-horo-card-copy">
                <h2>{title}</h2>
                <p>{text}</p>
                {title === "Daily Insight" && (
                  <Link href={`/horoscope/${sign.slug}/today`} className="mt-2 inline-block font-semibold underline underline-offset-4">
                    Read today’s {sign.name} horoscope
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>

        <div className="nx-horo-guide">
          <BookOpen aria-hidden="true" size={28} strokeWidth={1.6} />
          <h2>How to read this horoscope:</h2>
          <p>This page combines general sign-based guidance for relationships, career, wellbeing and spirituality for {sign.name}.</p>
        </div>

        <div className="nx-horoscope-life-areas" aria-label="Life areas">
          {lifeAreas.map(({ title, tone, icon: Icon, text }) => (
            <article key={title} className="nx-horo-card nx-horo-life-card" data-tone={tone}>
              <div className="nx-horo-life-heading">
                <span className="nx-horo-life-icon">
                  {Icon ? <Icon aria-hidden="true" size={30} strokeWidth={1.7} /> : <span aria-hidden="true" className="nx-horo-om">ॐ</span>}
                </span>
                <h2>{title}</h2>
              </div>
              <div className="nx-horo-life-rule" aria-hidden="true" />
              <p>{text}</p>
            </article>
          ))}
        </div>

        <div className="nx-horoscope-actions">
          <Button asChild><Link href="/kundli">Generate Free Kundli Report</Link></Button>
          <Button variant="outline" asChild><Link href="/horoscope">Back to Horoscope Hub</Link></Button>
        </div>

        <aside className="nx-horoscope-disclaimer">
          <Shield aria-hidden="true" size={18} />
          <p><strong>Disclaimer:</strong> Astrology suggestions are meant for self-reflection and spiritual guidance. They do not constitute legal, medical, or financial advice. We do not make guaranteed predictions.</p>
        </aside>
      </Section>
    </div>
  );
}
