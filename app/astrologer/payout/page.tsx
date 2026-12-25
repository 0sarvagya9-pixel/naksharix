import { AstrologerPayoutRequest } from "@/components/astrologer-payout-request";
import { requireAstroRole } from "@/lib/auth/roles";
import { readConsultationPayouts } from "@/lib/consultations/payout-ledger";
export const dynamic="force-dynamic";
export const metadata={robots:{index:false,follow:false}};
export default async function Page(){
 const user=await requireAstroRole();
 const initial=await readConsultationPayouts(user.id).catch(()=>null);
 return <AstrologerPayoutRequest initial={initial}/>;
}
