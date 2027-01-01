import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

/* Owner-approved visual format cards. They are service-discovery links,
   never fabricated doctors, verified profiles, appointment slots or prices. */
const formats = [
  { title: "Video & Voice Consultations", subtitle: "Video, voice and chat options", src: "/approved-gallery/consult-photo.jpg", href: "/astrologers", cta: "Explore astrologers" },
  { title: "Traditional Astrology", subtitle: "Browse available consultation formats", src: "/approved-gallery/puja-hero.jpg", href: "/astrologers", cta: "Explore astrologers" },
  { title: "Kundli & Reports", subtitle: "Traditional Kundli and report guidance", src: "/approved-gallery/kundli-report.jpg", href: "/reports", cta: "Explore reports" },
  { title: "Puja & Traditions", subtitle: "Puja traditions and dates", src: "/approved-gallery/puja-ritual.jpg", href: "/puja-calendar", cta: "See festival dates" },
];

export function ConsultationGallery({ hasAvailableExperts }: { hasAvailableExperts: boolean }) {
  const cards = hasAvailableExperts ? formats : [
    { title: "Written questions", subtitle: "Send a private enquiry to support", src: formats[0].src, href: "/ask-astrologer", cta: "Ask a written question" },
    { title: "Explore your chart", subtitle: "Learn how to read your Lagna and Moon sign", src: formats[1].src, href: "/kundli", cta: "Create a free Kundli" },
    ...formats.slice(2)
  ];
  return (
    <section className="nx-consultation-gallery" aria-labelledby="nx-consultation-gallery-heading">
      <div className="nx-a-container">
        <div className="nx-consultation-gallery-heading">
          <div>
            <p>Personal guidance</p>
            <h2 id="nx-consultation-gallery-heading">{hasAvailableExperts ? "Find the right consultation format" : "Written questions and self-service tools"}</h2>
            <span>{hasAvailableExperts ? "Check current times before requesting an appointment." : "Sign in for a private enquiry, or start with a free chart."}</span>
          </div>
          <Link href={hasAvailableExperts ? "/astrologers" : "/ask-astrologer"}>{hasAvailableExperts ? "View available profiles" : "Send a written enquiry"} <ArrowRight size={15} aria-hidden="true"/></Link>
        </div>
        <div className="nx-consultation-gallery-cards">
          {cards.map(({title,subtitle,src,href,cta}) => (
            <article key={title} className="nx-consultation-gallery-card">
              <Image src={src} alt={title+" conceptual illustration"} width={640} height={300} unoptimized className="nx-consultation-gallery-photo" />
              <div className="nx-consultation-gallery-copy">
                
                <h3>{title}</h3>
                <p>{subtitle}</p>
                <Link href={!hasAvailableExperts && href === "/astrologers" ? "/ask-astrologer" : href}>
                  {!hasAvailableExperts && href === "/astrologers" ? "Written enquiry" : cta} <ArrowRight size={14} aria-hidden="true"/>
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
