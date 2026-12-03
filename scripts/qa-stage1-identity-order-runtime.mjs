import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";

const url = new URL(process.env.DATABASE_URL ?? "postgres://invalid/none");
assert.equal(process.env.CI, "true");
assert.equal(url.hostname, "localhost");
assert.equal(url.port, "5432");
assert.equal(url.pathname, "/naksharix");
assert.equal(url.username, "postgres");
assert.equal(process.env.EMAIL_PROVIDER, "disabled");
assert.notEqual(process.env.VERCEL_ENV, "production");

process.env.NODE_ENV = "test";
process.env.SUBSCRIPTIONS_ENABLED = "true";
process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID = "rzp_test_offlinefixture";
const webhookKey = randomUUID();
process.env.RAZORPAY_WEBHOOK_SECRET = webhookKey;
globalThis.fetch = async () => { throw Error("Offline fixture attempted an external request"); };
const require = createRequire(import.meta.url);
const ts = require("typescript");
const originalResolve = Module._resolveFilename;
const originalLoad = Module._load;
let user;
const orders = new Map();
const captured = new Map();
let pujaFixtureEnabled = false;
const gateway = { payments: {fetch: async id => captured.get(id)}, orders: {
  async create(input) {
    const order = {...input, id: "order_" + randomUUID(), status: "created",
      amount_paid: 0, amount_due: input.amount, attempts: 0};
    orders.set(order.id, order);
    return order;
  },
  async fetch(id) { return orders.get(id); },
  async fetchPayments() { return {count: 0, items: []}; }
} };
Module._resolveFilename = function (name, ...args) {
  return originalResolve.call(this, name.startsWith("@/") ? path.resolve(name.slice(2)) : name, ...args);
};
Module._load = function (name, ...args) {
  if (name === "server-only") return {};
  if (name === "@/lib/puja/launch-readiness") {
    const original = originalLoad.call(this, name, ...args);
    return {...original, getPujaLaunchState: async () => ({enabled: pujaFixtureEnabled})};
  }
  if (name === "@/lib/auth/jwt") return {getCurrentUser: async () => user};
  if (name === "@/lib/payments/razorpay") return {razorpay: gateway};
  if (name === "@/lib/payments/readiness") return {getRazorpayReadiness: () => ({enabled: true})};
  if (name === "@/lib/security/rate-limit") return {sharedRateLimitResponse: async () => null};
  return originalLoad.call(this, name, ...args);
};
require.extensions[".ts"] = (mod, file) => {
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true
  }});
  mod._compile(outputText, file);
};

const { prisma } = require("@/lib/db");
const { createSession } = require("@/lib/auth/session");
const { verifyAuthToken } = require("@/lib/auth/token");
const otp = require("@/lib/auth/otp-service");
const { POST: checkout } = require("@/app/api/payments/razorpay/order/route");
const {POST: webhook} = require("@/app/api/payments/razorpay/webhook/route");
const {PUJA_FEE_TERMS_VERSION} = require("@/lib/puja/fee-terms");
const { POST: signup } = require("@/app/api/auth/signup/route");
const id = randomUUID();
const email = id + "@example.invalid";
const req = (body, route) => new Request("http://localhost" + route, {
  method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify(body)
});
const orderRequest = body => checkout(req(body, "/api/payments/razorpay/order"));
const check = async (name, work) => { await work(); console.log("PASS " + name); };

try {
  await check("same normalized registration returns one account and a stable conflict code", async () => {
    const body = {name:"Synthetic Reader", email, password:"DisposableOnly!Account25", role:"USER", locale:"en"};
    const responses = await Promise.all([signup(req(body,"/api/auth/signup")), signup(req(body,"/api/auth/signup"))]);
    assert.deepEqual(responses.map(r=>r.status).sort(), [201,409]);
    assert.equal(responses.find(r=>r.status===409).headers.get("X-Naksharix-Auth-Error"), "EMAIL_ALREADY_REGISTERED");
    assert.equal(await prisma.user.count({where:{email}}), 1);
  });
  user = await prisma.user.findUniqueOrThrow({where:{email}});
  await check("independent simultaneous logins persist unique sessions", async () => {
    const identity = {id:user.id,email,name:user.name,role:"USER"};
    const tokens = await Promise.all(Array.from({length:4},()=>createSession(identity)));
    assert.equal(new Set(tokens).size, 4);
    assert.equal(await prisma.session.count({where:{userId:user.id}}), 4);
    for(const token of tokens) assert.equal((await verifyAuthToken(token)).id, user.id);
  });
  await check("overlapping replacement requests leave one active verification record", async () => {
    await Promise.all(Array.from({length:4},()=>{
      const prepared = otp.prepareEmailVerificationOtp(email);
      return prisma.$transaction(tx=>otp.replaceEmailVerificationOtpRecord(tx,{...prepared,userId:user.id}));
    }));
    assert.equal(await prisma.otpToken.count({where:{userId:user.id,purpose:"EMAIL_VERIFY",consumedAt:null}}), 1);
  });
  const profile = await prisma.astrologerProfile.create({data:{userId:user.id,displayName:"Fixture operator"}});
  const booking = await prisma.consultationBooking.create({data:{userId:user.id,astrologerProfileId:profile.id,mode:"CHAT",scheduledAt:new Date(Date.now()+86400000),question:"Fixture",amount:300}});
  await check("consultation overlap boundaries are independent of database session time zone", async () => {
    const {hasConsultationConflict} = require("@/lib/consultations/booking-conflicts");
    for (const zone of ["UTC","Asia/Kolkata","America/New_York"]) {
      await prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT set_config('TimeZone', ${zone}, true)`;
        assert.equal(await hasConsultationConflict(tx,profile.id,booking.scheduledAt,30),true,zone);
        const adjacent = new Date(booking.scheduledAt.getTime()+30*60000);
        assert.equal(await hasConsultationConflict(tx,profile.id,adjacent,30),false,zone);
      });
    }
  });
  const consult = {purpose:"CONSULTATION",bookingId:booking.id};
  const plan = {purpose:"SUBSCRIPTION",plan:"PREMIUM"};
  const topic = "fixture-" + id;
  const schedule = new Date(Date.now() + 86400000);
  const partner = await prisma.pujaPartner.create({data:{name:"Fixture",region:"Fixture",traditions:[topic],reviewStatus:"VERIFIED",reviewedAt:new Date(),evidenceUrl:"https://example.invalid"}});
  await prisma.pujaOffering.create({data:{topicId:topic,available:true,pricePaise:110000,updatedBy:"fixture"}});
  const ceremony = await prisma.pujaBookingRequest.create({data:{userId:user.id,topicId:topic,quotedPricePaise:110000,preferredDate:schedule,city:"Fixture",devoteeName:"Fixture",sankalpNote:"Disposable fixture",customerPhone:"1000000000",status:"SCHEDULED",partnerId:partner.id,scheduledAt:schedule}});
  const puja = {purpose:"PUJA_BOOKING",bookingId:ceremony.id,feeTermsVersion:PUJA_FEE_TERMS_VERSION};
  await check("paused Puja returns before gateway use",async()=>{
    assert.equal((await orderRequest(puja)).status,503);
    assert.equal(orders.size,0);
  });
  pujaFixtureEnabled = true;
  for (const body of [consult, plan, puja]) {
    await check(body.purpose+" overlapping checkout and sequential retry share one merchant order", async () => {
      const before = orders.size;
      const responses = await Promise.all([orderRequest(body),orderRequest(body),orderRequest(body)]);
      assert.ok(responses.some(r=>r.status===200));
      assert.ok(responses.every(r=>[200,409].includes(r.status)));
      const retry = await orderRequest(body);
      assert.equal(retry.status,200);
      assert.equal((await retry.json()).data.reused,true);
      assert.equal(orders.size,before+1);
      assert.equal(await prisma.payment.count({where:{userId:user.id,purpose:body.purpose}}),1);
    });
  }
  await check("uncertain consultation order creation preserves its original reservation", async () => {
    await prisma.payment.updateMany({where:{userId:user.id,purpose:"CONSULTATION"},data:{status:"FAILED",providerOrderId:null}});
    const before = orders.size;
    assert.equal((await orderRequest(consult)).status,409);
    assert.equal(orders.size,before);
  });
  await check("expired one-time plan permits the next purchase", async () => {
    const subscription = await prisma.subscription.create({data:{userId:user.id,provider:"RAZORPAY",plan:"PREMIUM",status:"EXPIRED",currentPeriodStart:new Date(2025,0,1),currentPeriodEnd:new Date(2025,1,1)}});
    await prisma.payment.updateMany({where:{userId:user.id,purpose:"SUBSCRIPTION"},data:{status:"PAID",subscriptionId:subscription.id}});
    const before=orders.size;
    assert.equal((await orderRequest(plan)).status,200);
    assert.equal(orders.size,before+1);
  });
  await check("captured order, delayed failure and cumulative processed refunds preserve one receipt", async () => {
    const row = await prisma.payment.findFirstOrThrow({where:{userId:user.id,purpose:"SUBSCRIPTION",status:"PENDING"}});
    const payment = {id:"pay_" + id.replaceAll("-",""),order_id:row.providerOrderId,status:"captured",amount:Number(row.amount)*100,currency:"INR",amount_refunded:0};
    captured.set(payment.id,payment);
    async function deliver(event,kind,entity) {
      const payload = JSON.stringify({event,payload:{[kind]:{entity}}});
      const sig = createHmac("sha256",webhookKey).update(payload).digest("hex");
      const response = await webhook(new Request("http://localhost/api/payments/razorpay/webhook",{method:"POST",headers:{"x-razorpay-signature":sig},body:payload}));
      assert.equal(response.status,200);
    }
    await Promise.all([deliver("payment.captured","payment",payment),deliver("payment.captured","payment",payment)]);
    await deliver("payment.failed","payment",{...payment,status:"failed"});
    assert.equal((await prisma.payment.findUniqueOrThrow({where:{id:row.id}})).status,"PAID");
    assert.equal(await prisma.invoice.count({where:{paymentId:row.id}}),1);
    const refund = suffix => ({id:"rfnd_"+id.replaceAll("-","")+suffix,payment_id:payment.id,amount:payment.amount/2,status:"processed"});
    await deliver("refund.processed","refund",refund("A"));
    await deliver("refund.processed","refund",refund("A"));
    assert.equal((await prisma.payment.findUniqueOrThrow({where:{id:row.id}})).status,"PAID");
    await deliver("refund.processed","refund",refund("B"));
    await deliver("payment.captured","payment",payment);
    const final = await prisma.payment.findUniqueOrThrow({where:{id:row.id},include:{subscription:true}});
    assert.equal(final.status,"REFUNDED");
    assert.equal(final.subscription.status,"CANCELED");
    // Old ledgers could already be marked REFUNDED while the period remained active.
    await prisma.subscription.update({where:{id:final.subscription.id},data:{status:"ACTIVE"}});
    await deliver("refund.processed","refund",refund("B"));
    assert.equal((await prisma.subscription.findUniqueOrThrow({where:{id:final.subscription.id}})).status,"CANCELED");
    assert.equal(await prisma.invoice.count({where:{paymentId:row.id}}),1);
  });
  await prisma.pujaOffering.delete({where:{topicId:topic}});
  await prisma.pujaPartner.delete({where:{id:partner.id}});
  console.log("Local PostgreSQL persistence, simulated merchant and session context, external requests disabled.");
} finally {
  await prisma.user.deleteMany({where:{email}});
  await prisma.$disconnect();
}
