import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email/email-service";
import { logger } from "@/lib/monitoring/logger";
import { env } from "@/lib/env";
import { normalizeLocale, type Locale } from "@/lib/i18n";
import { fulfilmentStatusEmail, isNotifiableFulfilmentStatus as canNotify, type FulfilmentKind } from "@/lib/notifications/fulfilment-email-copy";
import {notifyAccountUpdate} from "@/lib/notifications/web-push";
import {missingPujaCoordinationEvidence} from "@/lib/puja/customer-notices";

export type FulfilmentNotice = {
  outcome: "provider_accepted" | "unavailable" | "recipient_missing" | "failed" | "not_needed";
};

// These are status notifications, not payment receipts or claims that a
// supplier, Pandit, courier, or mailbox delivery has been independently verified.
export function isNotifiableFulfilmentStatus(kind: FulfilmentKind, status: string): boolean {
  return canNotify(kind,status);
}

export async function notifyCustomerOfFulfilmentChange(input: {
  kind: FulfilmentKind;
  userId: string;
  reference: string;
  oldStatus: string;
  status: string;
  expectedVersion: number;
}): Promise<FulfilmentNotice> {
  if (input.status === input.oldStatus) return { outcome: "not_needed" };
  if (!isNotifiableFulfilmentStatus(input.kind,input.status)) return { outcome: "not_needed" };
  // A stored status is the authority for BOTH email and push, even when
  // push is disabled. Bind each attempt to the persisted revision, not just
  // the status (a Puja can change its schedule without changing status).
  if(!Number.isSafeInteger(input.expectedVersion)||input.expectedVersion<1)return {outcome:"unavailable"};
  const currentRecord=async():Promise<{scheduledAt:Date|null}|null>=>{
    const where={id:input.reference,userId:input.userId,status:input.status,version:input.expectedVersion};
    if(input.kind==="shop"){
      const order=await prisma.shopOrder.findFirst({where,select:{id:true}}).catch(()=>null);
      return order?{scheduledAt:null}:null;
    }
    const booking=await prisma.pujaBookingRequest.findFirst({where,select:{id:true,partnerId:true,scheduledAt:true}}).catch(()=>null);
    if(!booking||missingPujaCoordinationEvidence({status:input.status,partnerId:booking.partnerId,scheduledAt:booking.scheduledAt}))return null;
    return {scheduledAt:booking.scheduledAt};
  };
  if(!await currentRecord())return {outcome:"unavailable"};
  if(env.WEB_PUSH_ENABLED==="true")await notifyAccountUpdate({userId:input.userId,kind:input.kind,reference:input.reference,status:input.status});
  let email: string | undefined;
  let locale: Locale = "en";
  try {
    const user = await prisma.user.findUnique({ where: { id: input.userId }, select: { email: true, locale: true } });
    email = user?.email || undefined;
    locale = normalizeLocale(user?.locale);
  } catch {
    logger.warn("fulfilment_notification_recipient_lookup_failed", { kind: input.kind });
    return { outcome: "failed" };
  }
  if (!email) return { outcome: "recipient_missing" };
  const trackingPath = input.kind === "shop" ? "/orders" : "/puja-bookings";
  try {
    // Reject revisions changed while the recipient was being resolved.
    const latest=await currentRecord();
    if(!latest)return {outcome:"unavailable"};
    const message = fulfilmentStatusEmail({locale,kind:input.kind,reference:input.reference,status:input.status,
      trackingUrl:env.NEXT_PUBLIC_APP_URL+trackingPath,scheduledAt:latest.scheduledAt});
    if (!message) return { outcome: "not_needed" };
    // Automatic duplicates share an idempotency key; the explicitly audited
    // admin resend retains its separate, bounded retry semantics.
    const autoKey="naksharix/fulfilment/"+createHash("sha256").update(JSON.stringify([input.kind,input.reference,input.userId,input.status,input.expectedVersion])).digest("hex");
    const result = await sendEmail({to:email,...message,requireProviderReceipt:true,...(input.oldStatus==="__AUTHORIZED_ADMIN_RETRY__"?{}:{idempotencyKey:autoKey})});
    if (!result.sent) {
      logger.warn("fulfilment_notification_unavailable", { kind: input.kind });
      return { outcome: result.missing.length ? "unavailable" : "failed" };
    }
    // Provider API acceptance does not guarantee actual inbox placement.
    logger.info("fulfilment_notification_provider_accepted", { kind: input.kind });
    return { outcome: "provider_accepted" };
  } catch {
    logger.warn("fulfilment_notification_send_failed", { kind: input.kind });
    return { outcome: "failed" };
  }
}
