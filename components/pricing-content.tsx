"use client";

import Link from "next/link";
import { Calculator, CalendarDays, Check, FileText, ShoppingBag, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Section } from "@/components/section";

const services = [
  {
    id: "free-tools",
    title: "Free Astrology Tools",
    price: "Free",
    description: "Use available Kundli, Panchang, horoscope, numerology, tarot, and calculator experiences.",
    features: ["Kundli generation", "Panchang and horoscope", "Numerology and tarot", "Free calculators"],
    href: "/free-calculators",
    cta: "Explore Free Tools",
    icon: Calculator
  },
  {
    id: "reports",
    title: "Premium Digital Reports",
    price: "Price shown per report",
    description: "Choose an available premium report and complete Razorpay checkout only from its report page.",
    features: ["Server-verified payment", "Secure report unlock", "Saved report access", "PDF download when available"],
    href: "/reports",
    cta: "View Reports",
    icon: FileText
  },
  {
    id: "pujas",
    title: "Puja Booking Requests",
    price: "Published fee on each Puja",
    description: "Request a Puja date; the ₹1,100 platform coordination fee is payable only after Pandit acceptance and an agreed schedule.",
    features: ["Subject to actual Pandit availability", "No payment on initial request", "Confirmed Pandit and date before checkout", "Private status tracking"],
    href: "/pujas",
    cta: "Explore Pujas",
    icon: CalendarDays
  },
  {
    id: "shop",
    title: "Spiritual Shop",
    price: "Owner-approved prices only",
    description: "Browse listed products, add them to cart and place an order at the displayed total. Naksharix manages fulfilment.",
    features: ["Product reference photos", "Add to Cart", "My Orders tracking", "Secure Razorpay checkout"],
    href: "/shop",
    cta: "Explore Shop",
    icon: ShoppingBag
  },
  {
    id: "consultations",
    title: "Astrologer Consultations",
    price: "Check current availability",
    description: "A session requires an available time on an approved profile. When no times are listed, you can sign in to send a written question to support.",
    features: ["Check times and fees before booking", "A written question does not reserve a session", "An expert reply is not guaranteed"],
    href: "/consultation",
    cta: "Check availability",
    icon: CalendarDays
  }
];

export function PricingContent({ pujaPriceLabel, pujaEnabled }: { pujaPriceLabel: string; pujaEnabled: boolean }) {
  return (
    <Section>
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[#00f5a0]">Service guide</p>
        <h1 className="mt-3 font-cinzel text-4xl font-black text-[#FFD700]">Services and Pricing</h1>
        <p className="mt-4 naksh-muted-text">
          Naksharix does not currently sell public monthly AI subscriptions. Open a report for its price or check the consultation page for session times. Puja requests depend on Pandit availability. Checkout opens only after confirmation.
        </p>
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {services.map(({ id, title, price, description, features, href, cta, icon: Icon }) => (
          <Card key={id} className="relative overflow-hidden border-[#D4AF37]/25 bg-[#02112C]/82">
            <CardHeader>
              <Icon className="h-7 w-7 text-[#00f5a0]" />
              <CardTitle as="h2" className="mt-4 font-cinzel">{title}</CardTitle>
              <p className="nx-accent-copy text-xl font-black">{id === "pujas" ? pujaPriceLabel : price}</p>
              <p className="text-sm leading-6 naksh-muted-text">{id==="pujas" && !pujaEnabled ? "Puja bookings and online payments are paused until verified Pandits are available. No advance payment is due." : description}</p>
            </CardHeader>
            <CardContent className="flex h-full flex-col">
              <ul className="space-y-3 text-sm naksh-muted-text">
                {(id==="pujas" && !pujaEnabled ? ["Coming Soon", "No advance payment", "Existing bookings remain accessible", "Verified Pandit required before launch"] : features).map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#01A361]" />
                    {feature}
                  </li>
                ))}
              </ul>
              <Button asChild className="mt-6 w-full">
                <Link href={href}><Sparkles className="h-4 w-4" />{id==="pujas"&&!pujaEnabled?"Puja Coming Soon":cta}</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="mx-auto mt-8 max-w-3xl text-center text-sm leading-6 naksh-muted-text">
        AI Astrologer is available as a separate guided experience with consent when the provider is configured. Shop supports priced orders and Razorpay checkout. A Puja request requires Pandit acceptance and an agreed schedule. No payment is collected on an initial request. Public subscriptions are not active.
      </p>
    </Section>
  );
}
