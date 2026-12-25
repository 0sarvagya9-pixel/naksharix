import assert from "node:assert/strict";
import { randomUUID, createHmac } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const base = new URL(process.env.AUTH_E2E_BASE_URL || "http://127.0.0.1:3000");
const dbUrl = new URL(process.env.DATABASE_URL || "postgresql://none:none@invalid/none");
if (process.env.CI !== "true" || base.protocol !== "http:" ||
  !["localhost", "127.0.0.1"].includes(base.hostname) ||
  !["localhost", "127.0.0.1"].includes(dbUrl.hostname) ||
  dbUrl.pathname !== "/naksharix" || !process.env.JWT_SECRET) {
  throw new Error("AUTH_E2E_REFUSED: requires CI localhost app and disposable localhost DB");
}
const prisma = new PrismaClient();
const unique = randomUUID().slice(0, 12);
const email = "qa-user-" + unique + "@example.test";
const astroEmail = "qa-astro-" + unique + "@example.test";
const adminEmail = "qa-admin-" + unique + "@example.test";
const password = "E2e!" + randomUUID() + "abc";
const testCode = "734928";
const usersToClean = new Set();
let csrf, csrfCookie, userCookie, adminCookie, astroCookie;
let userId, astroId, adminId, astroProfileId, bookingId, reportId, reportPaymentId, reportProviderPaymentId;
let passed = 0, failed = 0;
async function req(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try { return await fetch(new URL(path, base), { redirect: "manual", signal: controller.signal, ...options }); }
  finally { clearTimeout(timer); }
}
async function post(path, body, session = "", method = "POST") {
  return req(path, { method, headers: { "content-type": "application/json", "x-csrf-token": csrf, cookie: [csrfCookie, session].filter(Boolean).join("; ") }, body: JSON.stringify(body) });
}
async function check(name, action) {
  try { await action(); passed++; console.log("AUTH_ROLE_PASS " + name); }
  catch (e) { failed++; console.error("AUTH_ROLE_FAIL " + name + ": " + (e?.stack || e)); }
}
try {
  const tokenResponse = await req("/api/csrf");
  assert.equal(tokenResponse.status, 200);
  csrf = (await tokenResponse.json()).data.csrfToken;
  csrfCookie = (tokenResponse.headers.get("set-cookie") || "").split(";")[0];
  assert.ok(csrf && csrfCookie);

  await check("signup creates OTP and no login session", async () => {
    const res = await post("/api/auth/signup", { name: "QA User", email, password, role: "USER", locale: "en" });
    const body = await res.json();
    assert.equal(res.status, 201, JSON.stringify(body));
    assert.equal(body.data?.verificationRequired, true);
    assert.equal(body.data?.deliverySent, false, "CI intentionally disables real email");
    assert.doesNotMatch(res.headers.get("set-cookie") || "", /naksharix_session/);
    userId = body.data.user.id; usersToClean.add(userId);
    const otp = await prisma.otpToken.findFirst({ where: { userId, purpose: "EMAIL_VERIFY" } });
    assert.ok(otp && !otp.consumedAt && otp.expiresAt > new Date());
  });
  await check("unverified login denied", async () => {
    const res = await post("/api/auth/login", { email, password, roleIntent: "USER", loginMode: "USER" });
    const body = await res.json();
    assert.equal(res.status, 403, JSON.stringify(body));
    assert.equal(body.details?.code, "EMAIL_VERIFICATION_REQUIRED");
  });
  await check("public login rate limiting uses shared PostgreSQL and does not leak raw IP", async () => {
    const fixtureIp="203.0.113.42";
    const digest=createHmac("sha256",process.env.JWT_SECRET)
      .update("auth-quota-v1:login-ip:"+fixtureIp).digest("hex");
    const body={email:"qa-no-account-"+unique+"@example.test",password,roleIntent:"USER",loginMode:"USER"};
    const headers={"content-type":"application/json","x-csrf-token":csrf,
      cookie:csrfCookie,"x-forwarded-for":fixtureIp};
    try {
      for(let n=0;n<8;n++){
        const res=await req("/api/auth/login",{method:"POST",headers,body:JSON.stringify(body)});
        assert.equal(res.status,401,"Login attempt "+(n+1)+" must still be within quota");
      }
      const blocked=await req("/api/auth/login",{method:"POST",headers,body:JSON.stringify(body)});
      assert.equal(blocked.status,429,"Ninth login attempt must be rejected across DB-backed instances");
      const records=await prisma.auditLog.findMany({where:{
        action:"auth.rate.attempt",targetType:"login-ip",targetId:digest
      }});
      assert.equal(records.length,8,"Rejected attempt cannot create a ninth quota record");
      assert.ok(records.every(x=>!JSON.stringify(x).includes(fixtureIp)),
        "Audit records must never store plaintext source IP");
    } finally {
      await prisma.auditLog.deleteMany({where:{
        action:"auth.rate.attempt",targetType:"login-ip",targetId:digest
      }});
    }
  });

  await check("wrong OTP rejected then test-only OTP hash injected in disposable DB", async () => {
    const res = await post("/api/auth/otp/verify", { email, code: "000000" });
    assert.equal(res.status, 400);
    const row = await prisma.otpToken.findFirstOrThrow({ where: { userId, purpose: "EMAIL_VERIFY", consumedAt: null } });
    assert.equal(row.attempts, 1);
    const digest = createHmac("sha256", process.env.JWT_SECRET)
      .update("EMAIL_VERIFY:" + email + ":" + testCode).digest("hex");
    await prisma.otpToken.update({ where: { id: row.id }, data: { codeHash: digest } });
  });
  await check("valid OTP consumed and authenticated session issued", async () => {
    const res = await post("/api/auth/otp/verify", { email, code: testCode });
    const body = await res.json();
    assert.equal(res.status, 200, JSON.stringify(body));
    assert.equal(body.data?.verified, true);
    userCookie = (res.headers.get("set-cookie") || "").split(";")[0];
    assert.match(userCookie, /naksharix_session=/);
    const u = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    assert.ok(u.emailVerifiedAt && u.emailVerified);
    const otp = await prisma.otpToken.findFirstOrThrow({ where: { userId, purpose: "EMAIL_VERIFY" } });
    assert.ok(otp.consumedAt);
    const me = await req("/api/auth/me", { headers: { cookie: userCookie } });
    assert.equal(me.status, 200);
    assert.equal((await me.json()).data.user.id, userId);
  });
  await check("marketing consent requires verified account and explicit unspoofable permission", async () => {
    const endpoint = "/api/marketing-consent";
    const selected = { action: "subscribe", consent: true, consentVersion: "email-updates-v1-20261124", interest: "kundli", locale: "hi", country: "India" };
    assert.equal((await post(endpoint, selected)).status, 401);
    assert.equal(await prisma.marketingConsent.count({ where: { userId } }), 0);
    for (const invalid of [
      { ...selected, consent: false },
      { ...selected, consentVersion: undefined },
      { ...selected, consentVersion: "obsolete-consent" },
      { ...selected, email: "someone-else@example.invalid" },
      { ...selected, userId: "another-user" },
      { ...selected, interest: "unknown-interest" }
    ]) {
      const denied = await post(endpoint, invalid, userCookie);
      assert.equal(denied.status, 422, await denied.text());
    }
    assert.equal(await prisma.marketingConsent.count({ where: { userId } }), 0);
    const saved = await post(endpoint, selected, userCookie);
    assert.equal(saved.status, 200, await saved.clone().text());
    const acknowledgement = (await saved.json()).data;
    assert.equal(acknowledgement.subscribed, true);
    const consentRow = await prisma.marketingConsent.findUniqueOrThrow({ where: { userId } });
    assert.equal(consentRow.emailAtConsent, email);
    assert.equal(consentRow.interest, "kundli");
    assert.equal(consentRow.locale, "hi");
    assert.equal(consentRow.country, "India");
    assert.equal(consentRow.source, "website-email-updates");
    assert.equal(consentRow.consentVersion, "email-updates-v1-20261124");
    assert.ok(consentRow.confirmedAt instanceof Date);
    assert.equal(acknowledgement.confirmedAt, consentRow.confirmedAt.toISOString());
    assert.equal(acknowledgement.consentVersion, consentRow.consentVersion);
    assert.equal(consentRow.revokedAt, null);
    const repeated = await post(endpoint, selected, userCookie);
    assert.equal(repeated.status, 200, await repeated.text());
    assert.equal(await prisma.marketingConsent.count({ where: { userId } }), 1);
    const beforeStale = await prisma.marketingConsent.findUniqueOrThrow({ where: { userId } });
    const stale = await post(endpoint, { ...selected, interest: "career", consentVersion: "obsolete-consent" }, userCookie);
    assert.equal(stale.status, 422, await stale.text());
    assert.deepEqual(await prisma.marketingConsent.findUniqueOrThrow({ where: { userId } }), beforeStale, "Obsolete consent cannot mutate active preferences");
    const active = await req("/email-updates", { headers: { cookie: userCookie } });
    assert.equal(active.status, 200);
    const activeHtml = await active.text();
    assert.match(activeHtml, /lang="hi"/);
    assert.ok(activeHtml.includes("वेबसाइट पर ईमेल की आपकी अनुमति दर्ज है।"));
    assert.ok(!activeHtml.includes("आप वेबसाइट के ईमेल अपडेट के लिए सदस्य नहीं हैं।"));
    const revoked = await post(endpoint, { action: "unsubscribe" }, userCookie);
    assert.equal(revoked.status, 200, await revoked.clone().text());
    assert.equal((await revoked.json()).data.subscribed, false);
    assert.ok((await prisma.marketingConsent.findUniqueOrThrow({ where: { userId } })).revokedAt instanceof Date);
    const inactive = await req("/email-updates", { headers: { cookie: userCookie } });
    assert.equal(inactive.status, 200);
    const inactiveHtml = await inactive.text();
    assert.match(inactiveHtml, /lang="hi"/);
    assert.ok(inactiveHtml.includes("आप वेबसाइट के ईमेल अपडेट के लिए सदस्य नहीं हैं।"));
    assert.ok(!inactiveHtml.includes("वेबसाइट पर ईमेल की आपकी अनुमति दर्ज है।"));
    // Leave no opted-in fixture even in disposable CI.
  });
  await check("OTP replay rejected", async () => {
    assert.equal((await post("/api/auth/otp/verify", { email, code: testCode })).status, 400);
  });
  await check("regular user denied admin API and astrologer management", async () => {
    for (const path of ["/api/admin/analytics", "/api/admin/report-requests", "/api/admin/bookings", "/api/admin/readiness"]) {
      const res = await req(path, { headers: { cookie: userCookie } });
      assert.ok([403, 404].includes(res.status), path + " returned " + res.status);
    }
    assert.equal((await post("/api/admin/astrologers/review", { profileId: "none", action: "APPROVE" }, userCookie)).status, 403);
    assert.equal((await post("/api/astrologer/availability", { dayOfWeek: 2, startTime: "11:00", endTime: "11:30" }, userCookie)).status, 403);
  });
  await check("admin has authenticated access to actual admin data", async () => {
    const hash = await bcrypt.hash(password, 12);
    const u = await prisma.user.create({ data: { email: adminEmail, name: "QA Admin", role: "ADMIN", passwordHash: hash, emailVerified: new Date(), emailVerifiedAt: new Date() } });
    adminId = u.id; usersToClean.add(adminId);
    const res = await post("/api/auth/login", { email: adminEmail, password, roleIntent: "USER", loginMode: "USER" });
    const body = await res.json();
    assert.equal(res.status, 200, JSON.stringify(body));
    adminCookie = (res.headers.get("set-cookie") || "").split(";")[0];
    for (const path of ["/api/admin/analytics", "/api/admin/bookings", "/api/admin/report-requests", "/api/admin/readiness"]) {
      const view = await req(path, { headers: { cookie: adminCookie } });
      assert.equal(view.status, 200, path + " HTTP " + view.status);
    }
  });
  await check("admin operational readiness view uses real checks without sample metrics", async () => {
    const response = await req("/admin/readiness", { headers: { cookie: adminCookie } });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes("System Readiness"));
    assert.ok(html.includes("Production database"));
    assert.ok(html.includes("Distributed Redis"));
    assert.ok(html.includes("Learning and Puja schema"), "new tables are shown in operator readiness");
    const schemaRes = await req("/api/admin/readiness", { headers: { cookie: adminCookie } });
    assert.equal(schemaRes.status, 200);
    const schemaJson = await schemaRes.json();
    assert.equal(schemaJson.data.services.databaseSchema.ready, true);
    assert.equal(schemaJson.data.services.databaseSchema.missingCount, 0);
    assert.equal(schemaJson.data.services.monitoring.provider, "console_safe_logger",
      "Sentry config alone must not claim an active SDK");

    assert.ok(!html.includes("ci-secret-ci-secret"), "sensitive environment output not allowed");
    const publicRes = await req("/admin/readiness");
    const publicBody = await publicRes.text();
    assert.ok([302, 303, 307, 308].includes(publicRes.status) ||
      (publicRes.status === 200 && publicBody.includes("NEXT_REDIRECT")),
      "unauthenticated admin view must redirect");
    assert.ok(!publicBody.includes("Production database"), "admin diagnostics cannot render anonymously");
  });
  await check("astrologer signup creates pending private profile", async () => {
    const res = await post("/api/auth/signup", { name: "QA Astrologer", email: astroEmail, password, role: "ASTROLOGER", locale: "en" });
    const body = await res.json();
    assert.equal(res.status, 201, JSON.stringify(body));
    astroId = body.data.user.id; usersToClean.add(astroId);
    const profile = await prisma.astrologerProfile.findUniqueOrThrow({ where: { userId: astroId } });
    astroProfileId = profile.id;
    assert.equal(profile.status, "PENDING_REVIEW");
    const view = await req("/astrologers");
    assert.equal(view.status, 200);
    assert.ok(!(await view.text()).includes("QA Astrologer"));
  });
  await check("admin approves profile and public listing includes it", async () => {
    const pending = await prisma.astrologerProfile.findUniqueOrThrow({ where: { id: astroProfileId } });
    // New approval contract is bound to the inspected revision and refuses an
    // unverified professional account. Preserve that gate in the HTTP test.
    const decision = { profileId: astroProfileId, action: "APPROVE", expectedUpdatedAt: pending.updatedAt.toISOString() };
    const unverified = await post("/api/admin/astrologers/review", decision, adminCookie);
    assert.equal(unverified.status, 422, await unverified.text());
    await prisma.user.update({ where: { id: astroId }, data: { emailVerified: new Date(), emailVerifiedAt: new Date() } });
    const fresh = await prisma.astrologerProfile.findUniqueOrThrow({ where: { id: astroProfileId } });
    const res = await post("/api/admin/astrologers/review", { ...decision, expectedUpdatedAt: fresh.updatedAt.toISOString() }, adminCookie);
    const body = await res.json();
    assert.equal(res.status, 200, JSON.stringify(body));
    assert.equal(body.data.profile.status, "APPROVED");
    // Disposable CI fixture only: verified positive rate is required before any booking.
    await prisma.astrologerProfile.update({ where: { id: astroProfileId },
      data: { consultationPrice: 10, pricePerSession: null } });
    const view = await req("/astrologers");
    assert.equal(view.status, 200);
    assert.ok((await view.text()).includes("QA Astrologer"));
  });
  await check("verified astrologer login and availability slot creation", async () => {
    await prisma.user.update({ where: { id: astroId }, data: { emailVerified: new Date(), emailVerifiedAt: new Date() } });
    const login = await post("/api/auth/login", { email: astroEmail, password, roleIntent: "ASTROLOGER", loginMode: "ASTROLOGER" });
    const loginBody = await login.json();
    assert.equal(login.status, 200, JSON.stringify(loginBody));
    astroCookie = (login.headers.get("set-cookie") || "").split(";")[0];
    const slot = await post("/api/astrologer/availability", { dayOfWeek: 2, startTime: "11:00", endTime: "11:30", consultationType: "CHAT", isActive: true, status: "ONLINE" }, astroCookie);
    assert.equal(slot.status, 201, await slot.text());
  });
  await check("expert credentials need independent admin review before public reviewed badge", async () => {
    const credentials = "/api/astrologer/credentials";
    const reviewApi = "/api/admin/astrologers/credentials";
    const invalidActor = await post(credentials, {
      credentialName: "Professional Astronomy Certificate",
      issuer: "Example Academy", issuedYear: 2024,
      referenceUrl: "https://example.org/credentials/example"
    }, userCookie);
    assert.equal(invalidActor.status, 403);
    const firstProfile = await req("/astrologers/" + astroProfileId);
    const firstHtml = await firstProfile.text();
    assert.equal(firstProfile.status, 200);
    assert.ok(firstHtml.includes("credentials unverified"), "Public page incorrectly claims verified expert");
    const malicious = await post(credentials, {
      credentialName: "Professional Astronomy Certificate",
      issuer: "Example Academy", issuedYear: 2024,
      referenceUrl: "http://localhost/admin"
    }, astroCookie);
    assert.equal(malicious.status, 422);
    const evidence = {
      credentialName: "Professional Astronomy Certificate",
      issuer: "Example Academy", issuedYear: 2024,
      referenceUrl: "https://example.org/credentials/example"
    };
    const submitted = await post(credentials, evidence, astroCookie);
    assert.equal(submitted.status, 200, await submitted.text());
    const stored = await prisma.astrologerProfile.findUniqueOrThrow({
      where: { id: astroProfileId }, select: { certificates: true, updatedAt: true }
    });
    assert.equal(stored.certificates.reviewStatus, "PENDING");
    const selfReview = await post(reviewApi, {
      profileId: astroProfileId, decision: "DOCUMENTS_REVIEWED",
      note: "This account cannot approve its own evidence."
    }, astroCookie);
    assert.equal(selfReview.status, 404);
    const staffReview = await post(reviewApi, {
      profileId: astroProfileId, decision: "DOCUMENTS_REVIEWED",
      note: "Reviewed public credential evidence manually in disposable CI fixture.", expectedUpdatedAt: stored.updatedAt.toISOString()
    }, adminCookie);
    assert.equal(staffReview.status, 200, await staffReview.text());
    const publicAfter = await req("/astrologers/" + astroProfileId);
    const publicHtml = await publicAfter.text();
    assert.equal(publicAfter.status, 200);
    assert.ok(publicHtml.includes("Professional documents reviewed by Naksharix"));
    assert.ok(!publicHtml.includes(evidence.referenceUrl),
      "Private credential reference leaked onto public page");
  });

  await check("user booking persists correct IST time without payment bypass", async () => {
    const slot = await prisma.availabilitySlot.findFirstOrThrow({ where: { astrologerProfileId: astroProfileId } });
    const res = await post("/api/consultation-bookings", {
      astrologerProfileId: astroProfileId, slotId: slot.id, bookingDate: "2027-01-05",
      customerName: "QA User", customerEmail: email, question: "What should I understand before planning my career?"
    }, userCookie);
    const body = await res.json();
    assert.equal(res.status, 201, JSON.stringify(body));
    assert.equal(body.data.booking.paymentStatus, "PENDING");
    assert.equal(body.data.booking.status, "REQUESTED");
    assert.equal(Number(body.data.booking.amount), 300, "30 minutes × INR 10/min must quote INR 300");
    assert.equal(body.data.booking.scheduledAt, "2027-01-05T05:30:00.000Z");
    bookingId = body.data.booking.id;
    const b = await prisma.consultationBooking.findUniqueOrThrow({ where: { id: bookingId } });
    assert.equal(b.userId, userId);
  });
  await check("legacy Google OAuth aliases cannot bypass NextAuth or redirect off-site", async () => {
    const start = await req("/api/auth/google?next=https%3A%2F%2Fevil.example");
    assert.equal(start.status, 307);
    const location = new URL(start.headers.get("location") || "", base);
    assert.equal(location.protocol, "http:");
    assert.ok(["localhost", "127.0.0.1"].includes(location.hostname), "OAuth alias redirected off localhost");
    assert.equal(location.port, base.port);
    assert.equal(location.pathname, "/auth/login");
    const callback = await req("/api/auth/google/callback?code=forged&state=%2Fadmin");
    assert.equal(callback.status, 410);
    assert.doesNotMatch(callback.headers.get("set-cookie") || "", /naksharix_session/);
  });
  await check("A06 professional confirmation GET is read-only and concurrent role conversion is atomic",async()=>{
    const fixture=await prisma.user.create({data:{name:"QA Personal Applicant",email:"qa-application-"+unique+"@example.test",role:"USER",passwordHash:await bcrypt.hash(password,10),emailVerified:new Date(),emailVerifiedAt:new Date()}});
    usersToClean.add(fixture.id);
    const login=await req("/api/auth/login",{method:"POST",headers:{"content-type":"application/json","x-csrf-token":csrf,cookie:csrfCookie,"x-forwarded-for":"203.0.113.219"},body:JSON.stringify({email:fixture.email,password,roleIntent:"USER",loginMode:"USER"})});
    assert.equal(login.status,200,await login.clone().text());
    const session=(login.headers.get("set-cookie")||"").split(";")[0];assert.ok(session);
    const before=await prisma.user.findUniqueOrThrow({where:{id:fixture.id}});
    const page=await req("/auth/google-complete?role=ASTROLOGER&redirectTo=%2Freports",{headers:{cookie:session}});
    assert.equal(page.status,200);assert.match(await page.text(),/Confirm professional application/);
    assert.equal((await prisma.user.findUniqueOrThrow({where:{id:fixture.id}})).role,"USER");
    assert.equal(await prisma.astrologerProfile.count({where:{userId:fixture.id}}),0);
    assert.equal(await prisma.consultantProfile.count({where:{userId:fixture.id}}),0);
    assert.equal((await post("/api/astrologer/become",{role:"ASTROLOGER"})).status,401);
    const noCsrf=await req("/api/astrologer/become",{method:"POST",headers:{"content-type":"application/json",cookie:session},body:JSON.stringify({role:"ASTROLOGER"})});assert.equal(noCsrf.status,403);
    for(const body of [{},{role:"ADMIN"},{role:"ASTROLOGER",userId:astroId},{role:"ASTROLOGER",canBypassPayment:true}])assert.equal((await post("/api/astrologer/become",body,session)).status,422);
    await prisma.user.update({where:{id:fixture.id},data:{emailVerified:null,emailVerifiedAt:null}});
    assert.equal((await post("/api/astrologer/become",{role:"ASTROLOGER"},session)).status,409);
    await prisma.user.update({where:{id:fixture.id},data:{emailVerified:before.emailVerified,emailVerifiedAt:before.emailVerifiedAt}});
    const sessionsBefore=await prisma.session.count({where:{userId:fixture.id}});
    const pair=await Promise.all(["ASTROLOGER","CONSULTANT"].map(role=>post("/api/astrologer/become",{role},session)));
    assert.equal(pair.filter(r=>r.status===200).length,1);assert.ok(pair.every(r=>[200,403,409].includes(r.status)));
    const won=pair.find(r=>r.status===200),ack=(await won.json()).data;
    const current=await prisma.user.findUniqueOrThrow({where:{id:fixture.id}});
    assert.equal(ack.role,current.role);assert.equal(ack.effectiveRole,current.role);assert.equal(ack.isAdminLogin,false);assert.equal(ack.canBypassPayment,false);
    const ap=await prisma.astrologerProfile.findUnique({where:{userId:fixture.id}}),cp=await prisma.consultantProfile.findUnique({where:{userId:fixture.id}});
    assert.equal(Number(Boolean(ap))+Number(Boolean(cp)),1);
    assert.equal((ap||cp).status,"PENDING_REVIEW");
    assert.equal(await prisma.session.count({where:{userId:fixture.id}}),sessionsBefore+1);
    const nextCookie=(won.headers.get("set-cookie")||"").split(";")[0];assert.ok(nextCookie);
    const me=await req("/api/auth/me",{headers:{cookie:nextCookie}});assert.equal(me.status,200);assert.equal((await me.json()).data.user.effectiveRole,current.role);
    assert.equal((await post("/api/astrologer/become",{role:"ASTROLOGER"},nextCookie)).status,403);
    console.log("A06_PROFESSIONAL_ROLE_HTTP_PASS "+JSON.stringify({getReadOnly:true,csrf:true,explicitRole:true,verifiedAccount:true,oneConcurrentRole:true,onePendingProfile:true,oneNewSession:true,scope:"real local HTTP and database, credential-session fixture; external Google OAuth not exercised"}));
  });
  await check("second unpaid booking of same astrologer slot is rejected", async () => {
    const slot = await prisma.availabilitySlot.findFirstOrThrow({ where: { astrologerProfileId: astroProfileId } });
    const collision = await post("/api/consultation-bookings", {
      astrologerProfileId: astroProfileId, slotId: slot.id, bookingDate: "2027-01-05",
      customerName: "QA User", customerEmail: email,
      question: "Please check that this pending slot cannot be sold twice."
    }, userCookie);
    assert.equal(collision.status, 409, await collision.text());
    const active = await prisma.consultationBooking.count({
      where: { astrologerProfileId: astroProfileId, scheduledAt: new Date("2027-01-05T05:30:00.000Z"),
        status: { in: ["REQUESTED", "ACCEPTED", "CONFIRMED", "COMPLETED"] } }
    });
    assert.equal(active, 1);
  });
  await check("concurrent booking requests serialize to one active reservation", async () => {
    const slot = await prisma.availabilitySlot.findFirstOrThrow({ where: { astrologerProfileId: astroProfileId } });
    const requestBody = {
      astrologerProfileId: astroProfileId, slotId: slot.id, bookingDate: "2027-01-12",
      customerName: "QA User", customerEmail: email,
      question: "Concurrent appointment reservation must never create two active bookings."
    };
    const pair = await Promise.all([
      post("/api/consultation-bookings", requestBody, userCookie),
      post("/api/consultation-bookings", requestBody, userCookie)
    ]);
    const statuses = pair.map((res) => res.status).sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409], "concurrent booking responses must be 201 and 409");
    const count = await prisma.consultationBooking.count({
      where: { astrologerProfileId: astroProfileId, scheduledAt: new Date("2027-01-12T05:30:00.000Z"),
        status: { in: ["REQUESTED", "ACCEPTED", "CONFIRMED", "COMPLETED"] } }
    });
    assert.equal(count, 1, "concurrent reservations wrote multiple active bookings");
  });
  await check("unpaid booking cannot be accepted by astrologer", async () => {
    const res = await post("/api/astrologer/bookings/action", { bookingId, action: "ACCEPT" }, astroCookie);
    assert.equal(res.status, 409, "unpaid booking accepted: " + await res.text());
  });


  await check("consultation session link is role-scoped and stored only for confirmed bookings", async () => {
    const fixture = await prisma.consultationBooking.create({
      data: {
        userId, astrologerProfileId: astroProfileId, mode: "VIDEO",
        status: "CONFIRMED", paymentStatus: "ADMIN_BYPASS", amount: 0,
        scheduledAt: new Date("2027-06-12T08:00:00.000Z"), durationMins: 30,
        question: "Private audiovisual booking coordination acceptance fixture."
      }
    });
    const unauthorizedNotes = await post("/api/astrologer/notes", {
      userId, title: "Owner-only private note", body: "Only the linked astrologer may write this context.", private: true
    }, userCookie);
    assert.equal(unauthorizedNotes.status, 403);
    const publicNote = await post("/api/astrologer/notes", {
      userId, title: "Insecure visibility", body: "This must never become public.", private: false
    }, astroCookie);
    assert.equal(publicNote.status, 422);
    const eligibleNote = await post("/api/astrologer/notes", {
      userId, title: "Private case context", body: "This note is restricted to the booked astrologer.", private: true
    }, astroCookie);
    assert.equal(eligibleNote.status, 201, await eligibleNote.text());
    const noteRow = await prisma.astrologerNote.findFirstOrThrow({
      where: { astrologerProfileId: astroProfileId, userId, title: "Private case context" }
    });
    assert.equal(noteRow.private, true);
    const endpoint = "/api/consultations/session-link";
    const meetingLink = "https://meet.jit.si/naksharix-qa-" + unique;
    const anon = await req(endpoint + "?bookingId=" + encodeURIComponent(fixture.id));
    assert.equal(anon.status, 401);
    const deniedWrite = await post(endpoint, { bookingId: fixture.id, meetingLink }, userCookie);
    assert.equal(deniedWrite.status, 404, "Customer must not assign provider links");
    for (const malicious of [
      "javascript:alert(1)", "https://evil.example/room",
      "https://meet.jit.si.evil.example/room",
      "https://user@meet.jit.si/room",
      "http://meet.jit.si/room"
    ]) {
      const response = await post(endpoint, { bookingId: fixture.id, meetingLink: malicious }, astroCookie);
      assert.equal(response.status, 422, "Unsafe meeting provider accepted: " + malicious);
    }
    const saved = await post(endpoint, { bookingId: fixture.id, meetingLink }, astroCookie);
    assert.equal(saved.status, 200, await saved.text());
    const ownerRead = await req(endpoint + "?bookingId=" + fixture.id, {
      headers: { cookie: userCookie }
    });
    const ownerData = await ownerRead.json();
    assert.equal(ownerRead.status, 200);
    assert.equal(ownerData.data.assigned, true);
    assert.equal(ownerData.data.meetingLink, meetingLink);
    assert.equal(ownerData.data.providerReady, false, "No unverified third-party provider uptime claim");
    const astrologerRead = await req(endpoint + "?bookingId=" + fixture.id, {
      headers: { cookie: astroCookie }
    });
    assert.equal(astrologerRead.status, 200);
    const unpaid = await post(endpoint, { bookingId, meetingLink }, astroCookie);
    assert.equal(unpaid.status, 409, "Unpaid customer booking assigned an active meeting room");
    const unpaidRead = await req(endpoint + "?bookingId=" + bookingId, {
      headers: { cookie: userCookie }
    });
    const unpaidData = await unpaidRead.json();
    assert.equal(unpaidRead.status, 200);
    assert.equal(unpaidData.data.meetingLink, null);
    const customerDashboard = await req("/dashboard/consultations", {
      headers: { cookie: userCookie }
    });
    const rendered = await customerDashboard.text();
    assert.equal(customerDashboard.status, 200);
    assert.ok(rendered.includes(meetingLink), "Customer could not view assigned provider room");
  });

  await check("verified consultation review appears only in its astrologer's private dashboard", async () => {
    const denied = await req("/astrologer/reviews", { headers: { cookie: userCookie } });
    const deniedHtml = await denied.text();
    assert.ok([302, 303, 307, 308].includes(denied.status) || (denied.status === 200 && deniedHtml.includes("NEXT_REDIRECT") && !deniedHtml.includes("Latest Client Reviews")), "role authorization response unexpected");
    const anonymous = await req("/astrologer/reviews");
    assert.ok([302, 303, 307, 308].includes(anonymous.status), "anonymous visitor accessed reviews");

    // Synthetic paid/completed fixture is confined to disposable CI PostgreSQL.
    await prisma.consultationBooking.update({
      where: { id: bookingId }, data: { status: "COMPLETED", paymentStatus: "PAID" }
    });
    const reviewText = "This completed consultation gave useful context for my decisions.";
    const review = await post("/api/consultation-bookings/review", {
      bookingId, rating: 5, body: reviewText
    }, userCookie);
    assert.equal(review.status, 200, await review.text());
    const ownerPage = await req("/astrologer/reviews", { headers: { cookie: astroCookie } });
    assert.equal(ownerPage.status, 200);
    const html = await ownerPage.text();
    assert.ok(html.includes(reviewText), "verified review body not rendered in private dashboard");
    assert.ok(html.includes("Reviews and Ratings"), "dashboard title absent");
  });

  await check("support tickets are owned by the user and triaged only by admin", async () => {
    const anonRead = await req("/api/support/tickets");
    assert.equal(anonRead.status, 401);
    const payload = { subject: "Account access assistance", message: "Please help with my account settings and access.",clientMutationId:randomUUID() };
    const created = await post("/api/support/tickets", payload, userCookie);
    const createBody = await created.json();
    assert.equal(created.status, 201, JSON.stringify(createBody));
    assert.ok(["provider_accepted","provider_unavailable","recipient_missing"].includes(createBody.data.notification),
      "New support ticket should expose provider acceptance without changing record durability");
    const ticketId = createBody.data.ticket.id;
    assert.equal(createBody.data.ticket.status, "OPEN");
    assert.equal(createBody.data.clientMutationId,payload.clientMutationId);
    assert.equal(createBody.data.duplicate,false);
    const dup=await post("/api/support/tickets",payload,userCookie);
    assert.equal(dup.status,200);
    const dupBody=await dup.json();
    assert.equal(dupBody.data.ticket.id,ticketId);
    assert.equal(dupBody.data.duplicate,true);
    assert.equal(dupBody.data.notification,"not_needed");
    assert.equal((await post("/api/support/tickets",{...payload,message:"Changed details for the same ticket reference."},userCookie)).status,409);
    const concurrent={...payload,subject:"Concurrent partnership enquiry",clientMutationId:randomUUID()};
    const parallel=await Promise.all([post("/api/support/tickets",concurrent,userCookie),post("/api/support/tickets",concurrent,userCookie)]);
    assert.deepEqual(parallel.map(r=>r.status).sort(),[200,201]);
    const parallelBodies=await Promise.all(parallel.map(r=>r.json()));
    assert.equal(new Set(parallelBodies.map(r=>r.data.ticket.id)).size,1);
    assert.equal(await prisma.supportTicket.count({where:{userId,subject:concurrent.subject}}),1);
    assert.equal(parallelBodies.filter(r=>r.data.notification==="not_needed").length,1);

    const owned = await req("/api/support/tickets", { headers: { cookie: userCookie } });
    const ownedBody = await owned.json();
    assert.equal(owned.status, 200);
    assert.ok(ownedBody.data.tickets.some((ticket) => ticket.id === ticketId));
    const forbiddenAdmin = await req("/api/admin/support", { headers: { cookie: userCookie } });
    assert.equal(forbiddenAdmin.status, 404);
    const invalid = await post("/api/support/tickets", { subject: "a", message: "x" }, userCookie);
    assert.equal(invalid.status, 422);

    const adminList = await req("/api/admin/support", { headers: { cookie: adminCookie } });
    const adminBody = await adminList.json();
    assert.equal(adminList.status, 200);
    assert.ok(adminBody.data.tickets.some((ticket) => ticket.id === ticketId));
    const unauthorizedUpdate = await post("/api/admin/support", {
      ticketId, status: "RESOLVED", priority: "HIGH"
    }, userCookie, "PATCH");
    assert.equal(unauthorizedUpdate.status, 404);
    const reviewed = await post("/api/admin/support", {
      ticketId, status: "IN_PROGRESS", priority: "HIGH"
    }, adminCookie, "PATCH");
    assert.equal(reviewed.status, 200, await reviewed.text());
    const saved = await prisma.supportTicket.findUniqueOrThrow({ where: { id: ticketId } });
    assert.equal(saved.status, "IN_PROGRESS");
    assert.equal(saved.priority, "HIGH");
    assert.equal(saved.userId, userId);

    const userMutation = randomUUID();
    const userReply = { ticketId, clientMutationId: userMutation, message: "Can you advise how to access my account?" };
    const anonymousReply = await post("/api/support/tickets/reply", userReply);
    assert.equal(anonymousReply.status, 401);
    const userSent = await post("/api/support/tickets/reply", userReply, userCookie);
    assert.equal(userSent.status, 200, await userSent.text());
    const replay = await post("/api/support/tickets/reply", userReply, userCookie);
    const replayBody = await replay.json();
    assert.equal(replay.status, 200);
    assert.equal(replayBody.data.duplicate, true);
    assert.equal(replayBody.data.clientMutationId,userMutation);
    assert.equal((await post("/api/support/tickets/reply",{...userReply,message:"Different reply text for the same reference."},userCookie)).status,409);
    assert.equal((await post("/api/admin/support/reply",userReply,adminCookie)).status,409,"Staff cannot claim a customer mutation ID");
    const deniedStaff = await post("/api/admin/support/reply", {
      ticketId, message: "I should not be able to respond as staff.", clientMutationId: randomUUID()
    }, userCookie);
    assert.equal(deniedStaff.status, 404);
    const staffMutationId = randomUUID();
    const staffReply = await post("/api/admin/support/reply", {
      ticketId, message: "We have reviewed your account-access request.", clientMutationId: staffMutationId
    }, adminCookie);
    const staffNotice = await staffReply.json();
    assert.equal(staffReply.status, 200, JSON.stringify(staffNotice));
    assert.ok(["provider_accepted","provider_unavailable","recipient_missing"].includes(staffNotice.data.notification),
      "Stored staff response should be accompanied by a privacy-safe notification outcome");
    const staffReplay = await post("/api/admin/support/reply", {
      ticketId, message: "We have reviewed your account-access request.", clientMutationId: staffMutationId
    }, adminCookie);
    const replayNotice = await staffReplay.json();
    assert.equal(staffReplay.status, 200, JSON.stringify(replayNotice));
    assert.equal(replayNotice.data.duplicate,true);
    assert.equal(replayNotice.data.notification,"not_needed",
      "Replayed staff response must not send a duplicate customer notification");
    const conversation = await prisma.supportTicket.findUniqueOrThrow({ where: { id: ticketId } });
    assert.equal(conversation.messages.length, 3, "reply replay appended a duplicate message");
    assert.equal(conversation.messages[1].author, "USER");
    assert.equal(conversation.messages[2].author, "ADMIN");
    const closure = await post("/api/admin/support", {
      ticketId, status: "RESOLVED", priority: "HIGH"
    }, adminCookie, "PATCH");
    assert.equal(closure.status, 200, await closure.text());
    const closedReply = await post("/api/support/tickets/reply", {
      ticketId, message: "I need more help.", clientMutationId: randomUUID()
    }, userCookie);
    assert.equal(closedReply.status, 409);
    console.log("SUPPORT_IDEMPOTENCY_HTTP=PASS;DUPLICATE_CREATE_AND_REPLY_CONFLICTS_DENIED;CONCURRENT_CREATE_SINGLE_RECORD");
  });

  await check("push subscription API does not falsely claim unimplemented delivery", async () => {
    const anon = await post("/api/notifications/subscribe", {
      endpoint: "https://push.example.test/subscription", keys: {}
    });
    assert.equal(anon.status, 401);
    const logged = await post("/api/notifications/subscribe", {
      endpoint: "https://push.example.test/subscription", keys: {}
    }, userCookie);
    const result = await logged.json();
    assert.equal(logged.status, 503, JSON.stringify(result));
    assert.doesNotMatch(JSON.stringify(result), /"subscribed":true/);
    assert.doesNotMatch(JSON.stringify(result), /push\.example\.test/);
  });

  await check("written guidance remains available; Puja enquiries are paused", async () => {
    const publicGuidance = await req("/ask-astrologer");
    assert.equal(publicGuidance.status, 200);
    const comingSoon = await req("/puja-enquiry");
    assert.ok([200,307,308].includes(comingSoon.status),"Puja enquiry should redirect to Coming Soon");
    const anon = await post("/api/guidance-enquiries", {
      kind:"WRITTEN_GUIDANCE",topic:"CAREER",
      message:"Please review this career question using available guidance."
    });
    assert.equal(anon.status,401);
    const malformed = await post("/api/guidance-enquiries",{
      kind:"PUJA_ENQUIRY",topic:"GENERAL",
      message:"Need a ceremony.",paymentStatus:"PAID"
    },userCookie);
    assert.equal(malformed.status,422,"Forged payment fields must be refused");
    const written = await post("/api/guidance-enquiries", {
      kind:"WRITTEN_GUIDANCE",topic:"CAREER",
      message:"I am exploring a career change and want to know what traditional chart concepts mean."
    },userCookie);
    const writtenBody=await written.json();
    assert.equal(written.status,201,JSON.stringify(writtenBody));
    assert.equal(writtenBody.data.paymentRequired,false);
    assert.equal(writtenBody.data.expertAssigned,false);
    assert.equal(writtenBody.data.bookingCreated,false);
    const writtenId=writtenBody.data.ticket.id;
    const paused=await post("/api/guidance-enquiries",{
      kind:"PUJA_ENQUIRY",topic:"SPIRITUAL_PRACTICE",
      message:"I would like more information about Rudrabhishek traditions before making any arrangements."
    },userCookie);
    assert.equal(paused.status,503,"New Puja enquiries must not create tickets");
    const actual=await prisma.supportTicket.findUniqueOrThrow({
      where:{id:writtenId},select:{userId:true,subject:true,messages:true}
    });
    assert.equal(actual.userId,userId);
    assert.ok(actual.subject.startsWith("[WRITTEN GUIDANCE]"));
    assert.equal(actual.messages.length,1);
    const owned=await req("/api/support/tickets",{headers:{cookie:userCookie}});
    const ownedData=await owned.json();
    assert.ok(ownedData.data.tickets.some(t=>t.id===writtenId));
    const staff=await req("/api/admin/support",{headers:{cookie:adminCookie}});
    const staffData=await staff.json();
    assert.ok(staffData.data.tickets.some(t=>t.id===writtenId));
    const replied=await post("/api/admin/support/reply",{
      ticketId:writtenId,message:"Your question was received. Guidance availability will be reviewed before any assignment.",
      clientMutationId:randomUUID()
    },adminCookie);
    assert.equal(replied.status,200,await replied.text());
    const conversation=await prisma.supportTicket.findUniqueOrThrow({
      where:{id:writtenId},select:{messages:true}
    });
    assert.equal(conversation.messages.length,2);
    assert.equal(conversation.messages[1].author,"ADMIN");
  });

  await check("free lessons persist real owner-scoped progress and forbid forged credits", async () => {
    const endpoint = "/api/learn/progress";
    const anon = await req(endpoint);
    assert.equal(anon.status, 401);
    const initial = await req(endpoint, { headers: { cookie: userCookie } });
    const initialData = await initial.json();
    assert.equal(initial.status, 200, JSON.stringify(initialData));
    assert.equal(initialData.data.totalLessons, 4);
    assert.equal(initialData.data.completed.length, 0);
    const invalid = await post(endpoint, {
      lessonId: "fake-certified-course", completed: true
    }, userCookie);
    assert.equal(invalid.status, 422);
    const spoof = await post(endpoint, {
      lessonId: "panchang", completed: true, userId: adminId
    }, userCookie);
    assert.equal(spoof.status, 422);
    const completed = await post(endpoint, { lessonId: "panchang", completed: true }, userCookie);
    assert.equal(completed.status, 200, await completed.text());
    const saved = await prisma.learningProgress.findUniqueOrThrow({
      where: { userId_lessonId: { userId, lessonId: "panchang" } }
    });
    assert.ok(saved.completedAt instanceof Date);
    const isolated = await req(endpoint, { headers: { cookie: astroCookie } });
    const isolatedData = await isolated.json();
    assert.equal(isolated.status, 200);
    assert.equal(isolatedData.data.completed.length, 0);
    const duplicate = await post(endpoint, { lessonId: "panchang", completed: true }, userCookie);
    assert.equal(duplicate.status, 200, await duplicate.text());
    const count = await prisma.learningProgress.count({ where: { userId, lessonId: "panchang" } });
    assert.equal(count, 1, "replayed completion created duplicate records");
    const unset = await post(endpoint, { lessonId: "panchang", completed: false }, userCookie);
    assert.equal(unset.status, 200, await unset.text());
    const after = await req(endpoint, { headers: { cookie: userCookie } });
    const afterData = await after.json();
    assert.equal(after.status, 200);
    assert.equal(afterData.data.completed.length, 0);
  });

  await check("puja partner registry is staff-only and lists only independently reviewed entries", async () => {
    const endpoint = "/api/admin/puja-partners";
    const unauth = await req(endpoint);
    assert.equal(unauth.status, 404);
    const forbidden = await post(endpoint, {
      name: "Fixture Regional Temple", region: "India",
      traditions: ["ganesh-chaturthi-puja"], evidenceUrl: "https://example.org/registry/temple"
    }, userCookie);
    assert.equal(forbidden.status, 404);
    const created = await post(endpoint, {
      name: "Fixture Regional Temple", region: "Test India",
      traditions: ["ganesh-chaturthi-puja"], evidenceUrl: "https://example.org/registry/temple"
    }, adminCookie);
    const info = await created.json();
    assert.equal(created.status, 201, JSON.stringify(info));
    const partnerId = info.data.partner.id;
    assert.equal(info.data.partner.reviewStatus, "PENDING");
    try {
      const publicBefore = await req("/api/puja/partners");
      const beforeData = await publicBefore.json();
      assert.equal(publicBefore.status, 200);
      assert.ok(!beforeData.data.partners.some((x) => x.id === partnerId));
      const privateRequest = await post("/api/guidance-enquiries", {
        kind: "PUJA_ENQUIRY", topic: "SPIRITUAL_PRACTICE", partnerId,
        message: "Please share basic details about this regional ritual enquiry before booking."
      }, userCookie);
      assert.equal(privateRequest.status, 503, "Puja enquiries must stay paused even for unreviewed partners");
      const blockedReview = await post(endpoint, {
        partnerId, decision: "VERIFIED", expectedUpdatedAt: info.data.partner.updatedAt, note: "Users cannot verify providers."
      }, userCookie, "PATCH");
      assert.equal(blockedReview.status, 404);
      const reviewed = await post(endpoint, {
        partnerId, decision: "VERIFIED", expectedUpdatedAt: info.data.partner.updatedAt,
        note: "Disposable fixture: manual review only, not a real vendor."
      }, adminCookie, "PATCH");
      assert.equal(reviewed.status, 200, await reviewed.text());
      const publicAfter = await req("/api/puja/partners");
      const afterData = await publicAfter.json();
      assert.equal(publicAfter.status, 200);
      assert.ok(afterData.data.partners.some((x) => x.id === partnerId));
      assert.ok(!JSON.stringify(afterData).includes("evidenceUrl"), "private review evidence leaked");
      const loadedPartner = await prisma.pujaPartner.findUniqueOrThrow({ where: { id: partnerId } });
      const amended = await post(endpoint, {
        action: "UPDATE_DETAILS", partnerId, expectedUpdatedAt: loadedPartner.updatedAt.toISOString(),
        name: loadedPartner.name, region: "Amended fixture region", traditions: loadedPartner.traditions,
        evidenceUrl: loadedPartner.evidenceUrl, note: "Disposable fixture dossier amendment."
      }, adminCookie, "PATCH");
      const amendedData = await amended.json();
      assert.equal(amended.status, 200, JSON.stringify(amendedData));
      assert.equal(amendedData.data.partner.id, partnerId);
      assert.equal(amendedData.data.partner.reviewStatus, "PENDING");
      const staleReview = await post(endpoint, {
        partnerId, decision: "VERIFIED", expectedUpdatedAt: loadedPartner.updatedAt.toISOString(),
        note: "Old screen must not approve amended facts."
      }, adminCookie, "PATCH");
      assert.equal(staleReview.status, 409);
      const pausedPartners = await (await req("/api/puja/partners")).json();
      assert.ok(!pausedPartners.data.partners.some((x) => x.id === partnerId));
      const reviewedAgain = await post(endpoint, {
        partnerId, decision: "VERIFIED", expectedUpdatedAt: amendedData.data.partner.updatedAt,
        note: "Disposable fixture: independently reviewed amended facts."
      }, adminCookie, "PATCH");
      assert.equal(reviewedAgain.status, 200, await reviewedAgain.text());
      const staleAmendment = await post(endpoint, {
        action: "UPDATE_DETAILS", partnerId, expectedUpdatedAt: amendedData.data.partner.updatedAt,
        name: loadedPartner.name, region: "Stale fixture draft", traditions: loadedPartner.traditions,
        evidenceUrl: loadedPartner.evidenceUrl, note: "Old draft must not replace reviewed facts."
      }, adminCookie, "PATCH");
      assert.equal(staleAmendment.status, 409);
      const enquiry = await post("/api/guidance-enquiries", {
        kind: "PUJA_ENQUIRY", topic: "SPIRITUAL_PRACTICE", partnerId,
        message: "I am looking for the traditional meaning of a Ganesh Puja ceremony."
      }, userCookie);
      assert.equal(enquiry.status, 503, "New Puja enquiries remain paused even for verified partners");
      const suspended = await post(endpoint, {
        partnerId, decision: "SUSPENDED",
        expectedUpdatedAt: (await prisma.pujaPartner.findUniqueOrThrow({ where: { id: partnerId } })).updatedAt.toISOString(),
        note: "Disable the test partner from the public catalogue."
      }, adminCookie, "PATCH");
      assert.equal(suspended.status, 200, await suspended.text());
      const hidden = await req("/api/puja/partners");
      const hiddenData = await hidden.json();
      assert.ok(!hiddenData.data.partners.some((x) => x.id === partnerId));
    } finally {
      await prisma.pujaPartner.delete({ where: { id: partnerId } });
    }
  });

  await check("Shop enquiries remain live while Puja enquiries fail closed", async () => {
    const saved=[];
    try {
      const unauth=await post("/api/commerce/enquiries",{
        kind:"SHOP",itemId:"shri-yantra",quantity:1,
        message:"Can you confirm authenticity and delivery options?"
      });
      assert.equal(unauth.status,401);
      const forged=await post("/api/commerce/enquiries",{
        kind:"SHOP",itemId:"shri-yantra",quantity:1,amount:1,paymentStatus:"PAID",
        message:"Please reserve and deliver two yantras."
      },userCookie);
      assert.equal(forged.status,422);
      const shop=await post("/api/commerce/enquiries",{
        kind:"SHOP",itemId:"shri-yantra",quantity:2,
        message:"Please verify the actual physical item, stock and price."
      },userCookie);
      const data=await shop.json();
      assert.equal(shop.status,201,JSON.stringify(data));
      assert.equal(data.data.paymentRequired,false);
      assert.equal(data.data.orderCreated,false);
      saved.push(data.data.ticket.id);
      const ticket=await prisma.supportTicket.findUniqueOrThrow({where:{id:data.data.ticket.id}});
      assert.match(ticket.subject,/^\[SHOP ENQUIRY\]/);
      const calendar=await req("/api/puja/calendar");
      assert.equal(calendar.status,200);
      const first=(await calendar.json()).data.events[0];
      assert.ok(first?.id);
      for(const itemId of [first.id,"ritual:rudrabhishek","ritual:invented-paid-ritual"]) {
        const puja=await post("/api/commerce/enquiries",{
          kind:"PUJA",itemId,city:"Bhopal",
          message:"Please confirm availability when Puja services reopen."
        },userCookie);
        assert.equal(puja.status,503,"Puja Coming Soon must refuse new support enquiries");
      }
    } finally {
      await prisma.supportTicket.deleteMany({where:{id:{in:saved}}});
    }
  });

  await check("Puja owner price editor restricts roles and publishes only approved fees", async () => {
    const url="/api/admin/puja-offerings";
    const anonymous=await req(url);assert.equal(anonymous.status,403);
    const userDenied=await req(url,{headers:{cookie:userCookie}});assert.equal(userDenied.status,403);
    const baseline=await req(url,{headers:{cookie:adminCookie}});
    assert.equal(baseline.status,200,await baseline.text());
    const input={topicId:"rudrabhishek",pricePaise:199900,durationMinutes:90,available:true,note:"CI synthetic fee, not a genuine customer quote"};
    const invalid=await post(url,{...input,topicId:"invented-temple-ceremony"},adminCookie,"PUT");
    assert.equal(invalid.status,422);
    const missingFee=await post(url,{...input,pricePaise:null},adminCookie,"PUT");
    assert.equal(missingFee.status,422);
    try {
      const publish=await post(url,input,adminCookie,"PUT");
      assert.equal(publish.status,200,await publish.text());
      const updated=await req(url,{headers:{cookie:adminCookie}});
      const data=await updated.json();assert.equal(updated.status,200);
      assert.equal(data.data.offerings.find(o=>o.topicId==="rudrabhishek").pricePaise,199900);
      const detail=await req("/pujas/rudrabhishek");
      assert.ok([200,307,308].includes(detail.status));
      assert.doesNotMatch(await detail.text(),/₹1,999/);
      const directory=await req("/pujas");
      assert.equal(directory.status,200);
      const pausedHtml=await directory.text();
      assert.match(pausedHtml,/Coming Soon|जल्द आ रही हैं/);
      assert.doesNotMatch(pausedHtml,/₹1,999/);
      const stop=await post(url,{...input,available:false},adminCookie,"PUT");
      assert.equal(stop.status,200,await stop.text());
      const unpublished=await req("/pujas/rudrabhishek");
      assert.ok([200,307,308].includes(unpublished.status));
      assert.doesNotMatch(await unpublished.text(),/₹1,999/);
    } finally {
      // CI localhost database only, never production. Clean the synthetic offer record.
      await prisma.pujaOffering.deleteMany({where:{topicId:"rudrabhishek"}});
    }
  });

  await check("Shop catalogue admin-only persistence and public deactivation", async () => {
    const anon = await req("/api/admin/shop-catalogue");
    assert.equal(anon.status, 403);
    const userDenied = await req("/api/admin/shop-catalogue", { headers: { cookie: userCookie } });
    assert.equal(userDenied.status, 403);
    const initial = await req("/api/admin/shop-catalogue", { headers: { cookie: adminCookie } });
    const initialBody = await initial.json();
    assert.equal(initial.status, 200, JSON.stringify(initialBody));
    assert.equal(initialBody.data.version, 0);
    const original = initialBody.data.products;
    assert.ok(original.length > 2);
    const unlicensed = original.map((p) => p.id === original[0].id
      ? { ...p, imageUrl: "https://vendor.example.test/borrowed-photo.jpg" } : p);
    const refusedPhoto = await post("/api/admin/shop-catalogue",
      { expectedVersion: 0, products: unlicensed }, adminCookie, "PUT");
    assert.equal(refusedPhoto.status, 422, "Unlicensed third-party product photo was published");
    const target = original[0];
    const headingMarker = ">" + target.name.en + "</a></h2>"; // product heading now contains a linked detail-page title
    const beforePage = await req("/shop");
    assert.equal(beforePage.status, 200);
    assert.ok((await beforePage.text()).includes(headingMarker), "active product must render as a real Shop heading");
    const updated = original.map((p) => p.id === target.id ? { ...p, status: "inactive" } : p);
    const write = await post("/api/admin/shop-catalogue", { expectedVersion: 0, products: updated }, adminCookie, "PUT");
    const result = await write.json();
    assert.equal(write.status, 200, JSON.stringify(result));
    assert.equal(result.data.version, 1);
    const publicPage = await req("/shop");
    assert.equal(publicPage.status, 200);
    assert.ok(!(await publicPage.text()).includes(headingMarker), "deactivated product still rendered as a visible Shop heading");
    const adminRead = await req("/api/admin/shop-catalogue", { headers: { cookie: adminCookie } });
    const saved = await adminRead.json();
    assert.equal(saved.data.version, 1);
    assert.equal(saved.data.products.find((p) => p.id === target.id).status, "inactive");
    const race = await post("/api/admin/shop-catalogue", { expectedVersion: 0, products: original }, adminCookie, "PUT");
    assert.equal(race.status, 409, "concurrent stale edit must reject");
    const restore = await post("/api/admin/shop-catalogue", { expectedVersion: 1, products: original }, adminCookie, "PUT");
    assert.equal(restore.status, 200, await restore.text());
  });

  await check("real Shop order request, server-calculated subtotal, role gate and owner dispatch tracking", async () => {
    const catalogueUrl="/api/admin/shop-catalogue";
    const savedResponse=await req(catalogueUrl,{headers:{cookie:adminCookie}});
    const saved=(await savedResponse.json()).data;
    assert.equal(savedResponse.status,200);
    const sku=saved.products.find(p=>p.id==="shri-yantra");assert.ok(sku);
    const original=saved.products;
    const priced=original.map(p=>p.id===sku.id?{...p,unitPricePaise:129900}:p);
    let orderId;
    const extraOrderIds=[];
    try {
      const setPrice=await post(catalogueUrl,{expectedVersion:saved.version,products:priced},adminCookie,"PUT");
      assert.equal(setPrice.status,200,await setPrice.text());
      const input={items:[{productId:sku.id,quantity:2}],customerName:"QA Customer",
        customerPhone:"+91 9876543210",deliveryAddress:"House 40, Test Lane, Example Ward, Madhya Pradesh",
        deliveryCity:"Indore",deliveryState:"Madhya Pradesh",postalCode:"452001",customerNote:"Test only, no real shipment"};
      const anon=await post("/api/commerce/orders",input);assert.equal(anon.status,401);
      const forged=await post("/api/commerce/orders",{...input,paymentStatus:"PAID",amount:1},userCookie);
      assert.equal(forged.status,422);
      const checkoutIntent=randomUUID();
      assert.equal((await post("/api/commerce/orders",{...input,checkoutIntent:"invalid"},userCookie)).status,422);
      const attempts=await Promise.all([post("/api/commerce/orders",{...input,checkoutIntent},userCookie),post("/api/commerce/orders",{...input,checkoutIntent},userCookie)]);
      assert.deepEqual(attempts.map(r=>r.status).sort(),[201,409],"Concurrent checkout replay must create exactly one order");
      const created=attempts.find(r=>r.status===201),duplicate=attempts.find(r=>r.status===409);
      const body=await created.json();assert.equal(created.status,201,JSON.stringify(body));
      const replay=await duplicate.json();assert.equal(replay.details?.code,"ORDER_INTENT_ALREADY_USED");assert.equal(replay.details?.orderId,body.data.order.id);
      orderId=body.data.order.id;assert.equal(body.data.order.subtotalPaise,259800);
      assert.equal(body.data.order.deliveryCountry,"IN");assert.equal(body.data.order.shippingPaise,0);assert.equal(body.data.order.totalPaise,259800);
      assert.equal(body.data.order.paymentStatus,"UNPAID");
      assert.equal(body.data.charged,false);
      const changedReplay=await post("/api/commerce/orders",{...input,checkoutIntent,customerNote:"Changed test note"},userCookie);
      assert.equal(changedReplay.status,409);assert.equal((await changedReplay.json()).details?.orderId,orderId);
      assert.equal(await prisma.shopOrder.count({where:{userId,id:orderId}}),1);
      // Verify real persisted 24-hour quota using a disposable CI database.
      for(let n=0;n<4;n++){
        const extra=await post("/api/commerce/orders",{...input,checkoutIntent:randomUUID()},userCookie);
        assert.equal(extra.status,201,"Shop request "+(n+2)+" should fit quota");
        extraOrderIds.push((await extra.json()).data.order.id);
      }
      const overLimit=await post("/api/commerce/orders",{...input,checkoutIntent:randomUUID()},userCookie);
      assert.equal(overLimit.status,429,"Sixth Shop request must be denied without a write");
      const userOrders=await req("/api/commerce/orders",{headers:{cookie:userCookie}});
      assert.ok((await userOrders.json()).data.orders.some(o=>o.id===orderId));
      const adminRead=await req("/api/admin/shop-orders",{headers:{cookie:adminCookie}});
      const adminRows=(await adminRead.json()).data.orders;
      const row=adminRows.find(o=>o.id===orderId);assert.ok(row&&row.status==="REQUESTED");
      const patch={id:orderId,expectedVersion:row.version,status:"CONFIRMED",shippingPaise:0,taxPaise:0,
        trackingReference:null,fulfillmentEvidenceUrl:"https://example.org/qa-supplier-only-not-real",
        adminNote:"Disposable CI fixture only: source, stock, exact SKU and final dispatch proof are mocked."};
      const denied=await post("/api/admin/shop-orders",patch,userCookie,"PATCH");assert.equal(denied.status,403);
      const confirmed=await post("/api/admin/shop-orders",patch,adminCookie,"PATCH");
      const confirmedBody=await confirmed.json();assert.equal(confirmed.status,200,JSON.stringify(confirmedBody));
      assert.equal(confirmedBody.data.order.totalPaise,259800);
      assert.equal(confirmedBody.data.order.paymentStatus,"UNPAID");
      const stale=await post("/api/admin/shop-orders",patch,adminCookie,"PATCH");assert.equal(stale.status,409);
      const dispatchWithoutTracking=await post("/api/admin/shop-orders",
        {...patch,expectedVersion:2,status:"DISPATCHED"},adminCookie,"PATCH");
      assert.equal(dispatchWithoutTracking.status,422);
    } finally {
      if(orderId||extraOrderIds.length)await prisma.shopOrder.deleteMany({where:{id:{in:[...(orderId?[orderId]:[]),...extraOrderIds]}}});
      const stateRes=await req(catalogueUrl,{headers:{cookie:adminCookie}});
      const state=(await stateRes.json()).data;
      const reset=await post(catalogueUrl,{expectedVersion:state.version,products:original},adminCookie,"PUT");
      assert.equal(reset.status,200,await reset.text());
    }
  });

  await check("International shipping quote, approved rates, stale amount and outstanding payment safety", async () => {
    const catalogueUrl="/api/admin/shop-catalogue",rateUrl="/api/admin/shop-shipping",quoteUrl="/api/commerce/shipping-quote",orderUrl="/api/commerce/orders";
    const savedRes=await req(catalogueUrl,{headers:{cookie:adminCookie}});assert.equal(savedRes.status,200);
    const saved=(await savedRes.json()).data,sku=saved.products.find(p=>p.id==="shri-yantra");assert.ok(sku);
    const original=saved.products,orders=[],rates=[],payments=[];
    const terms="shop-international-shipping-2026-11-24-v1";
    try{
      const price=await post(catalogueUrl,{expectedVersion:saved.version,products:original.map(p=>p.id===sku.id?{...p,unitPricePaise:129900}:p)},adminCookie,"PUT");assert.equal(price.status,200,await price.text());
      const items=[{productId:sku.id,quantity:2}],destination={items,country:"US",postalCode:"10001"};
      const payload={items,expectedSubtotalPaise:259800,customerName:"QA Customer",customerPhone:"+1 212 555 0100",deliveryAddress:"100 Test Avenue, synthetic address",deliveryCity:"New York",deliveryState:"NY",deliveryCountry:"US",postalCode:"10001",customerNote:"CI only, no real shipment",shippingTermsVersion:terms};
      assert.equal((await post(quoteUrl,destination)).status,401);
      assert.equal((await post(quoteUrl,{...destination,postalCode:"452001"},userCookie)).status,422);
      assert.equal((await post(quoteUrl,{...destination,country:"XX"},userCookie)).status,422);
      const initial=await post(quoteUrl,destination,userCookie);assert.equal(initial.status,200);const unquoted=(await initial.json()).data;
      assert.equal(unquoted.kind,"QUOTE_REQUIRED");assert.equal(unquoted.totalPaise,null);
      assert.equal((await post(orderUrl,{...payload,expectedShippingQuoteKey:unquoted.quoteKey,shippingTermsVersion:undefined},userCookie)).status,422);
      assert.equal((await post(orderUrl,{...payload,expectedShippingQuoteKey:"0".repeat(64)},userCookie)).status,409);
      const created=await post(orderUrl,{...payload,expectedShippingQuoteKey:unquoted.quoteKey},userCookie);assert.equal(created.status,201,await created.clone().text());const request=(await created.json()).data;
      orders.push(request.order.id);
      assert.equal(request.order.deliveryCountry,"US");assert.equal(request.order.status,"REQUESTED");assert.equal(request.order.totalPaise,null);assert.equal(request.order.shippingPaise,null);assert.equal(request.onlineCheckoutAvailable,false);assert.equal(request.charged,false);
      const patch={id:request.order.id,expectedVersion:request.order.version,status:"CONFIRMED",shippingPaise:180000,taxPaise:4000,trackingReference:null,fulfillmentEvidenceUrl:null,adminNote:"CI fixture only"};
      assert.equal((await post("/api/admin/shop-orders",patch,adminCookie,"PATCH")).status,422);
      const manualQuote={carrier:"CI synthetic carrier",evidenceReference:"Synthetic CI reference; not an actual tariff",expiresAt:new Date(Date.now()+86400000).toISOString(),dutiesMode:"RECIPIENT_MAY_PAY",confirmed:true};
      const confirm=await post("/api/admin/shop-orders",{...patch,manualQuote},adminCookie,"PATCH");assert.equal(confirm.status,200,await confirm.clone().text());const confirmed=(await confirm.json()).data.order;
      assert.equal(confirmed.totalPaise,443800);assert.equal(confirmed.shippingQuote.kind,"MANUAL_QUOTE");assert.equal(confirmed.shippingQuote.country,"US");
      // A synthetic PENDING ledger reservation in a disposable database; no merchant call.
      const fixturePayment=await prisma.payment.create({data:{userId,provider:"RAZORPAY",purpose:"SHOP_ORDER",status:"PENDING",amount:4438,currency:"INR",metadata:{shopOrderId:confirmed.id}}});
      payments.push(fixturePayment.id);
      assert.equal((await post("/api/admin/shop-orders",{...patch,expectedVersion:confirmed.version,shippingPaise:190000,manualQuote},adminCookie,"PATCH")).status,409);
      assert.equal((await post("/api/admin/shop-orders",{...patch,expectedVersion:confirmed.version,status:"CANCELED",shippingPaise:180000},adminCookie,"PATCH")).status,409);
      const rate={expectedVersion:0,country:"US",productId:sku.id,postalPrefix:"100",shippingPaisePerUnit:90000,taxPaisePerUnit:2000,maxQuantity:3,carrier:"CI synthetic carrier",evidenceReference:"CI synthetic evidence only",dutiesMode:"RECIPIENT_MAY_PAY",expiresAt:new Date(Date.now()+86400000).toISOString(),active:true,confirmed:true};
      assert.equal((await post(rateUrl,rate,userCookie,"PUT")).status,403);
      assert.equal((await post(rateUrl,{...rate,confirmed:false},adminCookie,"PUT")).status,422);
      const published=await post(rateUrl,rate,adminCookie,"PUT");assert.equal(published.status,200,await published.clone().text());const savedRate=(await published.json()).data.rate;rates.push(savedRate.id);
      const quote=await post(quoteUrl,destination,userCookie);assert.equal(quote.status,200);const calculated=(await quote.json()).data;
      assert.equal(calculated.kind,"PUBLISHED_RATE");assert.equal(calculated.shippingPaise,180000);assert.equal(calculated.taxPaise,4000);assert.equal(calculated.totalPaise,443800);
      const outside=await post(quoteUrl,{...destination,postalCode:"90210"},userCookie);assert.equal((await outside.json()).data.totalPaise,null);
      const excessive=await post(quoteUrl,{...destination,items:[{productId:sku.id,quantity:4}]},userCookie);assert.equal((await excessive.json()).data.totalPaise,null);
      const rateChange=await post(rateUrl,{...rate,id:savedRate.id,expectedVersion:savedRate.version,shippingPaisePerUnit:100000},adminCookie,"PUT");assert.equal(rateChange.status,200,await rateChange.clone().text());
      assert.equal((await post(orderUrl,{...payload,expectedShippingQuoteKey:calculated.quoteKey},userCookie)).status,409);
      const currentQuote=(await (await post(quoteUrl,destination,userCookie)).json()).data;assert.equal(currentQuote.totalPaise,463800);
      const priced=await post(orderUrl,{...payload,expectedShippingQuoteKey:currentQuote.quoteKey},userCookie);assert.equal(priced.status,201,await priced.clone().text());const pricedOrder=(await priced.json()).data.order;orders.push(pricedOrder.id);
      assert.equal(pricedOrder.totalPaise,463800);assert.equal(pricedOrder.shippingQuote.kind,"PUBLISHED_RATE");
      const persisted=await prisma.shopOrder.findUniqueOrThrow({where:{id:pricedOrder.id}});assert.equal(persisted.deliveryCountry,"US");assert.equal(persisted.shippingPaise,200000);assert.equal(persisted.paymentStatus,"UNPAID");
      assert.equal(await prisma.payment.count({where:{userId,purpose:"SHOP_ORDER",metadata:{path:["shopOrderId"],equals:pricedOrder.id}}}),0);
    }finally{
      if(payments.length)await prisma.payment.deleteMany({where:{id:{in:payments}}});
      if(orders.length)await prisma.shopOrder.deleteMany({where:{id:{in:orders}}});
      if(rates.length)await prisma.shopShippingRate.deleteMany({where:{id:{in:rates}}});
      const state=(await (await req(catalogueUrl,{headers:{cookie:adminCookie}})).json()).data;
      const reset=await post(catalogueUrl,{expectedVersion:state.version,products:original},adminCookie,"PUT");assert.equal(reset.status,200,await reset.text());
    }
  });

  await check("Puja Coming Soon rejects new booking writes and preserves private history", async () => {
    const request={
      topicId:"rudrabhishek",
      preferredDate:new Date(Date.now()+5*86400000).toISOString().slice(0,10),
      city:"Indore",devoteeName:"QA Devotee",gotra:null,
      sankalpNote:"A synthetic CI-only request which must not create any booking.",
      customerPhone:"+91 9876543210"
    };
    const before=await prisma.pujaBookingRequest.count();
    for(const cookie of [undefined,userCookie,adminCookie]){
      const result=await post("/api/puja/bookings",request,cookie);
      assert.equal(result.status,503,"Puja booking POST must never create new rows");
    }
    const injected=await post("/api/puja/bookings",{...request,paymentStatus:"PAID"},userCookie);
    assert.equal(injected.status,503);
    const after=await prisma.pujaBookingRequest.count();
    assert.equal(after,before,"Puja Coming Soon wrote new bookings");
    const history=await req("/api/puja/bookings",{headers:{cookie:userCookie}});
    assert.equal(history.status,200,await history.text());
    const admin=await req("/api/admin/puja-bookings",{headers:{cookie:adminCookie}});
    assert.equal(admin.status,200,await admin.text());
    for(const path of ["/pujas","/puja-booking?item=rudrabhishek","/pujas/rudrabhishek"]){
      const page=await req(path);
      assert.ok([200,307,308].includes(page.status),"Puja public route unavailable: "+path);
    }
  });

  await check("gateway-priced report catalogue rejects manual admin price overrides", async () => {
    const endpoint="/api/admin/manual-report-offerings";
    assert.equal((await req(endpoint)).status,403);
    assert.equal((await req(endpoint,{headers:{cookie:userCookie}})).status,403);
    const attempt={reportSlug:"love-report",pricePaise:159900,available:true,deliveryDays:5,
      note:"Synthetic override must never replace canonical merchant charge"};
    // All 15 published report types now have canonical gateway prices; the
    // legacy manual editor must not override any of them, even for admins.
    for(const slug of ["premium-kundli","love-report","baby-name-report","sade-sati-report","fortune-report"]){
      const blocked=await post(endpoint,{...attempt,reportSlug:slug},adminCookie,"PUT");
      assert.equal(blocked.status,422,"Manual editor unexpectedly repriced "+slug+": "+await blocked.text());
    }
    const missing=await post(endpoint,{...attempt,pricePaise:null},adminCookie,"PUT");
    assert.equal(missing.status,422);
    const reportPage=await req("/reports");
    assert.equal(reportPage.status,200);
    const html=await reportPage.text();
    assert.match(html,/INR 499/);
    assert.doesNotMatch(html,/₹1,599/);
    const unauthorizedOffer=await prisma.manualReportOffering.findFirst({where:{reportSlug:"love-report"}});
    assert.equal(unauthorizedOffer,null,"Admin price override must never persist");
  });

  await check("unpaid paid-report request blocks PDF generation and email delivery", async () => {
    const report = await prisma.reportRequest.create({ data: {
      userId, planType: "PREMIUM", paymentStatus: "PENDING", status: "PENDING_REVIEW",
      reportSlug: "premium-kundli", deliveryEmail: email, fullName: "QA User",
      dateOfBirth: "1990-01-15", timeOfBirth: "10:30", birthPlace: "Delhi",
      latitude: 28.6139, longitude: 77.209, timezone: 5.5, language: "en"
    }});
    reportId = report.id;
    const pdf = await post("/api/admin/report-requests/" + reportId + "/generate-pdf", {}, adminCookie);
    assert.equal(pdf.status, 409, await pdf.text());
    const delivery = await post("/api/admin/report-requests/" + reportId + "/deliver", {}, adminCookie);
    assert.equal(delivery.status, 409, await delivery.text());
  });
  await check("synthetic paid-state fixture requires explicit admin review, then creates owner-only PDF", async () => {
    // Disposable QA database only. This update is not a real merchant payment
    // and has no effect on production payment records.
    await prisma.reportRequest.update({ where: { id: reportId }, data: { paymentStatus: "PAID" } });
    const providerId="pay_QA"+unique.replace(/[^a-zA-Z0-9]/g,"");
    reportProviderPaymentId=providerId;
    const payment=await prisma.payment.create({data:{userId,provider:"RAZORPAY",purpose:"KUNDLI_REPORT",status:"PAID",amount:799,currency:"INR",providerOrderId:"order_QA"+unique.replace(/[^a-zA-Z0-9]/g,""),providerPaymentId:providerId,metadata:{reportId:"kundli-pro"}}});
    reportPaymentId=payment.id;
    await prisma.reportRequest.update({where:{id:reportId},data:{paymentId:payment.id}});
    const endpoint="/api/admin/report-requests";
    const generate="/api/admin/report-requests/" + reportId + "/generate-pdf";
    const withoutReview=await post(generate,{},adminCookie);
    assert.equal(withoutReview.status,409,"Unreviewed paid report must not generate");
    const inProgress=await post(endpoint,{id:reportId,status:"IN_PROGRESS",adminNotes:"Review pending"},adminCookie,"PATCH");
    assert.equal(inProgress.status,200,await inProgress.text());
    const unapproved=await post(endpoint,{id:reportId,status:"READY_FOR_GENERATION",
      adminNotes:"Synthetic QA review note describing chart limitations and confirmed birth inputs.",
      reviewConfirmed:false},adminCookie,"PATCH");
    assert.equal(unapproved.status,422,"Unapproved chart must not enter generation");
    const reviewed=await post(endpoint,{id:reportId,status:"READY_FOR_GENERATION",
      adminNotes:"Reviewed the synthetic birth date, time, location, coordinates and calculation limitations; internal QA only.",
      reviewConfirmed:true},adminCookie,"PATCH");
    assert.equal(reviewed.status,200,await reviewed.text());
    await prisma.reportRequest.update({where:{id:reportId},data:{paymentId:null}});
    const orphan=await post(generate,{},adminCookie);
    assert.equal(orphan.status,409,"Stale request PAID without payment must not generate");
    await prisma.reportRequest.update({where:{id:reportId},data:{paymentId:reportPaymentId}});
    const pdf = await post(generate, {}, adminCookie);
    const result = await pdf.json();
    assert.equal(pdf.status, 200, JSON.stringify(result).slice(0, 600));
    assert.ok(result.data.byteLength > 500, "PDF bytes unexpectedly small");
    const row = await prisma.reportRequest.findUniqueOrThrow({ where: { id: reportId } });
    assert.ok(row.generatedPdfSize > 500 && row.generatedPdfChecksum);
    const reGenerate=await post(generate,{},adminCookie);
    assert.equal(reGenerate.status,409,"Regeneration must not overwrite stored report bytes");
    const unchanged=await prisma.reportRequest.findUniqueOrThrow({where:{id:reportId}});
    assert.equal(unchanged.generatedPdfChecksum,row.generatedPdfChecksum);
    const owned = await req("/api/report-requests/" + reportId + "/download", { headers: { cookie: userCookie } });
    assert.equal(owned.status, 200, "owner PDF unavailable");
    assert.equal(owned.headers.get("content-type"), "application/pdf");
    const magic = Buffer.from(await owned.arrayBuffer()).subarray(0, 5).toString("ascii");
    assert.equal(magic, "%PDF-");
    const anon = await req("/api/report-requests/" + reportId + "/download");
    assert.equal(anon.status, 401);
    const download=()=>req("/api/report-requests/"+reportId+"/download",{headers:{cookie:userCookie}});
    await prisma.payment.update({where:{id:reportPaymentId},data:{status:"REFUNDED"}});
    assert.equal((await download()).status,403,"Current refunded payment denies stale request PAID");
    await prisma.payment.update({where:{id:reportPaymentId},data:{status:"PAID"}});
    await prisma.reportRequest.update({where:{id:reportId},data:{paymentId:null}});
    assert.equal((await download()).status,403,"Missing linked payment denies download");
    await prisma.reportRequest.update({where:{id:reportId},data:{paymentId:reportPaymentId}});
    await prisma.payment.update({where:{id:reportPaymentId},data:{metadata:{reportId:"career-report"}}});
    assert.equal((await download()).status,403,"Different paid product denies download");
    await prisma.payment.update({where:{id:reportPaymentId},data:{metadata:{reportId:"kundli-pro"}}});
    await prisma.reportRequest.update({where:{id:reportId},data:{generatedPdfChecksum:"invalid-checksum"}});
    assert.equal((await download()).status,503,"Malformed declared checksum must deny download");
    await prisma.reportRequest.update({where:{id:reportId},data:{generatedPdfChecksum:row.generatedPdfChecksum}});
    const refundReceipt=await prisma.auditLog.create({data:{id:"razorpay-refund:rfnd_QA"+unique.replace(/[^a-zA-Z0-9]/g,""),action:"payment.razorpay_refund_processed_receipt",targetType:"RazorpayPayment",targetId:reportProviderPaymentId,metadata:{amountPaise:100}}});
    assert.equal((await download()).status,403,"Durable refund receipt denies access before payment reconciliation");
    assert.equal((await post("/api/admin/report-requests/"+reportId+"/deliver",{},adminCookie)).status,409,"Refund receipt blocks new delivery");
    await prisma.auditLog.delete({where:{id:refundReceipt.id}});
    assert.equal((await download()).status,200,"Valid linked purchase still downloads");
    console.log("REPORT_ENTITLEMENT_HTTP=PASS;ORPHAN_REFUNDED_WRONG_PRODUCT_RECEIPT_AND_CORRUPT_CHECKSUM_DENIED");
  });

  await check("manual delivery preserves specialist inputs and generates the selected couple report",async()=>{
    // Entirely synthetic local purchase fixture; never calls Razorpay or email.
    assert.notEqual(process.env.AUTO_REPORT_DELIVERY_ENABLED,"true");
    const payment=await prisma.payment.create({data:{userId,provider:"RAZORPAY",purpose:"MATCH_REPORT",status:"PAID",amount:699,currency:"INR",providerOrderId:"order_QAcouple"+unique.replace(/[^a-zA-Z0-9]/g,""),providerPaymentId:"pay_QAcouple"+unique.replace(/[^a-zA-Z0-9]/g,""),metadata:{reportId:"marriage-report"}}});
    let requestId;
    try{
      const partner={name:"Synthetic Partner",gender:"male",dateOfBirth:"1991-11-23",timeOfBirth:"17:20",birthPlace:"Mumbai, India",latitude:19.076,longitude:72.8777,timezone:5.5};
      const details={orderId:payment.id,planType:"PREMIUM",reportSlug:"couple-kundli",deliveryEmail:email,fullName:"Synthetic Primary",gender:"female",dateOfBirth:"1992-05-18",timeOfBirth:"08:15",birthPlace:"Delhi, India",latitude:28.6139,longitude:77.209,timezone:5.5,concern:"Synthetic relationship discussion only.",language:"en",automaticDetails:{confirmed:true,partner,partnerPermission:true}};
      const denied=await post("/api/report-requests",{...details,automaticDetails:{confirmed:true,partner,partnerPermission:false}},userCookie);
      assert.equal(denied.status,422,"Missing partner consent must not create a reviewed order");
      assert.equal(await prisma.reportRequest.count({where:{paymentId:payment.id}}),0);
      const created=await post("/api/report-requests",details,userCookie);
      const result=await created.json();assert.equal(created.status,200,JSON.stringify(result).slice(0,400));
      assert.equal(result.data.automaticQueued,false,"Manual delivery must not be activated by specialist input");
      requestId=result.data.reportRequest.id;
      const stored=await prisma.reportRequest.findUniqueOrThrow({where:{id:requestId}});
      assert.equal(stored.deliveryStatus,"not_ready");
      const envelope=JSON.parse(stored.concern);
      assert.equal(envelope.extra.partner.name,partner.name);
      assert.equal(envelope.extra.partnerPermission,true);
      const replay=await post("/api/report-requests",details,userCookie);
      assert.equal(replay.status,200);
      assert.equal((await replay.json()).data.reportRequest.id,requestId);
      const endpoint="/api/admin/report-requests";
      const reviewNote="Reviewed both synthetic subjects, permission and the selected matching-report limitations in isolated QA.";
      assert.equal((await post(endpoint,{id:requestId,status:"IN_PROGRESS",adminNotes:reviewNote},adminCookie,"PATCH")).status,200);
      assert.equal((await post(endpoint,{id:requestId,status:"READY_FOR_GENERATION",adminNotes:reviewNote,reviewConfirmed:true},adminCookie,"PATCH")).status,200);
      const generated=await post("/api/admin/report-requests/"+requestId+"/generate-pdf",{},adminCookie);
      assert.equal(generated.status,200,await generated.text());
      const response=await req("/api/report-requests/"+requestId+"/download",{headers:{cookie:userCookie}});
      assert.equal(response.status,200);
      const {PDFDocument}=await import("pdf-lib");
      const pdf=await PDFDocument.load(await response.arrayBuffer());
      assert.match(pdf.getTitle(),/Couple Kundli/);
      assert.ok(pdf.getPageCount()>=4);
      assert.equal((await req("/api/report-requests/"+requestId+"/download",{headers:{cookie:astroCookie}})).status,403);
      console.log("MANUAL_SPECIALTY_REPORT_HTTP=PASS;VALIDATED_PARTNER_CONSENT;PERSISTED_SPECIALIST_INPUT;REVIEWED_MATCHING_PDF;OWNER_ONLY;AUTOMATION_DISABLED");
    }finally{
      if(requestId){
        await prisma.auditLog.deleteMany({where:{targetId:requestId}});
        await prisma.reportRequest.delete({where:{id:requestId}});
      }
      await prisma.payment.delete({where:{id:payment.id}});
    }
  });

} finally {
  try {
    if (adminId) await prisma.adminActionLog.deleteMany({ where: { adminId } });
    if (reportId) {
      await prisma.auditLog.deleteMany({ where: { targetId: reportId } });
      await prisma.reportRequest.delete({ where: { id: reportId } }).catch(() => {});
    }
    if(reportProviderPaymentId)await prisma.auditLog.deleteMany({where:{targetId:reportProviderPaymentId,targetType:"RazorpayPayment"}});
    for (const id of usersToClean) await prisma.user.delete({ where: { id } }).catch(() => {});
  } finally { await prisma.$disconnect(); }
}
console.log("NAKSHARIX_AUTH_ROLE_E2E=" + passed + "/" + (passed + failed) + "_PASS;FAILED=" + failed);
if (failed) process.exit(1);
