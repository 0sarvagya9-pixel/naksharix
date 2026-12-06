import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

function pages(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? pages(file) : entry.name === "page.tsx" ? [file] : [];
  });
}

// The old root fallback also wrapped otherwise synchronous pages. Keep all
// existing noncritical route segments covered when removing that ancestor.
assert.equal(fs.existsSync("app/loading.tsx"), false, "Critical home content must not inherit a root loading boundary");
assert.equal(fs.existsSync("app/festival-calendar/loading.tsx"), false, "Calendar introduction must remain in initial visible HTML");
const segments = [...new Set(pages("app").filter(file => file.split(path.sep).length > 2).map(file => file.split(path.sep)[1]))];
for (const segment of segments) {
  if (segment === "festival-calendar") continue;
  assert.equal(fs.existsSync(path.join("app", segment, "loading.tsx")), true, `Missing pending UI for ${segment}`);
}
for (const segment of ["admin", "astrologer", "dashboard"]) {
  const source = fs.readFileSync(`app/${segment}/layout.tsx`, "utf8");
  assert.match(source, /<Suspense fallback=\{<CosmicLoader \/>\}>/, `Authorization wait in ${segment} must retain a pending boundary`);
  assert.match(source, /await getCurrentUser\(\)/);
}
const home = fs.readFileSync("app/page.tsx", "utf8");
assert.match(home, /<Suspense fallback=\{<GalleryPujaLink \/>\}>/);
assert.match(home, /<Suspense fallback=\{null\}>/);
console.log(JSON.stringify({ status: "PASS", segmentsCovered: segments.length - 1, initialContentRoutes: ["/", "/festival-calendar"], protectedLayouts: 3, existingHomeAsyncBoundaries: 2 }));
