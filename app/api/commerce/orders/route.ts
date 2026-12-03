import { Prisma } from "@prisma/client";
import { z } from "zod";
import { fail,handleApiError,ok,validateJson } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/jwt";
import { prisma } from "@/lib/db";
import { getShopCatalogue } from "@/lib/shop/catalogue-store";
import { env } from "@/lib/env";
import { getRazorpayReadiness } from "@/lib/payments/readiness";
import { isShippingCountry,validPostal,normalizePostal,SHIPPING_TERMS_VERSION } from "@/lib/shop/shipping-rules";
import { checkoutPhone } from "@/lib/regional/contact";
import { resolveShipping,quoteKey } from "@/lib/shop/shipping-server";
import {validCheckoutIntent} from "@/lib/shop/checkout-contract";
import {shopOrderIntentId} from "@/lib/shop/order-intent";


export const dynamic="force-dynamic";
const schema=z.object({
 items:z.array(z.object({productId:z.string().regex(/^[a-zA-Z0-9-]{1,128}$/),quantity:z.number().int().min(1).max(10)}).strict()).min(1).max(20),
 expectedSubtotalPaise:z.number().int().min(0).max(1000000000).optional(),
 checkoutIntent:z.string().refine(validCheckoutIntent).optional(),
 customerName:z.string().trim().min(2).max(120),
 customerPhone:z.string().trim().max(31),
 deliveryAddress:z.string().trim().min(12).max(350),
 deliveryCity:z.string().trim().min(2).max(90),
 deliveryState:z.string().trim().max(90),
 deliveryCountry:z.string().length(2).refine(isShippingCountry).default("IN"),
 postalCode:z.string().trim().max(16),
 expectedShippingQuoteKey:z.string().regex(/^[a-f0-9]{64}$/).optional(),
 shippingTermsVersion:z.literal(SHIPPING_TERMS_VERSION).optional(),
 customerNote:z.string().trim().max(1000),
}).strict();

export async function GET(){
 try{
  const user=await getCurrentUser();if(!user)return fail("Sign in to view orders.",401);
  const orders=await prisma.shopOrder.findMany({where:{userId:user.id},orderBy:{createdAt:"desc"},take:50,
   select:{id:true,items:true,status:true,paymentStatus:true,deliveryCountry:true,shippingQuote:true,subtotalPaise:true,shippingPaise:true,taxPaise:true,
     totalPaise:true,trackingReference:true,createdAt:true,updatedAt:true}});
  return ok({orders});
 }catch(error){
  if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2021")return fail("Order storage not yet provisioned.",503);
  return handleApiError(error);
 }
}
class OrderIntentConflict extends Error{readonly orderId:string;constructor(id:string){super("ORDER_INTENT_ALREADY_USED");this.orderId=id;}}
function intentAlreadyUsed(id:string){return fail("This checkout attempt already has an order. Check My Orders before submitting another request.",409,{code:"ORDER_INTENT_ALREADY_USED",orderId:id});}
export async function POST(request:Request){
 try{
  const user=await getCurrentUser();if(!user)return fail("Sign in to checkout. Your cart will stay saved in this browser.",401);
  const input=await validateJson(request,schema);
  // Optional for existing mobile clients; the updated web checkout always sends a persisted intent.
  const intentId=input.checkoutIntent?shopOrderIntentId(user.id,input.checkoutIntent):null;
  if(intentId){const existing=await prisma.shopOrder.findFirst({where:{id:intentId,userId:user.id},select:{id:true}});if(existing)return intentAlreadyUsed(existing.id);}
  const phone=checkoutPhone(input.customerPhone,input.deliveryCountry);
  if(!phone)return fail("Enter a valid contact number with country calling code.",422,{code:"INVALID_CONTACT_PHONE"});
  if(!validPostal(input.deliveryCountry,input.postalCode)||(input.deliveryCountry==="IN"&&input.deliveryState.length<2))return fail("Enter a valid postal code and state for the delivery country.",422);
  if(input.deliveryCountry!=="IN"&&input.shippingTermsVersion!==SHIPPING_TERMS_VERSION)return fail("Accept the international shipping and customs disclosure before submitting.",422);
  const postal=normalizePostal(input.deliveryCountry,input.postalCode);
  const productIds=input.items.map(i=>i.productId);
  if(new Set(productIds).size!==productIds.length)return fail("Duplicate cart item.",422);
  const products=await getShopCatalogue();
  if(!products.storageReady)return fail("Product catalogue is not ready.",503);
  const active=new Map(products.products.filter(p=>p.status==="active").map(p=>[p.id,p]));
  const canonical=input.items.map(item=>{
   const product=active.get(item.productId);
   if(!product||!Number.isSafeInteger(product.unitPricePaise)||!product.unitPricePaise||product.unitPricePaise<100)
     return null;
   return {productId:product.id,name:product.name.en,quantity:item.quantity,unitPricePaise:product.unitPricePaise,
     lineTotalPaise:product.unitPricePaise*item.quantity};
  });
  if(canonical.some(i=>!i))return fail("One or more products are not priced or active. Request a quote instead.",422);
  const lines=canonical.filter((item):item is NonNullable<typeof item>=>item!==null);
  const subtotal=lines.reduce((amount,item)=>amount+item.lineTotalPaise,0);
  if(!Number.isSafeInteger(subtotal)||subtotal>1000000000)return fail("Order value exceeds limit.",422);
  // A user must not submit an order after an administrator changes the price.
  // The canonical server-owned subtotal remains the only persisted amount.
  if(input.expectedSubtotalPaise!==undefined&&input.expectedSubtotalPaise!==subtotal)
    return fail("Cart prices changed. Refresh the cart and review the current prices before ordering.",409);
  const shipping=await resolveShipping(input.deliveryCountry,postal,lines);
  if(input.deliveryCountry!=="IN"&&input.expectedShippingQuoteKey!==quoteKey(input.deliveryCountry,postal,lines,shipping))return fail("Shipping quote changed. Recalculate and review the current total before ordering.",409);
  // Cross-instance abuse protection with no new table or Redis provisioning:
  // a transaction-scoped advisory lock serializes count + persist per user.
  // Failure to acquire/query the DB fails closed before an order is created.
  const order=await prisma.$transaction(async tx=>{
    await tx.$queryRaw<Array<{locked:string}>>`
      SELECT pg_advisory_xact_lock(
        hashtext(${user.id}),hashtext('naksharix-shop-request-v1')
      )::text AS locked
    `;
    // Repeat the ownership-scoped check under the database lock before create.
    if(intentId){const existing=await tx.shopOrder.findFirst({where:{id:intentId,userId:user.id},select:{id:true}});if(existing)throw new OrderIntentConflict(existing.id);}
    const recent=await tx.shopOrder.count({where:{
      userId:user.id,createdAt:{gte:new Date(Date.now()-86400_000)}
    }});
    if(recent>=5)return null;
    const checkoutReady=shipping.totalPaise!==null&&env.SHOP_PAYMENTS_ENABLED==="true" && getRazorpayReadiness().enabled;
    return tx.shopOrder.create({
      data:{...(intentId?{id:intentId}:{}),userId:user.id,items:lines,customerName:input.customerName,customerPhone:phone,
        deliveryAddress:input.deliveryAddress,deliveryCity:input.deliveryCity,deliveryState:input.deliveryState,
        deliveryCountry:input.deliveryCountry,postalCode:postal,customerNote:input.customerNote,subtotalPaise:subtotal,
        shippingQuote:shipping.snapshot?shipping.snapshot as unknown as Prisma.InputJsonValue:Prisma.JsonNull,
        shippingPaise:shipping.shippingPaise,taxPaise:shipping.taxPaise,totalPaise:shipping.totalPaise,
        status:checkoutReady?"CONFIRMED":"REQUESTED",
        paymentStatus:"UNPAID",fulfillmentMode:"SELLER_FULFILLED"},
      select:{id:true,status:true,paymentStatus:true,subtotalPaise:true,shippingPaise:true,taxPaise:true,totalPaise:true,deliveryCountry:true,shippingQuote:true,version:true,createdAt:true}
    });
  });
  if(!order)return fail("Daily order request limit reached.",429);
  return ok({order,charged:false,
    onlineCheckoutAvailable:order.status==="CONFIRMED"&&env.SHOP_PAYMENTS_ENABLED==="true"&&getRazorpayReadiness().enabled,
    nextStep:order.totalPaise===null?"International delivery quote requested. No payment collected.":order.status==="CONFIRMED"?"Pay the displayed total securely with Razorpay.":"Order saved. Payment will be available after confirmation."},
    {status:201});
 }catch(error){
  if(error instanceof OrderIntentConflict)return intentAlreadyUsed(error.orderId);
  if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2021")return fail("Order storage not yet provisioned.",503);
  return handleApiError(error);
 }
}
