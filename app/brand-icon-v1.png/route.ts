import { join } from "node:path";
import sharp from "sharp";

// Build once from the existing approved brand asset; no runtime image service.
export const dynamic = "force-static";

export async function GET() {
  const png = await sharp(join(process.cwd(), "public", "images", "naksharix-final-logo-symbol.png"))
    .resize(96, 96, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" }
  });
}
