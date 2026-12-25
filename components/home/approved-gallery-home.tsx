"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { useLanguage } from "@/components/language-provider";
import { usePublicCopy } from "@/components/localized-public-copy";
import Link from "next/link";
import { ArrowRight, CalendarDays, HeartHandshake, Hash, MoonStar, Sparkles, SunMedium } from "lucide-react";
import { CelestialEmblem } from "@/components/visual/zodiac-icons";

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

type PujaLinkLabel = "Puja & Traditions" | "Check Puja availability" | "Puja services · Coming Soon";

export function GalleryPujaLink({ label = "Puja & Traditions" }: { label?: PujaLinkLabel }) {
  const {tx} = usePublicCopy();
  return <Link href="/pujas" className="underline underline-offset-4">{tx(label)}</Link>;
}

export function ApprovedGalleryHome({ pujaLink }: { pujaLink: ReactNode }) {
  const {preview}=useLanguage();
  const {tx,attrs}=usePublicCopy();
  return (
    <div className="nx-approved-home" data-visual-source="NAKSHARIX_DESIGN_APPROVAL_20261106">
      <link rel="preload" as="image" href="/approved-gallery/hero-astrolabe.webp" type="image/webp" fetchPriority="high" />
      <section className="nx-a-hero" aria-labelledby="nx-a-heading">
        <div className="nx-a-hero-copy" dir={preview?.direction}>
          <span className="nx-a-eyebrow">{tx("NAKSHARIX · Ancient wisdom for modern life")}</span>
          <h1 id="nx-a-heading" {...attrs("Discover your")}>{tx("Discover your")} <span>{tx("cosmic journey.")}</span></h1>
          <p {...attrs("Naksharix is an online Vedic astrology platform for free Kundli tools, Panchang, horoscopes, spiritual traditions and optional personalized reports.")}>{tx("Naksharix is an online Vedic astrology platform for free Kundli tools, Panchang, horoscopes, spiritual traditions and optional personalized reports.")} <Link href="/about" className="underline underline-offset-4">{tx("About Naksharix")}</Link></p>
          <div className="nx-a-actions">
            <Link href="/kundli" className="nx-a-button nx-a-primary">
              <MoonStar size={17} aria-hidden="true"/> {tx("Create Free Kundli")} <ArrowRight size={16} aria-hidden="true"/>
            </Link>
            <Link href="/free-calculators" className="nx-a-button">
              {tx("Explore Free Tools")} <ArrowRight size={16} aria-hidden="true"/>
            </Link>
          </div>
        </div>
        <div className="nx-a-hero-art" role="img" aria-label={tx("Golden Vedic zodiac artwork, symbolizing traditional astrology")} />
      </section>
      <div className="nx-a-container">
        <nav className="nx-a-tools" aria-label={tx("Popular astrology tools")}>
          {tools.map(({ title, subtitle, href, icon: Icon }) => (
            <Link href={href} key={href} className="nx-a-tool">
              <Icon size={30} strokeWidth={1.45} aria-hidden="true"/>
              <strong {...attrs(title)}>{tx(title)}</strong>
              <small {...attrs(subtitle)}>{tx(subtitle)}</small>
            </Link>
          ))}
        </nav>
        <nav aria-label={tx("Explore personal services")} className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm font-semibold">
          <Link href="/reports" className="underline underline-offset-4">{tx("Compare personalized reports")}</Link>
          {pujaLink}
          <Link href="/consultation" className="underline underline-offset-4">{tx("Check astrologer availability")}</Link>
        </nav>
        <section className="nx-a-section" aria-labelledby="nx-a-services">
          <div className="nx-a-section-heading">
            <span>{tx("Curated experiences")}</span>
            <h2 id="nx-a-services">{tx("Our key services")}</h2>
            <p>{tx("Clear navigation, thoughtful imagery and genuinely useful features.")}</p>
          </div>
          <div className="nx-a-services">
            {cards.map(card => (
              <article className="nx-a-card" key={card.href}>
                <Link href={card.href} aria-label={tx(card.action)} className="nx-a-image-link">
                  <Image src={card.image} alt={tx(card.alt)} width={680} height={360}
                    unoptimized className="nx-a-card-image"/>
                </Link>
                <div className="nx-a-card-copy">
                  <h3 {...attrs(card.title)}>{tx(card.title)}</h3>
                  <p {...attrs(card.copy)}>{tx(card.copy)}</p>
                  <Link href={card.href}>{tx(card.action)} <ArrowRight size={14} aria-hidden="true"/></Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
      <section className="nx-a-section nx-a-extra" aria-labelledby="nx-a-tools-extra">
        <div className="nx-a-container">
          <div className="nx-a-section-heading">
            <span>{tx("Explore more")}</span>
            <h2 id="nx-a-tools-extra">{tx("Tools for everyday reflection")}</h2>
            <p>{tx("Traditional insights, clearly explained without exaggerated promises.")}</p>
          </div>
          <div className="nx-a-extra-grid">
            <Link href="/horoscope" className="nx-a-extra-card">
              <span className="nx-emblem-badge" aria-hidden="true"><CelestialEmblem variant="zodiac" size={22} /></span>
              <strong>{tx("Zodiac & Horoscope")}</strong>
              <p>{tx("Explore daily, weekly and yearly horoscope topics.")}</p>
              <b>{tx("Explore")} <ArrowRight size={14} aria-hidden="true"/></b>
            </Link>
            <Link href="/free-calculators" className="nx-a-extra-card">
              <span className="nx-emblem-badge" aria-hidden="true"><CelestialEmblem variant="compass" size={22} /></span>
              <strong>{tx("Free calculators")}</strong>
              <p>{tx("Discover Nakshatra, Lagna and numerology tools.")}</p>
              <b>{tx("Explore")} <ArrowRight size={14} aria-hidden="true"/></b>
            </Link>
            <Link href="/festival-calendar" className="nx-a-extra-card">
              <span className="nx-emblem-badge" aria-hidden="true"><CelestialEmblem variant="calendar" size={22} /></span>
              <strong>{tx("Festival calendar")}</strong>
              <p>{tx("Find traditional festival and puja reference dates.")}</p>
              <b>{tx("Explore")} <ArrowRight size={14} aria-hidden="true"/></b>
            </Link>
          </div>
        </div>
      </section>
      <div className="nx-a-band">✧ &nbsp; {tx("Designed for clarity, trust and the joy of discovery")} &nbsp; ✧</div>
      <div className="nx-a-bridge" aria-hidden="true" />
    </div>
  );
}
