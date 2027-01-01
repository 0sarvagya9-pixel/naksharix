"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, Circle, MessageCircle, Phone, Star, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/components/language-provider";

export type MarketplaceAstrologer = {
  id: string;
  name: string;
  specialty: string;
  languages: string[];
  experienceYears: number;
  rating: number;
  reviewCount?: number;
  pricePerMinute: number;
  pricePerSession?: number | null;
  bio: string;
  introLine?: string | null;
  photoUrl?: string | null;
  city?: string | null;
  country?: string | null;
  status?: string;
  hasSchedule?: boolean;
  availableForChat?: boolean;
  availableForCall?: boolean;
  availableForVideo?: boolean;
};

const filterClassName = "h-10 rounded-md border border-[#dca956]/45 bg-[#02112c] px-3 text-sm text-[#f8fafc] [color-scheme:dark] focus-visible:border-[#f3d382] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f3d382]/40";

function hasPublicRating(profile: MarketplaceAstrologer) {
  return Number.isInteger(profile.reviewCount) && (profile.reviewCount ?? 0) > 0 &&
    Number.isFinite(profile.rating) && profile.rating >= 1 && profile.rating <= 5;
}

export function AstrologerListing({ profiles = [] }: { profiles?: MarketplaceAstrologer[] }) {
  const { tr } = useLanguage();
  const [language, setLanguage] = useState("All");
  const [expertise, setExpertise] = useState("All");
  const [price, setPrice] = useState("All");
  const [rating, setRating] = useState("All");
  const source = profiles;

  const astrologers = useMemo(() => source.filter((astrologer) => {
    const languageOk = language === "All" || astrologer.languages.includes(language);
    const expertiseOk = expertise === "All" || astrologer.specialty.toLowerCase().includes(expertise.toLowerCase());
    const priceOk = price === "All" || (astrologer.pricePerSession ?? astrologer.pricePerMinute * 30) <= Number(price);
    const ratingOk = rating === "All" || (hasPublicRating(astrologer) && astrologer.rating >= Number(rating));
    return languageOk && expertiseOk && priceOk && ratingOk;
  }), [language, expertise, price, rating, source]);

  return (
    <>
      {source.length > 0 ? (
      <div className="mt-8 grid gap-3 rounded-lg border border-[#dca956]/25 bg-[#061d3c]/75 p-4 md:grid-cols-4" aria-label="Astrologer filters">
        <select aria-label="Filter astrologers by language" value={language} onChange={(event) => setLanguage(event.target.value)} className={filterClassName}>
          <option value="All">{tr("all")}</option><option value="English">{tr("english")}</option><option value="Hindi">{tr("hindi")}</option><option value="Hinglish">Hinglish</option>
        </select>
        <select aria-label="Filter astrologers by expertise" value={expertise} onChange={(event) => setExpertise(event.target.value)} className={filterClassName}>
          <option value="All">{tr("all")}</option><option value="Vedic">{tr("vedic")}</option><option value="Tarot">{tr("tarotWord")}</option><option value="Numerology">{tr("numerologyWord")}</option><option value="Kundli">Kundli</option>
        </select>
        <select aria-label="Filter astrologers by maximum 30-minute consultation amount" value={price} onChange={(event) => setPrice(event.target.value)} className={filterClassName}>
          <option value="All">{tr("all")}</option><option value="1000">Up to ₹1,000/session</option><option value="2000">Up to ₹2,000/session</option><option value="5000">Up to ₹5,000/session</option>
        </select>
        <select aria-label="Filter astrologers by minimum rating" value={rating} onChange={(event) => setRating(event.target.value)} className={filterClassName}>
          <option value="All">{tr("all")}</option><option value="4">4+ {tr("rating")}</option><option value="4.5">4.5+ {tr("rating")}</option><option value="4.8">4.8+ {tr("rating")}</option>
        </select>
      </div>
      ) : null}

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {astrologers.map((astrologer) => (
          <Card key={astrologer.id} className="glass overflow-hidden">
            <CardHeader>
              <div className="flex items-start gap-4">
                <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full border border-[#D4AF37]/30 bg-[#02112C] text-xl font-bold text-[#FFD700]">
                  <ProfilePhoto src={astrologer.photoUrl} name={astrologer.name} />
                </div>
                <div className="min-w-0">
                  <CardTitle className="flex items-center gap-2 font-cinzel text-lg">{astrologer.name}<BadgeCheck className="h-5 w-5 shrink-0 text-[#FFD700]" /></CardTitle>
                  <p className="mt-1 text-sm naksh-muted-text">{astrologer.introLine || astrologer.specialty}</p>
                  {astrologer.city || astrologer.country ? <p className="mt-1 text-xs naksh-muted-text">{[astrologer.city, astrologer.country].filter(Boolean).join(", ")}</p> : null}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#734c1b]">
                {hasPublicRating(astrologer) && <><Star className="h-4 w-4 fill-current" aria-hidden="true" />
                  {astrologer.rating.toFixed(1)} {tr("rating")} ({astrologer.reviewCount}) · </>} {astrologer.experienceYears}+ {tr("years")} | {astrologer.pricePerSession !== null && astrologer.pricePerSession !== undefined ? `INR ${astrologer.pricePerSession} / 30-minute session` : `INR ${astrologer.pricePerMinute}/min · 30-minute session total INR ${(astrologer.pricePerMinute * 30).toFixed(2)}`}
              </div>
              <p className="flex items-center gap-2 text-sm text-[#176b48]"><Circle className="h-2 w-2 fill-current" /> {astrologer.hasSchedule ? "Check available times" : "No session times listed"}</p>
              <div className="flex flex-wrap gap-2 text-xs">
                {astrologer.availableForChat ? <span className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/20 px-2 py-1"><MessageCircle className="h-3 w-3" /> Chat</span> : null}
                {astrologer.availableForCall ? <span className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/20 px-2 py-1"><Phone className="h-3 w-3" /> Call</span> : null}
                {astrologer.availableForVideo ? <span className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/20 px-2 py-1"><Video className="h-3 w-3" /> Video</span> : null}
              </div>
              <p className="line-clamp-3 text-sm naksh-muted-text">{astrologer.bio}</p>
              <p className="text-sm">{tr("languages")}: {astrologer.languages.join(", ")}</p>
              <div className="flex flex-wrap gap-2">
                <Button asChild><Link href={`/astrologers/${astrologer.id}`}>{tr("viewProfile")}</Link></Button>
                {astrologer.hasSchedule ? <Button variant="outline" asChild><Link href={`/consultation/book/${astrologer.id}`}>{tr("bookConsultation")}</Link></Button> :
                  <Button variant="outline" asChild><Link href="/ask-astrologer">Send written enquiry</Link></Button>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {!astrologers.length ? (
        <div className="mt-6 rounded-lg border border-[#decba9] nx-surface-panel p-5 text-sm text-[#414553]">
          <p className="font-semibold">{source.length ? tr("noAstrologersMatch") : "No astrologers are approved for live booking at the moment."}</p>
          {!source.length ? <p className="mt-2">You can send a private written enquiry to our support team. This is not a confirmed appointment and does not guarantee an expert reply.</p> : null}
          <div className="mt-4 flex flex-wrap gap-3">
            {source.length ? <Button type="button" variant="outline" onClick={() => { setLanguage("All"); setExpertise("All"); setPrice("All"); setRating("All"); }}>Reset filters</Button> : null}
            {!source.length ? <Button asChild><Link href="/ask-astrologer">Send written enquiry</Link></Button> : null}
            <Button variant="outline" asChild><Link href="/contact">Contact support</Link></Button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function ProfilePhoto({ src, name }: { src?: string | null; name: string }) {
  const safeSrc = safeImageUrl(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [safeSrc]);

  if (!safeSrc || failed) return <>{getInitials(name)}</>;

  return (
    <Image
      src={safeSrc}
      alt={name}
      width={64}
      height={64}
      unoptimized
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover"
    />
  );
}

function safeImageUrl(value?: string | null) {
  const raw = value?.trim();
  if (!raw) return "";
  if (raw.startsWith("/")) return raw;

  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "A";
}
