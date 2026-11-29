import { getCurrentUser } from "@/lib/auth/jwt";
import { fail, ok } from "@/lib/api";
import { sharedRateLimitResponse } from "@/lib/security/rate-limit";
import { r31OwnerActionSchema } from "@/lib/business-integrations/white-label/contract";
import { r31ApiError, r31SchemaReady, readR31Json, requireR31Enabled } from "@/lib/business-integrations/white-label/guards";
import { createR31Brand, revokeR31Brand } from "@/lib/business-integrations/white-label/brands";
import { claimR31Domain, rotateR31DomainChallenge, verifyR31Domain, revokeR31Domain } from "@/lib/business-integrations/white-label/domains";
import { brandingRegistry, privateBrandingResponse as privateResponse } from "./registry";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return privateResponse(fail("Unauthenticated", 401));
    if (!await r31SchemaReady()) return privateResponse(fail("Branding registry unavailable.", 503));
    return privateResponse(ok(await brandingRegistry(user.id)));
  } catch (error) { return privateResponse(r31ApiError(error)); }
}
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return privateResponse(fail("Unauthenticated", 401));
    if (!await r31SchemaReady()) return privateResponse(fail("Branding registry unavailable.", 503));
    const limited = await sharedRateLimitResponse("business-branding-owner", user.id, 20, 60_000);
    if (limited) return privateResponse(limited);
    const input = await readR31Json(request, r31OwnerActionSchema);
    if (input.action !== "brand-revoke" && input.action !== "domain-revoke") requireR31Enabled();
    let result: object;
    switch (input.action) {
      case "brand-draft": result = { brand: await createR31Brand(user.id, input) }; break;
      case "brand-revoke": result = await revokeR31Brand(user.id, input.tenantId, input.profileId); break;
      case "domain-claim": result = await claimR31Domain(user.id, input.tenantId, input.hostname); break;
      case "domain-challenge": result = await rotateR31DomainChallenge(user.id, input.tenantId, input.claimId); break;
      case "domain-verify": result = await verifyR31Domain(user.id, input.tenantId, input.claimId, input.challengeVersion); break;
      case "domain-revoke": result = await revokeR31Domain(user.id, input.tenantId, input.claimId); break;
    }
    return privateResponse(ok({ action: input.action, tenantId: input.tenantId, ...result }));
  } catch (error) { return privateResponse(r31ApiError(error)); }
}
