import { isBookableConsultationSlot, verifiedConsultationPractitioner } from "@/lib/consultations/slot-contract";
import { EditorialServiceBanner } from "@/components/home/editorial-service-banner";
import type { Metadata } from "next";
import { AstrologersPageContent } from "@/components/astrologers-page-content";
import { prisma } from "@/lib/db";
import { seo } from "@/lib/seo";

export const metadata: Metadata = seo({
  title: "Astrologer Profiles - Naksharix",
  description: "Check approved astrologer profiles and availability or send a private written enquiry to support.",
  path: "/astrologers",
  keywords: ["Astrologers", "Astrology Consultation", "Vedic Astrologer", "Tarot Reader"]
});

export const dynamic = "force-dynamic";

export default async function AstrologersPage() {
  const profiles = await prisma.astrologerProfile.findMany({
    where: { status: "APPROVED" },
    orderBy: [{ availabilityStatus: "asc" }, { rating: "desc" }],
    include: {
      user: {select: {role: true, emailVerified: true, emailVerifiedAt: true}},
      slots: {where: {isActive: true, isHoliday: false, status: "ONLINE"}}
    },
    take: 30
  }).then((items) => items.filter(verifiedConsultationPractitioner).map((profile) => ({
    hasSchedule: profile.slots.some(slot => isBookableConsultationSlot(slot) && (
      (slot.consultationType === "CHAT" && profile.availableForChat) ||
      (slot.consultationType === "CALL" && profile.availableForCall) ||
      (slot.consultationType === "VIDEO" && profile.availableForVideo)
    )),
    id: profile.id,
    name: profile.displayName,
    specialty: profile.specialization,
    languages: profile.languages,
    experienceYears: profile.experienceYears,
    rating: profile.rating || 0,
    reviewCount: profile.reviewCount,
    pricePerMinute: Number(profile.consultationPrice),
    pricePerSession: profile.pricePerSession ? Number(profile.pricePerSession) : null,
    bio: profile.bio,
    introLine: profile.introLine,
    photoUrl: profile.photoUrl,
    city: profile.city,
    country: profile.country,
    status: profile.availabilityStatus,
    availableForChat: profile.availableForChat,
    availableForCall: profile.availableForCall,
    availableForVideo: profile.availableForVideo
  }))).catch(() => []);

  const hasSchedule = profiles.some(profile => profile.hasSchedule);
  return <><EditorialServiceBanner eyebrow="MEET THE ASTROLOGERS"
    headline={profiles.length ? "Find guidance from an approved practitioner" : "Ask a written astrology question"}
    caption={hasSchedule ? "Check each profile’s current availability before booking." : "No live session times are listed here. You can sign in and send a question to support for review. A personal reply is not guaranteed."}
    image="/naksharix/editorial-consultation.svg" imageAlt="Original astrology consultation illustration"
    link={hasSchedule ? "/consultation" : "/ask-astrologer"} linkLabel={hasSchedule ? "Browse consultation options" : "Send a written enquiry"} />
    <AstrologersPageContent profiles={profiles} /></>;
}
