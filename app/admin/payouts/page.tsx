import type { Metadata } from "next";
import { PayoutOverview } from "@/components/admin/payout-overview";
import { requireAdminRole } from "@/lib/auth/roles";
import { prisma } from "@/lib/db";
import { seo } from "@/lib/seo";
import { consultationPayoutSnapshot } from "@/lib/consultations/payout-ledger";

export const dynamic = "force-dynamic";

export const metadata: Metadata = seo({
  title: "Admin Payout Dashboard - Naksharix",
  description: "Review Naksharix astrologer payouts, pending earnings, and manual payout records.",
  path: "/admin/payouts"
});

export default async function AdminPayoutsPage() {
  await requireAdminRole();
  const [open, recent, profiles] = await Promise.all([
    prisma.payout.findMany({where:{status:{in:["PENDING","APPROVED"]}},orderBy:{createdAt:"asc"},select:{id:true,amount:true,status:true,provider:true,reference:true,metadata:true,createdAt:true,updatedAt:true,astrologerProfile:{select:{displayName:true}}},take:100}),
    prisma.payout.findMany({orderBy:{createdAt:"desc"},select:{id:true,amount:true,status:true,provider:true,reference:true,metadata:true,createdAt:true,updatedAt:true,astrologerProfile:{select:{displayName:true}}},take:50}),
    prisma.astrologerProfile.findMany({select:{id:true,userId:true,displayName:true}})
  ]);
  const payouts=[...new Map([...open,...recent].map(row=>[row.id,row])).values()];
  // All balances use the same stored capture/refund and reservation checks
  // as the request endpoint, not merely the editable consultation status.
  const pendingRows=[];
  for(const profile of profiles){
    const balance=await consultationPayoutSnapshot(prisma,profile.id,profile.userId);
    if(balance.eligibleGrossPaise||balance.paidPaise||balance.reservedPaise||balance.needsReview)
      pendingRows.push({id:profile.id,displayName:profile.displayName,pending:balance.availableCeilingPaise/100,gross:balance.eligibleGrossPaise/100,paid:balance.paidPaise/100});
  }

  return <PayoutOverview balances={pendingRows} payouts={payouts.map(row => ({
    id: row.id, name: row.astrologerProfile.displayName, amount: String(row.amount), status: row.status,
    createdAt: row.createdAt.toISOString(), updatedAt:row.updatedAt.toISOString(), reference:row.reference,
    manualReview:row.provider==="MANUAL"&&Boolean(row.metadata&&typeof row.metadata==="object"&&!Array.isArray(row.metadata)&&row.metadata.scope==="consultation-manual-review-v1"),
  }))} />;
}
