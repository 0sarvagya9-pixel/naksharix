import "server-only";
import { createHash } from "node:crypto";

export const PROVIDER_DOCUMENT_MAX_BYTES = 1024 * 1024;
export const PROVIDER_DOCUMENT_CONSENT = "provider-certificate-pdf-v1";
export class ProviderDocumentError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}
export function documentSha256(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}

/** Bounded file intake. The PDF is untrusted, never rendered or executed.
 * A header/trailer check is not a malware scan or professional verification.
 */
export async function readProviderPdf(request: Request): Promise<Uint8Array<ArrayBuffer>> {
  if ((request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase() !== "application/pdf")
    throw new ProviderDocumentError(415, "Choose a PDF certificate.");
  const length = request.headers.get("content-length");
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > PROVIDER_DOCUMENT_MAX_BYTES))
    throw new ProviderDocumentError(413, "Certificate exceeds the 1 MiB limit.");
  const reader = request.body?.getReader();
  if (!reader) throw new ProviderDocumentError(422, "Certificate is empty.");
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      size += result.value.byteLength;
      if (size > PROVIDER_DOCUMENT_MAX_BYTES) {
        await reader.cancel().catch(() => {});
        throw new ProviderDocumentError(413, "Certificate exceeds the 1 MiB limit.");
      }
      parts.push(result.value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) { bytes.set(part, offset); offset += part.byteLength; }
  if (length !== null && Number(length) !== size) throw new ProviderDocumentError(422, "Incomplete file.");
  const head = Buffer.from(bytes.subarray(0, 9)).toString("ascii");
  const tail = Buffer.from(bytes.subarray(Math.max(0, size - 1024))).toString("ascii");
  if (!/^%PDF-(?:1\.[0-7]|2\.0)/.test(head) || !/%%EOF\s*$/.test(tail))
    throw new ProviderDocumentError(422, "Invalid PDF header or trailer.");
  return bytes;
}
