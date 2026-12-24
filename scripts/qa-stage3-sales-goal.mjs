import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const resolve = Module._resolveFilename;
Module._resolveFilename = function (name, ...args) {
  return resolve.call(this, name.startsWith("@/") ? path.resolve(name.slice(2)) : name, ...args);
};
const ts = require("typescript");
require.extensions[".ts"] = function (mod, file) {
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  mod._compile(outputText, file);
};

const { PAID_REPORT_SALES_TARGET, summarizeReportSalesGoal } = require("@/lib/analytics/report-sales");

let checks = 0;
const check = (fn) => {
  fn();
  checks += 1;
};

check(() => assert.equal(PAID_REPORT_SALES_TARGET, 10000));
check(() =>
  assert.deepEqual(summarizeReportSalesGoal({ captured: 0, review: 0 }), {
    captured: 0,
    review: 0,
    target: 10000,
    remaining: 10000,
    progressPercent: 0,
    targetMet: false,
  })
);
check(() =>
  assert.deepEqual(summarizeReportSalesGoal({ captured: 2500, review: 4 }), {
    captured: 2500,
    review: 4,
    target: 10000,
    remaining: 7500,
    progressPercent: 25,
    targetMet: false,
  })
);
check(() =>
  assert.deepEqual(summarizeReportSalesGoal({ captured: 9999, review: 1 }), {
    captured: 9999,
    review: 1,
    target: 10000,
    remaining: 1,
    progressPercent: 99.99,
    targetMet: false,
  })
);
check(() =>
  assert.deepEqual(summarizeReportSalesGoal({ captured: 10000, review: 0 }), {
    captured: 10000,
    review: 0,
    target: 10000,
    remaining: 0,
    progressPercent: 100,
    targetMet: true,
  })
);
check(() =>
  assert.deepEqual(summarizeReportSalesGoal({ captured: 12345, review: 2 }), {
    captured: 12345,
    review: 2,
    target: 10000,
    remaining: 0,
    progressPercent: 100,
    targetMet: true,
  })
);

for (const bad of [
  [{ captured: -1, review: 0 }, 10000],
  [{ captured: 1.5, review: 0 }, 10000],
  [{ captured: 0, review: -1 }, 10000],
  [{ captured: 0, review: 0 }, 0],
  [{ captured: 0, review: 0 }, -5],
  [{ captured: Number.NaN, review: 0 }, 10000],
]) {
  check(() => assert.throws(() => summarizeReportSalesGoal(bad[0], bad[1])));
}

const routeSource = readFileSync("app/api/admin/revenue/route.ts", "utf8");
const pageSource = readFileSync("app/admin/revenue/page.tsx", "utf8");
const copySource = readFileSync("lib/admin/finance-copy.ts", "utf8");

check(() => assert.ok(routeSource.includes("summarizeReportSalesGoal(reportSales)") && routeSource.includes("reportSalesGoal")));
check(() =>
  assert.ok(
    pageSource.includes('role="progressbar"') &&
      pageSource.includes("copy.salesGoalTitle") &&
      pageSource.includes("goal.targetMet ? copy.salesGoalStatusMet : copy.salesGoalStatusOpen")
  )
);
check(() => assert.ok(copySource.includes("10,000") && copySource.includes("salesGoalTitle")));

console.log(JSON.stringify({ status: "PASS_STAGE3_SALES_GOAL", target: PAID_REPORT_SALES_TARGET, checks }));
