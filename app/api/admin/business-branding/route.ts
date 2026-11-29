import { fail, ok } from "@/lib/api";
import { sharedRateLimitResponse } from "@/lib/security/rate-limit";
import { r31AdminActionSchema } from "@/lib/business-integrations/white-label/contract";
import { r31ApiError, r31SchemaReady, readR31Json, r31ApprovalAdmin, requireR31Enabled } from "@/lib/business-integrations/white-label/guards";
import { grantR31Reports, approveR31Brand, revokeR31Grant, revokeR31Brand } from "@/lib/business-integrations/white-label/brands";
import { reviewR31Preview, revokeR31Preview } from "@/lib/business-integrations/white-label/previews";
import { brandingRegistry, privateBrandingResponse as privateResponse } from "@/app/api/business-branding/registry";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET() {
  try {
    if (!await r31ApprovalAdmin()) return privateResponse(fail("Forbidden", 403));
    if (!await r31SchemaReady()) return privateResponse(fail("Branding registry unavailable.", 503));
    return privateResponse(ok(await brandingRegistry()));
  } catch (error) { return privateResponse(r31ApiError(error)); }
}
export async function POST(request: Request) {
  try {
    const admin = await r31ApprovalAdmin();
    if (!admin) return privateResponse(fail("Forbidden", 403));
    if (!await r31SchemaReady()) return privateResponse(fail("Branding registry unavailable.", 503));
    const limited = await sharedRateLimitResponse("business-branding-admin", admin.id, 30, 60_000);
    if (limited) return privateResponse(limited);
    const input = await readR31Json(request, r31AdminActionSchema);
    if (!["grant-revoke", "brand-revoke", "preview-revoke"].includes(input.action)) requireR31Enabled();
    let result: object;
    switch (input.action) {
      case "grant": result = { grant: await grantR31Reports(admin.id, input) }; break;
      case "grant-revoke": result = await revokeR31Grant(admin.id, input.tenantId, input.grantId); break;
      case "brand-approve": result = { brand: await approveR31Brand(admin.id, input) }; break;
      case "brand-revoke": result = await revokeR31Brand(admin.id, input.tenantId, input.profileId, true); break;
      case "preview-review": result = { preview: await reviewR31Preview(admin.id, input.tenantId, input.previewId, input.checksum) }; break;
      case "preview-revoke": result = await revokeR31Preview(admin.id, input.tenantId, input.previewId); break;
    }
    return privateResponse(ok({ action: input.action, tenantId: input.tenantId, ...result }));
  } catch (error) { return privateResponse(r31ApiError(error)); }
}
