"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { useLanguage } from "@/components/language-provider";
import { usePublicCopy } from "@/components/localized-public-copy";
import type { Locale } from "@/lib/i18n";
import styles from "@/components/navigation-accessibility.module.css";

export function Footer() {
  const { tr, locale, preview } = useLanguage();
  const {tx,attrs}=usePublicCopy();
  const groups = footerGroups(preview ? "en" : locale);

  return (
    <footer
      style={{
        borderTop: "1px solid rgba(133, 66, 51, 0.21)",
        background: "rgba(255, 248, 240, 0.97)",
        backdropFilter: "blur(10px) saturate(130%)",
        WebkitBackdropFilter: "blur(10px) saturate(130%)",
      }}
    >
      <div className="mx-auto max-w-7xl px-4 py-10 sm:py-12">
        <div className="grid gap-8 lg:grid-cols-[1.4fr_2.6fr]">
          <div className="max-w-sm">
            <BrandLogo href={locale === "hi" ? "/hi" : "/"} homeLabel={locale === "hi" ? `Naksharix ${tr("navHome")}` : undefined} />
            <p className="mt-4 text-sm leading-7" style={{ color: "#525866" }}>
              {preview?tx("Explore Kundli, Panchang, horoscope, numerology, tarot, digital reports, and consultation booking."):tr("footerCopy")}
            </p>
            <Link href="/email-updates" className="mt-4 inline-block text-sm font-semibold underline underline-offset-2" style={{ color: "#725022" }}>{preview?tx("Email updates and offers"):locale === "hi" ? "ईमेल अपडेट और ऑफ़र" : "Email updates and offers"}</Link>
            <p className="mt-3 text-xs leading-6" style={{ color: "#676d7a" }}>
              {preview?tx("Astrology and spiritual guidance for personal reflection."):locale === "hi" ? "ज्योतिषीय जानकारी व्यक्तिगत चिंतन के लिए है।" : "Astrology and spiritual guidance for personal reflection."}
            </p>
          </div>

          <nav aria-label={tx("Footer navigation")} className={`grid gap-6 sm:grid-cols-2 ${styles.footerNavigation}`}>
            {groups.map((group) => (
              <div key={group.title}>
                <p
                  className="mb-3 font-cinzel font-bold"
                  style={{ fontSize: 12, color: "#17181d", letterSpacing: "0.08em", textTransform: "uppercase" }}
                >
                  <span {...attrs(group.title)}>{tx(group.title)}</span>
                </p>
                <div className="flex flex-col gap-2">
                  {group.links.map((link) => (
                    <Link
                      key={`${group.title}-${link.href}`}
                      href={link.href}
                      className="text-xs transition-colors hover:text-[#c98924]"
                      style={{ color: "#525866", fontWeight: 500 }}
                    >
                      <span {...attrs(link.label)}>{tx(link.label)}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div
          className="mt-10 flex flex-col items-center justify-between gap-2 pt-6 sm:flex-row"
          style={{ borderTop: "1px solid rgba(255, 255, 255, 0.35)" }}
        >
          <p style={{ fontSize: 11, color: "#525866" }}>
            © {new Date().getFullYear()} Naksharix. {tx("All rights reserved.")}
          </p>
          <p style={{ fontSize: 11, color: "#525866" }}>
            <Link href="/advertising" className="underline underline-offset-2">{preview?tx("Advertising & privacy"):locale === "hi" ? "विज्ञापन और गोपनीयता" : "Advertising & privacy"}</Link>
            {" · "}
            <Link href="/image-credits" className="underline underline-offset-2">{tx("Image credits")}</Link>
            {" · "}
            {preview?tx("Explore traditional astrology, reports, consultations, Puja information and spiritual products"):locale === "hi" ? "वैदिक ज्योतिष, रिपोर्ट, परामर्श, पूजा और आध्यात्मिक उत्पाद" : "Explore traditional astrology, reports, consultations, Puja information and spiritual products"}
          </p>
        </div>
      </div>
    </footer>
  );
}

function footerGroups(locale: Locale) {
  if (locale === "hi") {
    return [
      {
        title: "टूल्स",
        links: [
          ["कुंडली", "/hi/free-kundli"],
          ["मिलान", "/hi/kundli-milan"],
          ["अंक ज्योतिष", "/numerology"],
          ["मुफ़्त कैलकुलेटर", "/free-calculators"],
          ["टैरो", "/tarot"],
          ["कुंभ मेला 2027", "/hi/kumbh-mela-2027"],
          ["पर्व कैलेंडर", "/hi/festival-calendar"],
          ["ग्रहण 2027", "/hi/grahan-2027"],
        ],
      },
      {
        title: "राशिफल",
        links: [
          ["राशिफल हब", "/horoscope"],
          ["दैनिक राशिफल", "/hi/aaj-ka-rashifal"],
          ["साप्ताहिक राशिफल", "/weekly-horoscope"],
          ["वार्षिक राशिफल", "/yearly-horoscope"],
        ],
      },
      {
        title: "सेवाएँ",
        links: [
          ["प्रीमियम रिपोर्ट", "/reports"],
          ["ज्योतिषी", "/astrologers"],
          ["परामर्श", "/consultation"],
          ["सेव की गई रिपोर्ट", "/saved-reports"],
          ["मेरी बुकिंग", "/dashboard/bookings"],
        ],
      },
      {
        title: "सहायता",
        links: [
          ["हमारे बारे में", "/hi/about"],
          ["संपर्क", "/contact"],
          ["सामान्य प्रश्न", "/faq"],
          ["अस्वीकरण", "/disclaimer"],
        ],
      },
      {
        title: "कानूनी",
        links: [
          ["गोपनीयता नीति", "/privacy-policy"],
          ["नियम और शर्तें", "/terms-and-conditions"],
          ["वापसी नीति", "/refund-policy"],
          ["डिलीवरी नीति", "/delivery-policy"],
        ],
      },
    ].map(normalizeGroup);
  }

  if (locale === "hinglish") {
    return [
      {
        title: "Tools",
        links: [
          ["Kundli", "/kundli"],
          ["Match Making", "/matchmaking"],
          ["Numerology", "/numerology"],
          ["Free Calculators", "/free-calculators"],
          ["Tarot", "/tarot"],
          ["Kumbh Mela 2027", "/kumbh-mela-2027"],
          ["Festival Calendar", "/festival-calendar"],
          ["Grahan 2027", "/grahan-2027"],
        ],
      },
      {
        title: "Horoscope",
        links: [
          ["Horoscope Hub", "/horoscope"],
          ["Daily Horoscope", "/daily-horoscope"],
          ["Weekly Horoscope", "/weekly-horoscope"],
          ["Yearly Horoscope", "/yearly-horoscope"],
        ],
      },
      {
        title: "Services",
        links: [
          ["Premium Reports", "/reports"],
          ["Astrologers", "/astrologers"],
          ["Consultation", "/consultation"],
          ["Saved Reports", "/saved-reports"],
          ["My Bookings", "/dashboard/bookings"],
        ],
      },
      {
        title: "Support",
        links: [
          ["About Us", "/about"],
          ["Contact", "/contact"],
          ["FAQ", "/faq"],
          ["Disclaimer", "/disclaimer"],
        ],
      },
      {
        title: "Legal",
        links: [
          ["Privacy Policy", "/privacy-policy"],
          ["Terms & Conditions", "/terms-and-conditions"],
          ["Refund Policy", "/refund-policy"],
          ["Delivery Policy", "/delivery-policy"],
        ],
      },
    ].map(normalizeGroup);
  }

  return [
    {
      title: "Tools",
      links: [
        ["Kundli", "/kundli"],
        ["Match Making", "/matchmaking"],
        ["Numerology", "/numerology"],
        ["Free Calculators", "/free-calculators"],
        ["Tarot", "/tarot"],
          ["Kumbh Mela 2027", "/kumbh-mela-2027"],
          ["Festival Calendar", "/festival-calendar"],
          ["Grahan 2027", "/grahan-2027"],
      ],
    },
    {
      title: "Horoscope",
      links: [
        ["Horoscope Hub", "/horoscope"],
        ["Daily Horoscope", "/daily-horoscope"],
        ["Weekly Horoscope", "/weekly-horoscope"],
        ["Yearly Horoscope", "/yearly-horoscope"],
      ],
    },
    {
      title: "Services",
      links: [
        ["Premium Reports", "/reports"],
        ["Astrologers", "/astrologers"],
        ["Consultation", "/consultation"],
        ["Saved Reports", "/saved-reports"],
        ["My Bookings", "/dashboard/bookings"],
      ],
    },
    {
      title: "Support",
      links: [
        ["About Us", "/about"],
        ["Contact", "/contact"],
        ["FAQ", "/faq"],
        ["Disclaimer", "/disclaimer"],
      ],
    },
    {
      title: "Legal",
      links: [
        ["Privacy Policy", "/privacy-policy"],
        ["Terms & Conditions", "/terms-and-conditions"],
        ["Refund Policy", "/refund-policy"],
        ["Delivery Policy", "/delivery-policy"],
      ],
    },
  ].map(normalizeGroup);
}

function normalizeGroup(group: { title: string; links: string[][] }) {
  return { title: group.title, links: group.links.map(([label, href]) => ({ label, href })) };
}
