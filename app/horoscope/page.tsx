import { requestPublicCopy } from "@/lib/localization/request-public-copy";
import { EditorialServiceBanner } from "@/components/home/editorial-service-banner";
import type { Metadata } from "next";
import Link from "next/link";
import { Calendar, Compass, Moon, Shield, Star, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Section } from "@/components/section";
import { seo } from "@/lib/seo";
import { zodiacSigns } from "@/lib/zodiac";
import { RoyalZodiacMedallion } from "@/components/horoscope/royal-zodiac-medallion";

export const metadata: Metadata = seo({
  title: "Vedic Horoscope: Daily, Weekly & Yearly",
  description: "Explore daily, weekly, and yearly horoscope guidance. Find alignment and deep cosmic insights with Naksharix.",
  path: "/horoscope",
  keywords: ["Daily Horoscope", "Weekly Horoscope", "Yearly Horoscope", "Zodiac Signs", "Astrology Hub"]
});

export default async function HoroscopeHubPage() {
  const {tx,preview}=await requestPublicCopy();
  const hubs = [
    { title: "Daily Horoscope", icon: Sun, path: "/daily-horoscope", desc: "Read today's sign-level guidance and transit influences." },
    { title: "Weekly Horoscope", icon: Moon, path: "/weekly-horoscope", desc: "Understand weekly themes and relationship compatibility rhythms." },
    { title: "Yearly Horoscope", icon: Calendar, path: "/yearly-horoscope", desc: "Review quarterly highlights and annual transit cycles." }
  ];

  return (
    <div className="star-field">
      <EditorialServiceBanner eyebrow={tx("YOUR HOROSCOPE")}
        headline={tx("The zodiac, one day at a time")}
        caption={tx("Read the twelve traditional signs, daily themes and weekly reflections. Interpretations are for personal reflection.")}
        image="/naksharix/zodiac-wheel-gold.jpg" imageAlt={tx("Decorative golden zodiac wheel")}
        link="/daily-horoscope" linkLabel={tx("View today's horoscope")} />
      <Section first>
        <div className="text-center max-w-3xl mx-auto mb-12">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] nx-accent-copy">{tx("Cosmic Insights")}</p>
          <h1 className="mt-3 font-cinzel text-5xl font-black nx-copy">{tx("Vedic Horoscope Hub")}</h1>
          <p className="mt-4 text-base naksh-muted-text">
            {tx("Gain reflective clarity on love, career, wellbeing, and professional momentum. Select a timeframe or click on your zodiac sign below.")}
          </p>
        </div>

        {/* Timeframe Hubs */}
        <div className="grid gap-6 md:grid-cols-3 mb-16">
          {hubs.map(({ title, icon: Icon, path, desc }) => (
            <Card key={title} className="glass hover:border-[#D4AF37]/50 transition duration-300">
              <CardHeader className="space-y-2">
                <Icon className="h-6 w-6 nx-accent-copy" />
                <CardTitle as="h2" className="font-cinzel text-xl font-bold">{tx(title)}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm naksh-muted-text">{tx(desc)}</p>
                <Button asChild variant="outline" className="w-full">
                  <Link href={path}>{tx("Explore")}</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Zodiac grid */}
        <div className="mb-16">
          <div className="flex items-center gap-3 mb-8">
            <Compass className="h-5 w-5 nx-accent-copy" />
            <h2 className="font-cinzel text-2xl font-black">{tx("Choose Your Zodiac Sign")}</h2>
          </div>
          <div className="nx-royal-hub-grid" aria-label={tx("Choose your zodiac sign")}>
            {zodiacSigns.map((sign) => (
              <Link key={sign.slug} href={`/horoscope/${sign.slug}`}
                aria-label={(preview?.signs[sign.slug]??sign.name) + " " + (preview?.copy.horoscope??"horoscope")} className="nx-royal-zodiac-tile">
                <RoyalZodiacMedallion sign={sign.slug} />
                <span className="nx-royal-zodiac-label" lang={preview?(preview.signs[sign.slug]===sign.name?"en":preview.code):undefined} dir={preview?(preview.signs[sign.slug]===sign.name?"ltr":preview.direction):undefined}>{preview?.signs[sign.slug]??sign.name}</span>
                <span className="nx-royal-zodiac-element">{tx(sign.element+" sign")}</span>
                <span className="nx-royal-zodiac-action">{tx("Read Sign")} <span aria-hidden="true">→</span></span>
              </Link>
            ))}
          </div>
        </div>

        <p className="text-sm leading-7" lang="en">
          Reading a chart in Hindi? <Link className="font-semibold underline" href="/zodiac#rashi-reference">Match a Rashi to its English sign name</Link> or <Link className="font-semibold underline" href="/weekly-love-horoscope">read this week’s love horoscope</Link>.
        </p>
        {/* Generate Kundli CTA */}
        <Card className="glass overflow-hidden border-[#D4AF37]/30 bg-gradient-to-r from-[#D4AF37]/5 via-[#0C152B]/20 to-[#D4AF37]/5 mb-12">
          <CardContent className="p-8 text-center space-y-4 max-w-2xl mx-auto">
            <Star className="mx-auto h-8 w-8 nx-accent-copy animate-pulse" />
            <h2 className="font-cinzel text-2xl font-bold">{tx("Looking for Deeper Personalization?")}</h2>
            <p className="text-sm naksh-muted-text">
              {tx("Zodiac signs provide general sign-level themes. A personalized Kundli calculates exact planetary degrees, ascendant temperament, and mahadasha timelines for your precise place and second of birth.")}
            </p>
            <Button asChild className="bg-[#D4AF37] hover:bg-[#B38F2E] text-slate-900 font-bold">
              <Link href="/kundli">{tx("Generate Free Kundli")}</Link>
            </Button>
          </CardContent>
        </Card>

        {/* Disclaimer */}
        <div className="rounded-xl border border-blue-500/25 bg-blue-500/5 p-4 text-xs naksh-muted-text leading-5">
          <Shield className="h-4 w-4 text-blue-400 mr-2 inline" />
          <strong>{tx("Disclaimer:")}</strong> {tx("All astrological details are for self-reflection and personal insight. They do not constitute formal medical, legal, or financial advice. We do not make guaranteed predictions.")}
        </div>
      </Section>
    </div>
  );
}
