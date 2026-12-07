import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/jwt";
import { fail, handleApiError, ok, validateJson } from "@/lib/api";
import { ConsultationPayoutError, readConsultationPayouts, createConsultationPayout } from "@/lib/consultations/payout-ledger";
export const dynamic="force-dynamic";
const schema=z.object({amountPaise:z.number().int().min(1).max(999999999999),requestId:z.string().uuid()}).strict();
async function professional(){
 const user=await getCurrentUser();
 return user&&!user.isAdminLogin&&["ASTROLOGER","CONSULTANT"].includes(user.role)?user:null;
}
function errorResponse(error:unknown){
 if(error instanceof ConsultationPayoutError)return fail(error.message,error.status);
 if(error instanceof Prisma.PrismaClientKnownRequestError&&["P2034","P2002"].includes(error.code))return fail("Concurrent payout update. Reload verified records before retrying.",409);
 return handleApiError(error);
}
export async function GET(){
 try{const user=await professional();if(!user)return fail("Forbidden",403);return ok(await readConsultationPayouts(user.id));}catch(error){return errorResponse(error);}
}
export async function POST(request:Request){
 try{const user=await professional();if(!user)return fail("Forbidden",403);
 const input=await validateJson(request,schema);
 const result=await createConsultationPayout(user.id,input);
 return ok(result,{status:result.duplicate?200:201});
 }catch(error){return errorResponse(error);}
}
