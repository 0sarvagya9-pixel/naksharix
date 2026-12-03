import { CustomerProfile } from "@/components/customer-profile";
import { requireRole } from "@/lib/auth/roles";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { needsOriginalGuardianConfirmation } from "@/lib/reports/automatic-report-input";

export default async function ProfilePage() {
  const user = await requireRole(["USER", "ASTROLOGER", "CONSULTANT", "ADMIN", "SUPER_ADMIN"]);
  const [requests, charts] = await Promise.all([
    prisma.reportRequest.findMany({
      where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 10,
      select: { id: true, createdAt: true, planType: true, status: true, paymentStatus: true,
        deliveryStatus: true, deliveryEmail: true, generatedPdfSize: true, reportSlug: true, concern: true },
    }),
    prisma.kundliReport.findMany({
      where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 6,
      select: { id: true, name: true, birthPlace: true, dateOfBirth: true, timeOfBirth: true },
    }),
  ]);
  return <CustomerProfile
    user={{ name: user.name, email: user.email, role: user.role }}
    reportRequests={requests.map(row => ({
      id: row.id, createdAt: row.createdAt.toISOString(), planType: row.planType, status: row.status,
      paymentStatus: row.paymentStatus, deliveryStatus: row.deliveryStatus, deliveryEmail: row.deliveryEmail,
      canDownload: Boolean(row.generatedPdfSize) && !needsOriginalGuardianConfirmation(row) && row.paymentStatus !== "REFUNDED",
    }))}
    kundliReports={charts.map(({ id, name, birthPlace, dateOfBirth, timeOfBirth }) =>
      ({ id, name, birthPlace, birthDate: dateOfBirth.toISOString().slice(0, 10), timeOfBirth }))}
    features={{
      membership: env.AI_MEMBERSHIP_SALES_ENABLED === "true" || env.AI_CREDIT_USAGE_ENABLED === "true",
      expert: env.EXPERT_SERVICE_INTAKE_ENABLED === "true",
      business: env.B2B_INTEGRATION_ENABLED === "true",
      packages: env.DIGITAL_PACKAGE_SALES_ENABLED === "true" || env.DIGITAL_PACKAGE_GENERATION_ENABLED === "true",
    }}
  />;
}
