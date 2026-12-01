import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/jwt";
import { prisma } from "@/lib/db";
import { fail, handleApiError, ok, validateJson } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { existingLocale } from "@/lib/global-languages.mjs";

export const dynamic = "force-dynamic";
const schema = z.object({ locale: z.enum(["en","hi","hinglish"]).nullable() }).strict();

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return fail("Unauthenticated",401);
    const row=await prisma.user.findUnique({where:{id:user.id},select:{preferredUiLocale:true}});
    if(!row)return fail("Unauthenticated",401);
    return ok({locale:existingLocale(row.preferredUiLocale)??null});
  } catch(error) { return handleApiError(error); }
}

export async function PATCH(request:Request) {
  try {
    // Existing middleware enforces CSRF; account identity never comes from JSON.
    const user=await getCurrentUser();
    if(!user)return fail("Unauthenticated",401);
    const quota=await rateLimit("ui-language:"+user.id,30,60);
    if(!quota.allowed)return fail("Too many language changes",429);
    const body=await validateJson(request,schema);
    const updated=await prisma.user.update({where:{id:user.id},data:{preferredUiLocale:body.locale},select:{preferredUiLocale:true}});
    return ok({locale:existingLocale(updated.preferredUiLocale)??null});
  } catch(error) {return handleApiError(error);}
}
