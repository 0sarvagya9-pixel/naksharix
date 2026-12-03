import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { sourceLoader } from "./qa-browser-module-loader.mjs";

const database = new URL(process.env.DATABASE_URL || "postgresql://invalid/invalid");
assert.ok(process.env.CI === "true" && ["localhost", "127.0.0.1"].includes(database.hostname) &&
  database.port === "5432" && database.pathname === "/naksharix" && process.env.EMAIL_PROVIDER === "disabled",
  "DISPOSABLE_SHOP_SITEMAP_ONLY");
const db = new PrismaClient();
const source = sourceLoader()("lib/manual-catalogue.ts").shopProducts[0];
const active = { ...source, id: "sitemap-qa-custom", slug: "sitemap-qa-custom" };
const unpriced = { ...active, id: "sitemap-qa-unpriced", slug: "sitemap-qa-unpriced", unitPricePaise: null };
const inactive = { ...active, id: "sitemap-qa-inactive", slug: "sitemap-qa-inactive", status: "inactive" };
const where = { id: "default" };

async function checkProducts(expected) {
  const response = await fetch("http://localhost:3000/sitemap.xml", {
    redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(25000)
  });
  assert.equal(response.status, 200);
  const paths = Array.from((await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g), match => new URL(match[1]).pathname);
  assert.ok(paths.includes("/shop") && paths.includes("/free-kundli"));
  assert.deepEqual(paths.filter(path => path.startsWith("/shop/")).sort(),
    expected.map(product => "/shop/" + product.slug).sort());
}

let original, replaced = false;
try {
  original = await db.shopCatalogueSnapshot.findUnique({ where });
  const products = [active, unpriced, inactive];
  await db.shopCatalogueSnapshot.upsert({
    where, create: { ...where, products, updatedBy: "sitemap-ci-fixture" },
    update: { products, version: { increment: 1 } }
  });
  replaced = true;
  await checkProducts([active, unpriced]);
  await db.shopCatalogueSnapshot.update({ where, data: { products: [{ ...active, status: "inactive" }] } });
  await checkProducts([]);
  console.log("SHOP_SITEMAP_HTTP_PASS: saved additions, active unpriced listing, removal and deactivation");
} finally {
  try {
    if (replaced && original) {
      const { products, version, updatedBy, updatedAt } = original;
      await db.shopCatalogueSnapshot.update({ where, data: { products, version, updatedBy, updatedAt } });
    } else if (replaced) {
      await db.shopCatalogueSnapshot.delete({ where });
    }
  } finally {
    await db.$disconnect();
  }
}
