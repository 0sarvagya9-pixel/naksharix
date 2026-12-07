import "server-only";
import { Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";

export class ConsultationPayoutError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}
function invalid(message: string, status = 409): never {
  throw new ConsultationPayoutError(message, status);
}
export function payoutPaise(value: unknown): number {
  const text=String(value);
  if(!/^\d{1,10}(?:\.\d{1,2})?$/.test(text))throw Error("INVALID_PAYOUT_AMOUNT");
  const [whole,fraction=""]=text.split(".");
  const paise=Number(whole)*100+Number(fraction.padEnd(2,"0"));
  if(!Number.isSafeInteger(paise)||paise<0||paise>999999999999)throw Error("INVALID_PAYOUT_AMOUNT");
  return paise;
}
function plus(a:number,b:number){
  if(!Number.isSafeInteger(a+b)||a<0||b<0)throw Error("INVALID_PAYOUT_TOTAL");
  return a+b;
}
const meta=(value:unknown)=>value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
const pendingStates=new Set(["PENDING","APPROVED","PROCESSING"]);
const paidStates=new Set(["PAID","COMPLETED"]);
const inactiveStates=new Set(["REJECTED","CANCELED","CANCELLED","FAILED"]);
const captureRef=(value:unknown,prefix:string)=>typeof value==="string"&&new RegExp("^"+prefix+"_[A-Za-z0-9]{5,80}$").test(value);

async function lockPayoutAccount(tx:Prisma.TransactionClient,profileId:string){
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${profileId}),hashtext('consultation-payout-v1'))::text`;
}
async function profileFor(db:Prisma.TransactionClient,userId:string){
  const profile=await db.astrologerProfile.findUnique({where:{userId},select:{id:true,userId:true,status:true,approvedAt:true,user:{select:{role:true,emailVerified:true,emailVerifiedAt:true}}}});
  if(!profile)return invalid("Professional profile not found.",404);
  return profile;
}
function approved(profile:Awaited<ReturnType<typeof profileFor>>){
  return profile.status==="APPROVED"&&Boolean(profile.approvedAt)&&["ASTROLOGER","CONSULTANT"].includes(profile.user.role)&&Boolean(profile.user.emailVerified||profile.user.emailVerifiedAt);
}
const payoutFields={id:true,userId:true,astrologerProfileId:true,amount:true,status:true,provider:true,reference:true,metadata:true,createdAt:true,updatedAt:true} satisfies Prisma.PayoutSelect;
type PayoutRow=Prisma.PayoutGetPayload<{select:typeof payoutFields}>;
function publicRow(row:PayoutRow){
  return {id:row.id,amountPaise:payoutPaise(row.amount),status:row.status,createdAt:row.createdAt.toISOString(),updatedAt:row.updatedAt.toISOString(),reference:row.reference,reviewNote:typeof meta(row.metadata).reviewNote==="string"?String(meta(row.metadata).reviewNote):null};
}

// This is a conservative GROSS ceiling, not a new commission or entitlement
// policy. The administrator reviews the agreed fee before any manual transfer.
// Never derive payable money solely from an editable booking payment status.
export async function consultationPayoutSnapshot(db:Prisma.TransactionClient,profileId:string,userId:string){
  const bookings=await db.consultationBooking.findMany({where:{astrologerProfileId:profileId,status:"COMPLETED",paymentStatus:"PAID"},select:{id:true,userId:true,amount:true,scheduledAt:true,durationMins:true}});
  const byId=new Map(bookings.map(b=>[b.id,b]));
  const userIds=[...new Set(bookings.map(b=>b.userId))];
  const captures=userIds.length?await db.payment.findMany({where:{userId:{in:userIds},purpose:"CONSULTATION",status:"PAID",provider:"RAZORPAY",currency:"INR"},select:{userId:true,amount:true,metadata:true,providerPaymentId:true,providerOrderId:true}}):[];
  const ids=captures.map(p=>p.providerPaymentId).filter((id):id is string=>typeof id==="string");
  const receipts=ids.length?await db.auditLog.findMany({where:{action:"payment.razorpay_refund_processed_receipt",targetType:"RazorpayPayment",targetId:{in:ids}},select:{targetId:true}}):[];
  const heldRefunds=new Set(receipts.map(r=>r.targetId));
  const grouped=new Map<string,typeof captures>();
  for(const capture of captures){
    const id=meta(capture.metadata).bookingId;
    if(typeof id==="string"&&byId.has(id))grouped.set(id,[...(grouped.get(id)??[]),capture]);
  }
  let gross=0,eligibleBookings=0;
  for(const b of bookings){
    const candidates=grouped.get(b.id)??[];
    if(candidates.length!==1)continue; // ambiguous or absent capture: review
    const p=candidates[0],amount=payoutPaise(b.amount);
    if(!amount||p.userId!==b.userId||payoutPaise(p.amount)!==amount||
       meta(p.metadata).gatewayStatus!=="captured"||!captureRef(p.providerOrderId,"order")||
       !captureRef(p.providerPaymentId,"pay")||heldRefunds.has(p.providerPaymentId!)||
       !Number.isInteger(b.durationMins)||b.durationMins<=0||
       b.scheduledAt.getTime()+b.durationMins*60000>Date.now())continue;
    gross=plus(gross,amount);eligibleBookings++;
  }
  const rows=await db.payout.findMany({where:{astrologerProfileId:profileId},select:payoutFields,orderBy:[{createdAt:"desc"},{id:"desc"}]});
  let paid=0,reserved=0,needsReview=false;
  for(const row of rows){
    if(row.userId!==userId){needsReview=true;continue;}
    const amount=payoutPaise(row.amount);
    if(paidStates.has(row.status))paid=plus(paid,amount);
    else if(pendingStates.has(row.status))reserved=plus(reserved,amount);
    else if(!inactiveStates.has(row.status))needsReview=true;
  }
  if(plus(paid,reserved)>gross)needsReview=true;
  return {eligibleGrossPaise:gross,paidPaise:paid,reservedPaise:reserved,availableCeilingPaise:needsReview?0:gross-paid-reserved,needsReview,eligibleBookings,
    payouts:rows.filter(row=>row.userId===userId).slice(0,100).map(publicRow)};
}
export async function readConsultationPayouts(userId:string){
  return prisma.$transaction(async tx=>{
    const p=await profileFor(tx,userId);
    return {...await consultationPayoutSnapshot(tx,p.id,userId),canRequest:approved(p)};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
}
export async function createConsultationPayout(userId:string,input:{amountPaise:number;requestId:string}){
  return prisma.$transaction(async tx=>{
    const p=await profileFor(tx,userId);
    await lockPayoutAccount(tx,p.id);
    const current=await profileFor(tx,userId);
    if(current.id!==p.id||!approved(current))return invalid("Approved professional account required.",403);
    const id="consultation-payout-"+createHash("sha256").update(userId+":"+input.requestId.toLowerCase()).digest("hex");
    const existing=await tx.payout.findUnique({where:{id},select:payoutFields});
    if(existing){
      if(existing.userId!==userId||existing.astrologerProfileId!==p.id||payoutPaise(existing.amount)!==input.amountPaise||meta(existing.metadata).scope!=="consultation-manual-review-v1")return invalid("Request reference was used with different details.");
      return {payout:publicRow(existing),duplicate:true,transferInitiated:false};
    }
    if(!Number.isSafeInteger(input.amountPaise)||input.amountPaise<1||input.amountPaise>999999999999)return invalid("Invalid amount.",422);
    const balance=await consultationPayoutSnapshot(tx,p.id,userId);
    if(balance.needsReview||input.amountPaise>balance.availableCeilingPaise)return invalid("Amount exceeds the verified unreserved gross balance or requires review.");
    const row=await tx.payout.create({data:{id,userId,astrologerProfileId:p.id,amount:new Prisma.Decimal(input.amountPaise).div(100),provider:"MANUAL",status:"PENDING",metadata:{scope:"consultation-manual-review-v1",eligibleGrossPaise:balance.eligibleGrossPaise,manualReviewRequired:true}},select:payoutFields});
    return {payout:publicRow(row),duplicate:false,transferInitiated:false};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
}
export async function reviewConsultationPayout(adminId:string,input:{id:string;expectedUpdatedAt:string;action:"APPROVE"|"REJECT"|"RECORD_COMPLETED";note:string;reference?:string;operatorConfirmed:boolean}){
  return prisma.$transaction(async tx=>{
    const first=await tx.payout.findUnique({where:{id:input.id},select:payoutFields});
    if(!first)return invalid("Payout not found.",404);
    await lockPayoutAccount(tx,first.astrologerProfileId);
    const row=await tx.payout.findUnique({where:{id:input.id},select:payoutFields});
    if(!row||row.updatedAt.getTime()!==Date.parse(input.expectedUpdatedAt)||row.userId!==first.userId||row.astrologerProfileId!==first.astrologerProfileId)return invalid("Request changed. Reload verified records.");
    if(row.provider!=="MANUAL"||meta(row.metadata).scope!=="consultation-manual-review-v1")return invalid("Historical payout needs separate review.");
    const moves:Record<typeof input.action,string>={APPROVE:"APPROVED",REJECT:"REJECTED",RECORD_COMPLETED:"COMPLETED"};
    if(input.action==="APPROVE"&&row.status!=="PENDING"||
       input.action==="REJECT"&&!["PENDING","APPROVED"].includes(row.status)||
       input.action==="RECORD_COMPLETED"&&row.status!=="APPROVED")return invalid("Invalid payout transition.",422);
    if(input.note.trim().length<15||input.note.length>500)return invalid("Record a factual review note.",422);
    if(input.action!=="REJECT"){
      const p=await profileFor(tx,row.userId);
      if(p.id!==row.astrologerProfileId||!approved(p))return invalid("Professional approval requires review.");
      const balance=await consultationPayoutSnapshot(tx,p.id,row.userId);
      if(balance.needsReview)return invalid("Captured balance or existing payout requires review.");
    }
    if(input.action!=="APPROVE"&&input.operatorConfirmed!==true)return invalid("Explicit operator confirmation required.",422);
    if(input.action==="RECORD_COMPLETED"){
      const ref=input.reference?.trim()??"";
      if(!/^[A-Za-z0-9][A-Za-z0-9._/-]{7,99}$/.test(ref))return invalid("Enter the independently executed manual transfer reference.",422);
      // Serialize reference recording across all profiles. No transfer call.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${ref}),hashtext('consultation-payout-reference-v1'))::text`;
      if(await tx.payout.findFirst({where:{reference:ref,id:{not:row.id}},select:{id:true}}))return invalid("Transfer reference already recorded.");
    }else if(input.reference)return invalid("Transfer reference is only for completed manual transfers.",422);
    const changed=await tx.payout.updateMany({where:{id:row.id,updatedAt:row.updatedAt,status:row.status},
      data:{status:moves[input.action],reference:input.action==="RECORD_COMPLETED"?input.reference!.trim():row.reference,updatedAt:new Date(Math.max(Date.now(),row.updatedAt.getTime()+1)),metadata:{...meta(row.metadata),reviewNote:input.note.trim(),reviewedBy:adminId,reviewedAt:new Date().toISOString()} as Prisma.InputJsonValue}});
    if(changed.count!==1)return invalid("Payout changed. Reload.");
    await tx.adminActionLog.create({data:{adminId,action:"consultation.payout."+input.action.toLowerCase(),targetType:"Payout",targetId:row.id,metadata:{from:row.status,to:moves[input.action],manualOnly:true,referenceRecorded:input.action==="RECORD_COMPLETED"}}});
    const saved=await tx.payout.findUniqueOrThrow({where:{id:row.id},select:payoutFields});
    return {payout:publicRow(saved),transferInitiated:false};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
}
