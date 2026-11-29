import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Script} from "node:vm";
const read=(path)=>readFileSync(path,"utf8");
const workflow=read(".github/workflows/production-acceptance.yml");
const readiness=read("app/api/ops/readiness/route.ts");
const e2e=read("tests/e2e/release.spec.ts");
const shop=read("components/shop-coming-soon-content.tsx");
const order=read("app/api/commerce/orders/route.ts");
assert.ok(workflow.includes("workflow_dispatch:")&&!workflow.includes("branches: [complete-production-polish]"),
  "PRODUCTION_ACCEPTANCE_MUST_NOT_RUN_AUTOMATICALLY_BEFORE_DEPLOY_PERMISSION");
assert.ok(workflow.includes("EXPECTED_SHA: ${{ github.sha }}")&&
 workflow.includes("Wait for the exact release deployment")&&
 workflow.includes("if (!actual || actual !== expected) process.exit(1);"),"PRODUCTION_EXACT_SHA_GATE_REMOVED");
const releaseStep=workflow.match(/- name: Wait for the exact release deployment[\s\S]*?(?=\n      - name:)/)?.[0];
const releaseCode=releaseStep?.match(/node -e '([\s\S]*?)\n              '/)?.[1];
assert.ok(releaseCode,"PRODUCTION_RELEASE_CHECKER_MISSING");
const releaseProgram=new Script(releaseCode,{filename:"production-acceptance-release-checker"});
const expectedSha="73b8e6a034586bfa8413741cd0cc801de25ea48b";
const approvedRelease={commitSha:expectedSha,branch:"complete-production-polish",environment:"production"};
const checkReleaseBody=(data)=>releaseProgram.runInNewContext({
 require(name){
  assert.equal(name,"fs");
  return {readFileSync(path,encoding){
   assert.equal(path,"production-evidence/release.json");
   assert.equal(encoding,"utf8");
   return JSON.stringify({data});
  }};
 },
 process:{env:{EXPECTED_SHA:expectedSha},exit(code){assert.equal(code,1);throw new Error("RELEASE_SHA_REJECTED");}}
},{timeout:1000});
assert.doesNotThrow(()=>checkReleaseBody(approvedRelease),"APPROVED_PRODUCTION_RELEASE_REJECTED");
let rejectedReleaseIdentities=0;
for(const [change,error] of [
 [data=>{data.commitSha="0".repeat(40);},/RELEASE_SHA_REJECTED/],
 [data=>{delete data.commitSha;},/RELEASE_SHA_REJECTED/],
 [data=>{data.branch="unapproved-preview-branch";},/Release branch/],
 [data=>{delete data.branch;},/Release branch/],
 [data=>{data.environment="preview";},/Release environment/],
 [data=>{delete data.environment;},/Release environment/],
 [data=>{data.environment="development";},/Release environment/]
]){
 const data=structuredClone(approvedRelease);
 change(data);
 assert.throws(()=>checkReleaseBody(data),error,"UNAPPROVED_RELEASE_IDENTITY_ACCEPTED");
 rejectedReleaseIdentities++;
}
const capabilityStep=workflow.match(/- name: Verify production capability truth and SMTP readiness[\s\S]*?(?=\n      - name:)/)?.[0];
const capabilityCode=capabilityStep?.match(/node -e '([\s\S]*?)\n          '/)?.[1];
assert.ok(capabilityCode,"PRODUCTION_CAPABILITY_CHECKER_MISSING");
const capabilityProgram=new Script(capabilityCode,{filename:"production-acceptance-capability-checker"});
const checkCapabilityBody=(body)=>capabilityProgram.runInNewContext({
 require(name){
  assert.equal(name,"fs");
  return {readFileSync(path,encoding){
   assert.equal(path,"production-evidence/readiness.json");
   assert.equal(encoding,"utf8");
   return JSON.stringify(body);
  }};
 }
},{timeout:1000});
// Approved production baseline, observed before and after the 2026-11-29 release.
// Execute the actual workflow checker so a stale expectation cannot pass this contract.
const approvedReadiness={
 services:{email:{provider:"smtp",enabled:true},databaseSchema:{ready:true,missingCount:0}},
 capabilities:{subscriptionsEnabled:false,aiReportGeneratorEnabled:true,shopMode:"razorpay_shop_checkout"},
 privacy:{analyticsQueryStringExcluded:true}
};
assert.doesNotThrow(()=>checkCapabilityBody({data:approvedReadiness}),"APPROVED_PRODUCTION_CAPABILITY_BASELINE_REJECTED");
assert.doesNotThrow(()=>checkCapabilityBody(approvedReadiness),"FLAT_READINESS_RESPONSE_REJECTED");
const legacyShop=structuredClone(approvedReadiness);
legacyShop.capabilities.shopMode="market_priced_unpaid_order_requests";
assert.doesNotThrow(()=>checkCapabilityBody({data:legacyShop}),"EXISTING_SUPPORTED_SHOP_MODE_REJECTED");
let rejectedCapabilityDrifts=0;
for(const value of [false,undefined,null,"true"]){
 const data=structuredClone(approvedReadiness);
 data.capabilities.aiReportGeneratorEnabled=value;
 assert.throws(()=>checkCapabilityBody({data}),/AI report generator/,"AI_REPORT_BASELINE_DRIFT_ACCEPTED");
 rejectedCapabilityDrifts++;
}
for(const [change,error] of [
 [data=>{data.services.email.provider="disabled";},/SMTP email readiness/],
 [data=>{data.services.email.enabled=false;},/SMTP email readiness/],
 [data=>{data.services.databaseSchema.ready=false;},/tables or indexes missing/],
 [data=>{data.services.databaseSchema.missingCount=1;},/tables or indexes missing/],
 [data=>{data.capabilities.subscriptionsEnabled=true;},/Subscriptions unexpectedly active/],
 [data=>{data.capabilities.shopMode="unknown";},/Unknown Shop checkout mode/],
 [data=>{data.privacy.analyticsQueryStringExcluded=false;},/Analytics privacy marker missing/]
]){
 const data=structuredClone(approvedReadiness);
 change(data);
 assert.throws(()=>checkCapabilityBody({data}),error,"EXISTING_PRODUCTION_CAPABILITY_GUARD_WEAKENED");
 rejectedCapabilityDrifts++;
}
assert.ok(readiness.includes('"razorpay_shop_checkout"')&&
 workflow.includes('"razorpay_shop_checkout"')&&
 e2e.includes('"razorpay_shop_checkout"'),
 "SHOP_CHECKOUT_CAPABILITY_NOT_CONSISTENT");
assert.ok(shop.includes("<AddToCartButton")&&workflow.includes("grep -Eqi 'Add to cart'")&&
 order.includes('paymentStatus:"UNPAID"')&&
 order.includes("shippingPaise:shipping.shippingPaise")&&order.includes("taxPaise:shipping.taxPaise")&&order.includes("totalPaise:shipping.totalPaise")&&order.includes("expectedShippingQuoteKey!==quoteKey")&&
 read("components/shop/cart-page-client.tsx").includes("{copy.signInTitle}")&&
 read("components/shop/cart-page-client.tsx").includes('href="/login?redirectTo=%2Fcart"')&&
 read("components/shop/cart-page-client.tsx").includes("!signedIn||!valid.length")&&
 read("lib/shop/checkout-copy.ts").includes('"signInTitle": "Sign in to checkout"'),
 "SHOP_ORDER_TOTAL_AND_CHECKOUT_LOGIN_NOT_VERIFIED");
assert.ok(workflow.includes('Boolean(data?.ready) !== hasAi') &&
 workflow.includes("production-evidence/ai-status.json") &&
 workflow.includes("AI readiness/sitemap mismatch") &&
 !workflow.includes("Private/feature-gated AI route leaked to sitemap."),
 "FEATURE_GATED_AI_SITEMAP_ACCEPTANCE_WRONG");
console.log("PRODUCTION_ACCEPTANCE_MANUAL_GATE=PASS;AUTO_DEPLOY=NO;POSTDEPLOY_SHA_CHECK=YES;MARKET_PRICE_ORDER_REQUESTS=YES;APPROVED_CAPABILITY_BASELINE=PASS;REJECTED_CAPABILITY_DRIFTS="+rejectedCapabilityDrifts+";REJECTED_RELEASE_IDENTITIES="+rejectedReleaseIdentities);
