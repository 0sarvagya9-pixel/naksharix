import "server-only";
import { prisma } from "@/lib/db";
import { r31BrandSelect, r31GrantSelect } from "@/lib/business-integrations/white-label/brands";
import { r31DomainSelect } from "@/lib/business-integrations/white-label/domains";
import { r31PreviewSelect } from "@/lib/business-integrations/white-label/previews";
import { r31Enabled } from "@/lib/business-integrations/white-label/guards";

export function privateBrandingResponse(response: Response) {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return response;
}

/** Dedicated authenticated workspace only; public/customer registries never call this. */
export async function brandingRegistry(ownerUserId?: string) {
  const rows = await prisma.businessTenant.findMany({
    where: ownerUserId ? { ownerUserId } : {},
    orderBy: { createdAt: "desc" }, take: ownerUserId ? 20 : 100,
    select: {
      id: true, displayName: true, status: true, contractExpiresAt: true,
      r31Brands: { select: r31BrandSelect, orderBy: { version: "desc" }, take: 50 },
      r31ReportGrants: { select: r31GrantSelect, orderBy: { createdAt: "desc" }, take: 50 },
      r31Domains: { select: r31DomainSelect, orderBy: { createdAt: "desc" }, take: 5 },
      r31Previews: { select: r31PreviewSelect, orderBy: { createdAt: "desc" }, take: 60 }
    }
  });
  return { enabled: r31Enabled(), tenants: rows.map(({ r31Brands, r31ReportGrants, r31Domains, r31Previews, ...tenant }) => ({ ...tenant, brands: r31Brands, grants: r31ReportGrants, domains: r31Domains, previews: r31Previews })) };
}
