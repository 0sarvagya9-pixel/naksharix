import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRibbonMesh, makeSoftwarePainter, updateRibbonMesh } from "../lib/astro-wave-3d.ts";

// ImageData receipts from the shipped ca7b9555 renderer, before the mobile
// raster optimization. These protect transparency, depth order, both palettes,
// and the larger canvas used by touch devices after a viewport resize.
const receipts = [
  [152, 58, false, 0, "6b70a2572e47d855b3ac77e4ff88763225b4ed84db69805dfbbb4c07ac1ccbbc"],
  [152, 58, false, .371, "d831bea13ccc25a21f0b124253bdf8422a7c5e791f0a9817872772074b7b23f0"],
  [152, 58, false, 5.71, "1659b114f70019c3daa1dfdbf2e7ebbf671f84e4f6770171d13a97c73a0c1613"],
  [152, 58, true, 0, "b5103250a36f6baba4b46c67b9b22f7fea611dd8738ee5b95de34b223e319a15"],
  [152, 58, true, .371, "57fe5dbff8b236a1ebbd9f7a90c4860c94d3124525b2d99bf844a451a3573be6"],
  [152, 58, true, 5.71, "dc74b158d4a613db328ba7ca1b229ba752581cf68f1c0cebcafacf5ac314a2be"],
  [210, 78, false, 0, "de175a76898f381f1cb137ae6d6574739c98ed549d9742efc2c2ec3a542f0b07"],
  [210, 78, false, .371, "ddb9a38b1ac0e2e94317cc7db9b786eb1e64c97f49edbe56c73be3096613b1bd"],
  [210, 78, false, 5.71, "c0a9d3a14c80ac077b8bf8c90f9d12c660aa380a1ee9b3e77125ddef87570daa"],
  [210, 78, true, 0, "dfe87631485e856207adaa3df4bd2b14e448b05abc6a1fd900b2735338842d5b"],
  [210, 78, true, .371, "c60d83aaeaae5f7e5aa171b2f012cb98f30812fbc7e3ec7cba00fc3955b37ada"],
  [210, 78, true, 5.71, "f3a4b2b704bdbd8e94b6a1aa5757560aa699ea4281c871ce85c68a2ae5f73c79"],
];

for (const [width, height, dark, seconds, expected] of receipts) {
  let image;
  const canvas = { width, height, getContext: () => ({
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: (frame) => { image = frame; },
  }) };
  const mesh = createRibbonMesh(true);
  const painter = makeSoftwarePainter(canvas);
  updateRibbonMesh(mesh, seconds, dark);
  painter.draw(mesh);
  const digest = createHash("sha256").update(image.data).digest("hex");
  assert.equal(digest, expected, `${width}×${height}, ${dark ? "dark" : "light"}, t=${seconds}`);
  painter.dispose();
}

console.log(`PASS ${receipts.length} mobile ribbon image receipts; original pixels and transparency preserved.`);
