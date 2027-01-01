import { isBookableConsultationSlot, verifiedConsultationPractitioner } from "@/lib/consultations/slot-contract";
import type { Metadata } from "next";
import { AstrologersPageContent } from "@/components/astrologers-page-content";
import { ConsultationGallery } from "@/components/consultation-gallery";
import { EditorialServiceBanner } from "@/components/home/editorial-service-banner";
import { prisma } from "@/lib/db";
import { seo } from "@/lib/seo";

export const metadata: Metadata = {
  ...seo({
    title: "Astrology Consultations",
    description: "Check current availability for astrology consultations or send a private written question for support review.",
    path: "/consultation",
    keywords: ["Astrology Consultation", "Astrologer Booking", "Vedic Astrologer", "Live Consultation"]
  }),
  robots: { index: true, follow: true }
};

export const dynamic = "force-dynamic";

export default async function ConsultationPage() {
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
  return <><EditorialServiceBanner eyebrow="HOME / EXPERT GUIDANCE"
    headline="Astrologer Consultations"
    caption={hasSchedule
      ? "Check each practitioner’s language, session format and current availability before requesting a time."
      : "No live session times are listed here. Sign in to send a private written question to support. This does not reserve a session or guarantee an expert reply."}
    image="https://upload.wikimedia.org/wikipedia/commons/0/04/Astrologer.jpg" imageAlt="Representative astrology consultation exhibition photograph, by Ravikiran, CC BY-SA 4.0"
    link="/ask-astrologer" linkLabel="Ask a written question" />
    <ConsultationGallery hasAvailableExperts={hasSchedule} />
    <AstrologersPageContent profiles={profiles} /></>;
}
