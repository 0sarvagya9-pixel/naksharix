import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from "pdf-lib";

const digest = value => createHash("sha256").update(value).digest("hex");

// Resolve each internal destination to its actual page before comparing. A PDF
// object number alone does not tell us which page a reader lands on.
export async function defaultRoyalShape(bytes) {
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  const pages = pdf.getPages();
  const pageNumbers = new Map(pages.map((page, index) => [String(page.ref), index + 1]));
  const streamHashes = [];
  const annotationBodies = [];
  const destinations = [];

  for (const [index, page] of pages.entries()) {
    const contents = page.node.Contents();
    const streams = contents instanceof PDFArray
      ? contents.asArray().map(ref => pdf.context.lookup(ref, PDFRawStream))
      : [contents];
    assert.ok(streams.length > 0, "Missing painted page content");
    streamHashes.push(streams.map(stream => digest(decodePDFRawStream(stream).decode())));

    const annotations = (page.node.Annots()?.asArray() ?? []).map(ref => pdf.context.lookup(ref, PDFDict));
    annotationBodies.push(annotations.map(annotation => annotation.toString()));
    for (const annotation of annotations) {
      assert.equal(annotation.lookup(PDFName.of("Subtype"), PDFName).asString(), "/Link");
      const dest = annotation.lookup(PDFName.of("Dest"), PDFArray);
      const target = pageNumbers.get(String(dest.get(0)));
      assert.ok(target, "An internal contents link points outside this document");
      destinations.push([index + 1, target]);
    }
  }

  assert.ok(destinations.length > 0, "Missing table of contents links");
  const streamCount = streamHashes.reduce((sum, hashes) => sum + hashes.length, 0);
  return {
    pages: pages.length,
    title: pdf.getTitle(),
    receipt: pdf.getKeywords(),
    streamCount,
    // Preserve the boundaries of pages and their ordered content streams.
    streamsSha256: digest(JSON.stringify(streamHashes)),
    // Retain exact rectangles, labels, coordinates, zoom and PDF annotation order.
    annotationsSha256: digest(JSON.stringify(annotationBodies)),
    destinations,
  };
}

// Change a real content stream and a real TOC target in memory, independently of
// fixture construction. Keep the page and stream counts identical in both cases.
export async function verifyRoyalShapeControls(bytes, expected) {
  const document = await PDFDocument.load(bytes, { updateMetadata: false });
  const pages = document.getPages();
  const contents = pages[0].node.Contents();
  const firstRef = contents instanceof PDFArray ? contents.get(0) : pages[0].node.get(PDFName.of("Contents"));
  const first = document.context.lookup(firstRef, PDFRawStream);
  const changed = Buffer.concat([decodePDFRawStream(first).decode(), Buffer.from("\nq Q\n")]);
  document.context.assign(firstRef, document.context.flateStream(changed));
  const streamMutation = await defaultRoyalShape(await document.save());
  assert.equal(streamMutation.streamCount, expected.streamCount);
  assert.notEqual(streamMutation.streamsSha256, expected.streamsSha256);
  assert.deepEqual(streamMutation.destinations, expected.destinations);

  const [origin, target] = expected.destinations[0];
  const [firstLink] = pages[origin - 1].node.Annots().asArray();
  const link = document.context.lookup(firstLink, PDFDict);
  const dest = link.lookup(PDFName.of("Dest"), PDFArray);
  dest.set(0, pages[target % pages.length].ref);
  const linkMutation = await defaultRoyalShape(await document.save());
  assert.equal(linkMutation.destinations.length, expected.destinations.length);
  assert.notDeepEqual(linkMutation.destinations, expected.destinations);
  assert.notEqual(linkMutation.annotationsSha256, expected.annotationsSha256);
  assert.equal(linkMutation.streamsSha256, streamMutation.streamsSha256);
}
