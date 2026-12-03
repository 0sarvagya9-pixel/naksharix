import { onboardingCohortSummary } from "@/lib/analytics/onboarding";
import { fail, handleApiError, ok } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/jwt";
import { prisma } from "@/lib/db";
import { aggregateAnalytics } from "@/lib/analytics/aggregate";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || !["ADMIN", "SUPER_ADMIN", "MODERATOR"].includes(user.role)) return fail("Forbidden", 403);
    const [users, paymentCount, recordedAmounts, appointments, posts, shopOrders, shopDelivered, pujaRequests, pujasCompleted, reportsGenerated, reportsDelivered, supportOpen, verifiedPujaPartners] = await Promise.all([
      prisma.user.count(),
      prisma.payment.count(),
      prisma.payment.groupBy({ by: ["currency"], where: { status: "PAID" }, _sum: { amount: true }, orderBy: { currency: "asc" } }),
      prisma.appointment.count(),
      prisma.blogPost.count(),
      prisma.shopOrder.count(),
      prisma.shopOrder.count({ where: { status: "DELIVERED" } }),
      prisma.pujaBookingRequest.count(),
      prisma.pujaBookingRequest.count({ where: { status: "COMPLETED" } }),
      prisma.reportRequest.count({ where: { generatedPdfSize: { gt: 0 } } }),
      prisma.reportRequest.count({ where: { status: "DELIVERED" } }),
      prisma.supportTicket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
      prisma.pujaPartner.count({ where: { reviewStatus: "VERIFIED" } })
    ]);
    const traffic = await aggregateAnalytics();
    return ok({
      traffic,
      onboarding: await onboardingCohortSummary().catch(() => null),
      users,
      revenue: Number(recordedAmounts.find(row => row.currency === "INR")?._sum.amount ?? 0),
      paidByCurrency: recordedAmounts.map(row => ({ currency: row.currency, amount: Number(row._sum.amount ?? 0) })),
      paymentCount,
      appointments,
      posts,
      operational: {
        shopOrders, shopDelivered, pujaRequests, pujasCompleted,
        reportsGenerated, reportsDelivered, supportOpen, verifiedPujaPartners,
        source: "production_database_statuses",
        externallyVerifiedFulfilment: false,
        visitorAnalytics: "consented_first_party_aggregate"
      }
    });
  } catch (error) {
    return handleApiError(error);
  }
}
