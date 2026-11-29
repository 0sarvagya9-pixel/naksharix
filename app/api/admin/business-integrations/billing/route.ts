import { fail, handleApiError, ok, validateJson } from "@/lib/api";
import { getBusinessOwnerAdmin } from "@/lib/business-integrations/owner";
import { businessBillingSchemaReady, linkBusinessBillingReference } from "@/lib/business-integrations/billing";
import { BusinessBillingError, linkBillingReferenceSchema } from "@/lib/business-integrations/billing-contract";
import { businessBillingCopy, businessBillingLocale } from "@/lib/business-integrations/billing-copy";

export const dynamic = "force-dynamic";
export async function PATCH(request: Request) {
  try {
    const admin = await getBusinessOwnerAdmin();
    if (!admin) return fail(businessBillingCopy[businessBillingLocale(request)].forbidden, 403);
    if (!await businessBillingSchemaReady()) throw new BusinessBillingError("UNAVAILABLE", 503);
    const input = await validateJson(request, linkBillingReferenceSchema);
    const response = ok({ draft: await linkBusinessBillingReference(admin.id, input) });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    if (error instanceof BusinessBillingError) return fail(businessBillingCopy[businessBillingLocale(request)][error.code], error.status, { billingCode: error.code });
    return handleApiError(error);
  }
}
