"use client";

import Image from "next/image";
import { useLanguage } from "@/components/language-provider";
import Link from "next/link";
import { ArrowRight, CalendarDays, HeartHandshake, Hash, MoonStar, Sparkles, SunMedium } from "lucide-react";

/**
 * Owner-approved 6 November 2026 gallery: editorial light homepage.
 * Every button is a real existing destination, not a decorative mock control.
 * Keep checkout prices, reviews and provider status in their existing data flows.
 */
const tools = [
  { title: "Kundli", subtitle: "Birth chart", href: "/kundli", icon: MoonStar },
  { title: "Matching", subtitle: "Compatibility", href: "/matchmaking", icon: HeartHandshake },
  { title: "Panchang", subtitle: "Dates & Tithi", href: "/panchang", icon: CalendarDays },
  { title: "Horoscope", subtitle: "Daily insights", href: "/horoscope", icon: SunMedium },
  { title: "Numerology", subtitle: "Life numbers", href: "/numerology", icon: Hash },
  { title: "Tarot", subtitle: "Reflection", href: "/tarot", icon: Sparkles },
];

const cards = [
  {
    title: "Puja & Traditions",
    copy: "Explore cultural rituals and ceremony options",
    image: "/approved-gallery/puja-ritual.jpg",
    alt: "Representative traditional puja ritual photograph",
    href: "/pujas",
    action: "Explore puja",
  },
  {
    title: "Spiritual Catalogue",
    copy: "View Rudraksha, malas and yantra collections",
    image: "/approved-gallery/shop-remedies.jpg",
    alt: "Rudraksha mala reference product photograph or illustration",
    href: "/shop",
    action: "Browse catalogue",
  },
  {
    title: "Personal Reports",
    copy: "Find clear, structured report formats",
    image: "/approved-gallery/kundli-report.jpg",
    alt: "Golden zodiac wheel illustrating astrology reports",
    href: "/reports",
    action: "Browse reports",
  },
  {
    title: "Astrologer Consultations",
    copy: "Compare profiles, session types and availability",
    image: "/approved-gallery/consult-photo.jpg",
    alt: "Consultation illustration",
    href: "/consultation",
    action: "Find guidance",
  },
];

export function ApprovedGalleryHome({ pujaEnabled }: { pujaEnabled: boolean }) {
  const {preview}=useLanguage();
  const core=preview?.copy;
  const titles:Record<string,string|undefined>={"/kundli":core?.kundli,"/panchang":core?.panchang,"/horoscope":core?.horoscope,"/pujas":core?.puja,"/reports":core?.reports,"/shop":core?.shop,"/consultation":core?.consultation};
  return (
    <div className="nx-approved-home" data-visual-source="NAKSHARIX_DESIGN_APPROVAL_20261106">
      <link rel="preload" as="image" href="/approved-gallery/hero-astrolabe.jpg" fetchPriority="high" />
      <section className="nx-a-hero" aria-labelledby="nx-a-heading">
        <div className="nx-a-hero-copy">
          <span className="nx-a-eyebrow">NAKSHARIX · Ancient wisdom for modern life</span>
          <h1 id="nx-a-heading">Discover your <span>cosmic journey.</span></h1>
          <p>Naksharix is an online Vedic astrology platform for free Kundli tools, Panchang, horoscopes, spiritual traditions and optional personalized reports. <Link href="/about" className="underline underline-offset-4">About Naksharix</Link></p>
          <div className="nx-a-actions">
            <Link href="/kundli" className="nx-a-button nx-a-primary">
              <MoonStar size={17} aria-hidden="true"/> {core?.kundli ?? "Create Free Kundli"} <ArrowRight size={16} aria-hidden="true"/>
            </Link>
            <Link href="/free-calculators" className="nx-a-button">
              Explore Free Tools <ArrowRight size={16} aria-hidden="true"/>
            </Link>
          </div>
        </div>
        <div className="nx-a-hero-art" role="img" aria-label="Golden Vedic zodiac artwork, symbolizing traditional astrology" />
      </section>
      <div className="nx-a-container">
        <nav className="nx-a-tools" aria-label="Popular astrology tools">
          {tools.map(({ title, subtitle, href, icon: Icon }) => (
            <Link href={href} key={href} className="nx-a-tool">
              <Icon size={30} strokeWidth={1.45} aria-hidden="true"/>
              <strong lang={titles[href]?preview?.code:undefined} dir={titles[href]?preview?.direction:undefined}>{titles[href]??title}</strong>
              <small>{subtitle}</small>
            </Link>
          ))}
        </nav>
        <nav aria-label="Explore personal services" className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm font-semibold">
          <Link href="/reports" className="underline underline-offset-4">Compare personalized reports</Link>
          <Link href="/pujas" className="underline underline-offset-4">{pujaEnabled ? "Check Puja availability" : "Puja services · Coming Soon"}</Link>
          <Link href="/consultation" className="underline underline-offset-4">Check astrologer availability</Link>
        </nav>
        <section className="nx-a-section" aria-labelledby="nx-a-services">
          <div className="nx-a-section-heading">
            <span>Curated experiences</span>
            <h2 id="nx-a-services">Our key services</h2>
            <p>Clear navigation, thoughtful imagery and genuinely useful features.</p>
          </div>
          <div className="nx-a-services">
            {cards.map(card => (
              <article className="nx-a-card" key={card.href}>
                <Link href={card.href} aria-label={card.action} className="nx-a-image-link">
                  <Image src={card.image} alt={card.alt} width={680} height={360}
                    unoptimized className="nx-a-card-image"/>
                </Link>
                <div className="nx-a-card-copy">
                  <h3 lang={titles[card.href]?preview?.code:undefined} dir={titles[card.href]?preview?.direction:undefined}>{titles[card.href]??card.title}</h3>
                  <p>{card.copy}</p>
                  <Link href={card.href}>{core?.explore??card.action} <ArrowRight size={14} aria-hidden="true"/></Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
      <section className="nx-a-section nx-a-extra" aria-labelledby="nx-a-tools-extra">
        <div className="nx-a-container">
          <div className="nx-a-section-heading">
            <span>Explore more</span>
            <h2 id="nx-a-tools-extra">Tools for everyday reflection</h2>
            <p>Traditional insights, clearly explained without exaggerated promises.</p>
          </div>
          <div className="nx-a-extra-grid">
            <Link href="/horoscope" className="nx-a-extra-card">
              <span aria-hidden="true">♈</span>
              <strong>Zodiac & Horoscope</strong>
              <p>Explore daily, weekly and yearly horoscope topics.</p>
              <b>Explore <ArrowRight size={14} aria-hidden="true"/></b>
            </Link>
            <Link href="/free-calculators" className="nx-a-extra-card">
              <span aria-hidden="true">◇</span>
              <strong>Free calculators</strong>
              <p>Discover Nakshatra, Lagna and numerology tools.</p>
              <b>Explore <ArrowRight size={14} aria-hidden="true"/></b>
            </Link>
            <Link href="/festival-calendar" className="nx-a-extra-card">
              <span aria-hidden="true">❖</span>
              <strong>Festival calendar</strong>
              <p>Find traditional festival and puja reference dates.</p>
              <b>Explore <ArrowRight size={14} aria-hidden="true"/></b>
            </Link>
          </div>
        </div>
      </section>
      <div className="nx-a-band">✧ &nbsp; Designed for clarity, trust and the joy of discovery &nbsp; ✧</div>
      <div className="nx-a-bridge" aria-hidden="true" />
    </div>
  );
}
