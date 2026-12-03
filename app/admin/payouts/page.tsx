import type { Metadata } from "next";
import { PayoutOverview } from "@/components/admin/payout-overview";
import { requireAdminRole } from "@/lib/auth/roles";
import { prisma } from "@/lib/db";
import { seo } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = seo({
  title: "Admin Payout Dashboard - Naksharix",
  description: "Review Naksharix astrologer payouts, pending earnings, and manual payout records.",
  path: "/admin/payouts"
});

export default async function AdminPayoutsPage() {
  await requireAdminRole();
  const [payouts, profiles] = await Promise.all([
    prisma.payout.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, amount: true, status: true, createdAt: true, astrologerProfile: { select: { displayName: true } } }, take: 50 }),
    prisma.astrologerProfile.findMany({ select: { id: true, displayName: true, bookings: { where: { status: "COMPLETED", paymentStatus: "PAID" }, select: { amount: true } }, payouts: { where: { status: { in: ["PAID", "COMPLETED"] } }, select: { amount: true } } } })
  ]);
  const pendingRows = profiles.map((profile) => {
    const gross = profile.bookings.reduce((sum, booking) => sum + Number(booking.amount), 0);
    const paid = profile.payouts.reduce((sum, payout) => sum + Number(payout.amount), 0);
    return { id: profile.id, displayName: profile.displayName, pending: Math.max(0, gross - paid), gross, paid };
  }).filter((row) => row.pending > 0);

  return <PayoutOverview balances={pendingRows} payouts={payouts.map(row => ({
    id: row.id, name: row.astrologerProfile.displayName, amount: String(row.amount), status: row.status,
    createdAt: row.createdAt.toISOString(),
  }))} />;
}
