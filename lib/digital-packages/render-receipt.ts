import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

type RenderInput = { id: string; kind: string; privateInput: unknown };

// Internal domain-separated attestation of exact bytes and immutable item
// snapshot. Never expose private inputs or this transient receipt to clients.
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, current: unknown) => {
    if (current && typeof current === "object" && !Array.isArray(current)) {
      return Object.fromEntries(Object.entries(current).sort(([a],[b])=>a<b?-1:a>b?1:0));
    }
    return current;
  });
}
export function packageRenderReceipt(item: RenderInput, referenceDate: Date, bytes: Uint8Array): string {
  if (!item.id || !item.kind || item.privateInput == null || !Number.isFinite(referenceDate.getTime()))
    throw Error("PACKAGE_RENDER_CONTEXT_INVALID");
  const message=canonical({version:1,itemId:item.id,kind:item.kind,input:item.privateInput,
    referenceDate:referenceDate.toISOString(),pdfSha256:createHash("sha256").update(bytes).digest("hex")});
  return createHmac("sha256",env.JWT_SECRET)
    .update("naksharix-digital-package-render-v1\0").update(message).digest("hex");
}
export function verifyPackageRenderReceipt(item: RenderInput, referenceDate: Date, bytes: Uint8Array, receipt: unknown): boolean {
  if (typeof receipt !== "string" || !/^[a-f0-9]{64}$/u.test(receipt)) return false;
  try {
    return timingSafeEqual(Buffer.from(packageRenderReceipt(item,referenceDate,bytes),"hex"),Buffer.from(receipt,"hex"));
  } catch { return false; }
}
