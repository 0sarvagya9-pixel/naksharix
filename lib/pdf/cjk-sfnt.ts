import {createHash} from "node:crypto";
import {inflateSync} from "node:zlib";
import {ReportQualityError} from "@/lib/reports/report-quality";

// The four shipped CJK WOFF1 faces have 10 static TrueType tables. Re-reading
// a compressed hmtx/glyf table for every uncached glyph made corpus checks and
// report rendering disproportionately slow. Decode each exact pinned face to
// the equivalent SFNT once per fontkit face; keep layout and subsetting in fontkit.
const pins = new Map([
  ["NaksharixCJKText-Regular", "f11678fb919bddeb845ecde5f6ac5813296cf6c6557d96b7e098007dda525bc7"],
  ["NaksharixCJKTextKR-Regular", "8f3cb9136e4cac548951449c6c2cebeee95e19a0a6c0d63295612d14e8efe94d"],
  ["NaksharixCJKTextSC-Regular", "71b60285722d587c3059ad66a9fc9145c96d161a89265511e979be8d7e30e70d"],
  ["NaksharixCJKTextTC-Regular", "93c49484abc8255eb679da1aa89bf7ffd224266ebe7b3f59a3a92ed9c8007c33"]
]);
const tags = new Set(["OS/2", "cmap", "glyf", "head", "hhea", "hmtx", "loca", "maxp", "name", "post"]);
const fail = (): never => { throw new ReportQualityError("REPORT_CUSTOMER_SCRIPT_REVIEW_REQUIRED"); };
const sum32 = (data: Buffer, zeroHeadAdjustment = false) => {
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (zeroHeadAdjustment && i === 8) continue;
    let word = 0;
    for (let j = 0; j < 4; j++) word = (word * 256 + (data[i + j] ?? 0)) >>> 0;
    sum = (sum + word) >>> 0;
  }
  return sum;
};
export function decodePinnedCjkFace(name: string, bytes: Uint8Array): Buffer | undefined {
  if (!name.startsWith("NaksharixCJKText")) return undefined;
  if (pins.get(name) !== createHash("sha256").update(bytes).digest("hex")) fail();
  const w = Buffer.from(bytes);
  if (w.length < 44 || w.toString("ascii", 0, 4) !== "wOFF" || w.readUInt32BE(4) !== 0x00010000 || w.readUInt32BE(8) !== w.length) fail();
  const count = w.readUInt16BE(12), size = w.readUInt32BE(16);
  if (count !== tags.size || 44 + 20 * count > w.length || size < 12 + 16 * count || size > 16 * 1024 * 1024) fail();
  const out = Buffer.alloc(size), power = 2 ** Math.floor(Math.log2(count));
  w.copy(out, 0, 4, 8); out.writeUInt16BE(count, 4); out.writeUInt16BE(power * 16, 6);
  out.writeUInt16BE(Math.log2(power), 8); out.writeUInt16BE(count * 16 - power * 16, 10);
  let cursor = 12 + 16 * count, headOffset = -1, priorTag = "";
  const found = new Set<string>();
  for (let i = 0; i < count; i++) {
    const at = 44 + i * 20, tag = w.toString("ascii", at, at + 4), offset = w.readUInt32BE(at + 4), compressed = w.readUInt32BE(at + 8), length = w.readUInt32BE(at + 12), checksum = w.readUInt32BE(at + 16);
    if (!tags.has(tag) || found.has(tag) || tag <= priorTag || !length || !compressed || compressed > length || offset < 44 + 20 * count || offset + compressed > w.length || cursor + length > size) fail();
    found.add(tag); priorTag = tag;
    const raw = w.subarray(offset, offset + compressed);
    const table = compressed === length ? raw : inflateSync(raw, {maxOutputLength: length});
    if (table.length !== length || sum32(table, tag === "head") !== checksum) fail();
    const dest = 12 + 16 * i;
    w.copy(out, dest, at, at + 4); out.writeUInt32BE(checksum, dest + 4);
    out.writeUInt32BE(cursor, dest + 8); out.writeUInt32BE(length, dest + 12); table.copy(out, cursor);
    if (tag === "head") { if (length < 12) fail(); headOffset = cursor; }
    cursor += Math.ceil(length / 4) * 4;
  }
  if (cursor !== size || headOffset < 0) fail();
  // Only the whole-font checksum adjustment may differ after reconstruction.
  out.writeUInt32BE(0, headOffset + 8); out.writeUInt32BE((0xb1b0afba - sum32(out)) >>> 0, headOffset + 8);
  if (sum32(out) !== 0xb1b0afba) fail();
  return out;
}
