import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isTransientDatabaseError, retryTransientDatabaseRead, neonRuntimeDatabaseUrl } from "../lib/db-transient.ts";

const read = (path) => readFileSync(path, "utf8");
for (const code of ["P1001", "P1002", "P1008", "P1017"]) {
  assert.equal(isTransientDatabaseError({ code }), true, "READ_OUTAGE_CODE_" + code);
}
assert.equal(isTransientDatabaseError({ errorCode: "P1001" }), true, "INITIALIZATION_ERROR_CODE");
assert.equal(isTransientDatabaseError({
  name: "PrismaClientInitializationError",
  message: "Can't reach database server at pooler.invalid:5432"
}), true, "INITIALIZATION_ERROR_MESSAGE");
for (const code of ["P2021", "P2002", "P2025"]) {
  assert.equal(isTransientDatabaseError({ code }), false, "NONTRANSIENT_" + code);
}
assert.equal(isTransientDatabaseError(new Error("Unrelated application bug")), false, "APP_BUG_NOT_SUPPRESSED");

assert.equal(isTransientDatabaseError({
  name: "PrismaClientUnknownRequestError",
  message: "Error querying the database: Error { kind: Closed, cause: None }"
}), true, "NEON_CLOSED_SOCKET_RETRY");
assert.equal(isTransientDatabaseError({
  name: "PrismaClientUnknownRequestError",
  message: "Unique constraint failed"
}), false, "UNRELATED_PRISMA_ERROR_NOT_RETRIED");
assert.equal(isTransientDatabaseError(new Error("kind: Closed")), false, "NON_PRISMA_EXCEPTION_NOT_RETRIED");
assert.ok(read("lib/reports/manual-offerings.ts").includes("retryTransientDatabaseRead") &&
  read("lib/reports/manual-offerings.ts").includes("if(isTransientDatabaseError(e))return {}"),
  "MANUAL_REPORT_PUBLIC_PRICE_FAILS_CLOSED");
assert.ok(read("auth.ts").includes("retryTransientDatabaseRead(() => prisma.user.findUnique"),
  "AUTH_ROLE_LOOKUP_RETRIES_READ_ONLY");
assert.ok(read("app/api/health/route.ts").includes("retryTransientDatabaseRead(() => prisma.$queryRaw"),
  "HEALTH_CHECK_RETRIES_READ_ONLY");
let attempts = 0;
assert.equal(await retryTransientDatabaseRead(async () => {
  attempts += 1;
  if (attempts === 1) throw { code: "P1001" };
  return "published-data";
}), "published-data", "ONE_READ_RETRY_MUST_RECOVER");
assert.equal(attempts, 2, "ONLY_ONE_READ_RETRY");
attempts = 0;
await assert.rejects(() => retryTransientDatabaseRead(async () => {
  attempts += 1;
  throw new Error("Application error");
}), /Application error/);
assert.equal(attempts, 1, "NEVER_RETRY_UNRELATED_ERRORS");

const sample = neonRuntimeDatabaseUrl("postgresql://test:dummy@ep-test-pooler.c-8.us-east-1.aws.neon.tech/neondb?sslmode=require");
assert.ok(sample, "NEON_URL_EXPECTED");
const parsed = new URL(sample);
assert.equal(parsed.searchParams.get("connect_timeout"), "15", "NEON_CONNECT_TIMEOUT");
assert.equal(parsed.searchParams.get("pool_timeout"), "15", "NEON_POOL_TIMEOUT");
assert.equal(parsed.searchParams.get("sslmode"), "require", "NEON_SSL_PRESERVED");
const operator = new URL(neonRuntimeDatabaseUrl("postgresql://test:dummy@ep-test-pooler.c-8.us-east-1.aws.neon.tech/neondb?connect_timeout=23&pool_timeout=24"));
assert.equal(operator.searchParams.get("connect_timeout"), "23", "OPERATOR_CONNECT_TIMEOUT_PRESERVED");
assert.equal(operator.searchParams.get("pool_timeout"), "24", "OPERATOR_POOL_TIMEOUT_PRESERVED");
assert.equal(neonRuntimeDatabaseUrl("postgresql://test:dummy@db.example.com/test"), undefined, "DO_NOT_REWRITE_NON_NEON_DB");
assert.equal(neonRuntimeDatabaseUrl("invalid-url"), undefined, "INVALID_URL_FAIL_CLOSED");
assert.ok(read("lib/db.ts").includes("datasourceUrl: neonDatasourceUrl"), "NEON_TIMEOUT_NOT_WIRED");
const api = read("lib/api.ts");
assert.ok(api.includes("if (isTransientDatabaseError(error))") &&
  api.includes('return fail("Service temporarily unavailable. Check your order or payment history before trying again.", 503)'),
  "TRANSIENT_DATABASE_API_MUST_RESPOND_503_WITH_NO_FALSE_PAYMENT_CLAIM");
const shopStore = read("lib/shop/catalogue-store.ts");
const pujaStore = read("lib/puja/offerings.ts");
assert.ok(shopStore.includes("retryTransientDatabaseRead") &&
  shopStore.includes("if (isTransientDatabaseError(error))") &&
  shopStore.includes("products: [], version: 0, storageReady: false"),
  "SHOP_MUST_NOT_EXPOSE_STALE_PRICES_ON_CONNECTION_LOSS");
assert.ok(pujaStore.includes("retryTransientDatabaseRead") &&
  pujaStore.includes("if(isTransientDatabaseError(error))return {};"),
  "PUJA_MUST_NOT_PUBLISH_UNVERIFIED_PRICES_ON_CONNECTION_LOSS");
assert.ok(read("app/page.tsx").includes("if (shop.storageReady) for (const product"),
  "HOME_MUST_NOT_EXPOSE_SEED_PRICES_WHEN_STORAGE_UNAVAILABLE");
assert.ok(read("app/cart/page.tsx").includes("catalogue.storageReady&&") &&
  read("app/cart/page.tsx").includes("Checkout temporarily unavailable"),
  "CART_CHECKOUT_MUST_FAIL_CLOSED");
const storefrontCopy = read("lib/shop/storefront-copy.ts");
for (const [page,heading,note] of [
  ["app/shop/page.tsx","shopOutage","shopOutageNote"],
  ["app/shop/[slug]/page.tsx","detailOutage","detailOutageNote"]
]) {
  const source=read(page);
  const branch=source.split("if (!catalogue.storageReady) return")[1]?.split("</div>;")[0]??"";
  assert.ok(branch.includes('role="alert"') && branch.includes("{copy."+heading+"}") &&
    branch.includes("{copy."+note+"}") && !branch.includes("AddToCartButton") &&
    storefrontCopy.includes('"'+heading+'"') && storefrontCopy.includes('"'+note+'"'),
    "PUBLIC_SHOP_OUTAGE_PAGE_" + page);
}
assert.ok(storefrontCopy.includes("Shop temporarily unavailable") &&
  storefrontCopy.includes("Product details temporarily unavailable") &&
  storefrontCopy.includes("Ordering and checkout are paused for your protection") &&
  storefrontCopy.includes("No order or payment will be taken until the catalogue is available."),
  "LOCALIZED_SHOP_OUTAGE_MUST_KEEP_FAIL_CLOSED_DISCLOSURE");
const product = read("app/shop/[slug]/page.tsx");
assert.ok(product.includes("copy.secureDetails") && product.includes("copy.checkoutNote") &&
  storefrontCopy.includes("Product details and secure checkout") &&
  storefrontCopy.includes("pay securely with Razorpay") &&
  product.includes("orderable?<") && product.includes("<AddToCartButton"),
  "PRODUCT_DETAIL_CHECKOUT_MESSAGING");
assert.ok(!product.includes("No automatic online checkout is active") &&
  !product.includes("Your order is an unpaid request"),
  "STALE_PRODUCT_DETAIL_PAYMENT_COPY");
const directory = read("components/puja/puja-services-directory.tsx");
assert.ok(directory.includes("₹1,100 platform coordination fee • No upfront payment • Subject to Pandit availability") &&
  directory.includes("Puja prices and online bookings are currently unavailable.") &&
  directory.includes("Boolean(offerings[p.id])") &&
  directory.includes("Request preferred date"),
  "PUJA_DIRECTORY_BOOKING_AND_OUTAGE_TRUTH");
assert.ok(directory.includes("Pandit availability, individual dates, service mode, materials and any additional costs require direct confirmation before payment.") &&
  !directory.includes("Book Now <ArrowRight"),
  "PUJA_DIRECTORY_MUST_NOT_COLLECT_PRECONFIRMATION_PAYMENT");
assert.ok(!read("app/pujas/page.tsx").includes("Request a private review; priest availability"),
  "PUJA_META_STALE");
const intake = read("lib/puja/request-readiness.ts");
assert.ok(intake.includes("prisma.pujaBookingRequest.findFirst") && intake.includes("catch { return closed; }") && intake.includes("PUJA_PLATFORM_FEE_PAISE") && !read("app/api/payments/razorpay/order/route.ts").includes("getPujaRequestState"),"UNPAID_REQUEST_FEE_DISCLOSURE_MUST_NOT_AUTHORIZE_PAYMENT_OR_HIDE_STORAGE_FAILURE");
console.log("PUBLIC_COMMERCE_RESILIENCE_QA=PASS;TRANSIENT_RETRY=READ_ONLY;STALE_PRICE_CHARGE=DISABLED;PUBLIC_COPY=ALIGNED");
