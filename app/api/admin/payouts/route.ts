import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getAdminApiUser } from "@/lib/auth/roles";
import { fail, handleApiError, ok, validateJson } from "@/lib/api";
import { ConsultationPayoutError, reviewConsultationPayout } from "@/lib/consultations/payout-ledger";
export const dynamic="force-dynamic";
const schema=z.object({id:z.string().min(4).max(140),expectedUpdatedAt:z.string().datetime(),action:z.enum(["APPROVE","REJECT","RECORD_COMPLETED"]),note:z.string().trim().min(15).max(500),reference:z.string().trim().max(100).optional(),operatorConfirmed:z.boolean()}).strict();
export async function PATCH(request:Request){
 try{const admin=await getAdminApiUser();if(!admin)return fail("Forbidden",403);
 const input=await validateJson(request,schema);
 return ok(await reviewConsultationPayout(admin.id,input));
 }catch(error){
 if(error instanceof ConsultationPayoutError)return fail(error.message,error.status);
 if(error instanceof Prisma.PrismaClientKnownRequestError&&["P2034","P2002"].includes(error.code))return fail("Concurrent payout update. Reload verified records.",409);
 return handleApiError(error);
 }
}
