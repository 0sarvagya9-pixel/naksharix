import { fail, handleApiError, ok } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/jwt";
import { prisma } from "@/lib/db";

import { countLiveReportOrders, summarizeReportSalesGoal } from "@/lib/analytics/report-sales";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || !["ADMIN", "SUPER_ADMIN"].includes(user.role)) return fail("Forbidden", 403);
    const [invoices, subscriptions, reports, reportSales, amountsByCurrency] = await Promise.all([
      prisma.invoice.count(),
      prisma.subscription.count({ where: { status: "ACTIVE" } }),
      prisma.purchasedReport.count(),
      countLiveReportOrders(prisma),
      prisma.payment.groupBy({ by: ["status", "currency"], where: { status: { in: ["PAID", "PENDING"] } }, _sum: { amount: true }, _count: true, orderBy: { currency: "asc" } })
    ]);
    // Preserve the legacy scalar summary in its declared currency. Other currencies
    // are available individually and payment counts continue to cover every currency.
    const summary = (status: "PAID" | "PENDING") => {
      const groups = amountsByCurrency.filter(row => row.status === status);
      return {
        _sum: { amount: groups.find(row => row.currency === "INR")?._sum.amount ?? null },
        _count: groups.reduce((total, row) => total + row._count, 0),
      };
    };
    const recent = await prisma.payment.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true, amount: true, currency: true, status: true, purpose: true,
        user: { select: { email: true, name: true } },
        invoice: { select: { number: true } },
      },
    });
    const reportSalesGoal = summarizeReportSalesGoal(reportSales);
    return ok({ paid: summary("PAID"), pending: summary("PENDING"), summaryCurrency: "INR", invoices, subscriptions, reports, reportSales, reportSalesGoal, amountsByCurrency, recent });
  } catch (error) {
    return handleApiError(error);
  }
}
