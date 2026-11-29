import { getCurrentUser } from "@/lib/auth/jwt";
import { fail, handleApiError, ok, validateJson } from "@/lib/api";
import { sharedRateLimitResponse } from "@/lib/security/rate-limit";
import { businessBillingDraftsEnabled, businessBillingSchemaReady, ownedBillingDrafts, prepareBusinessBillingDraft } from "@/lib/business-integrations/billing";
import { BusinessBillingError, createBillingDraftSchema } from "@/lib/business-integrations/billing-contract";
import { businessBillingCopy, businessBillingLocale } from "@/lib/business-integrations/billing-copy";

export const dynamic = "force-dynamic";
function failure(request: Request, error: unknown) {
  if (error instanceof BusinessBillingError) return fail(businessBillingCopy[businessBillingLocale(request)][error.code], error.status, { billingCode: error.code });
  return handleApiError(error);
}
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return fail(businessBillingCopy[businessBillingLocale(request)].unauthenticated, 401);
    const tenantId = new URL(request.url).searchParams.get("tenantId");
    if (!tenantId || tenantId.length > 100) throw new BusinessBillingError("NOT_FOUND", 404);
    if (!await businessBillingSchemaReady()) throw new BusinessBillingError("UNAVAILABLE", 503);
    const response = ok({ enabled: businessBillingDraftsEnabled(), drafts: await ownedBillingDrafts(user.id, tenantId) });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) { return failure(request, error); }
}
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return fail(businessBillingCopy[businessBillingLocale(request)].unauthenticated, 401);
    if (!businessBillingDraftsEnabled() || !await businessBillingSchemaReady()) throw new BusinessBillingError("UNAVAILABLE", 503);
    const limited = await sharedRateLimitResponse("business-billing-draft", user.id, 10, 60_000);
    if (limited) return limited;
    const input = await validateJson(request, createBillingDraftSchema);
    const result = await prepareBusinessBillingDraft(user.id, input);
    const response = ok(result, { status: result.created ? 201 : 200 });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) { return failure(request, error); }
}
