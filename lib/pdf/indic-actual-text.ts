import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from "pdf-lib";

type Glyph = { id: number; codePoints: number[] };
type TextRun = { start: number; end: number; glyphs?: Glyph[]; positions?: unknown[]; attributes?: { font?: unknown[] } };
type Layout = { lines?: { string: string; runs: TextRun[] }[]; children?: Layout[] };
type Run = { text: string; glyphs: Glyph[] };
type Font = { mapping: Map<string, string>; glyphIdsByCode: Map<string, number | null> };
type PositionedRun = Run & { font: Font; codes: string[]; decoded: string[] };

// React PDF 4.5 exposes these positioned runs in Document's onRender result.
// Keep the logical string and original glyph IDs. Font CMaps are first-writer
// for glyph aliases, so they can report different sequences for one glyph ID.
function collectRuns(node: Layout, runs: Run[]) {
  for (const line of node.lines ?? []) {
    for (const run of line.runs) {
      if (run.glyphs && run.positions && run.attributes?.font?.[0]) {
        runs.push({ text: line.string.slice(run.start, run.end), glyphs: run.glyphs });
      }
    }
  }
  for (const child of node.children ?? []) collectRuns(child, runs);
}

function unicodeMapping(cmap: PDFRawStream) {
  const mapping = new Map<string, string>();
  const content = Buffer.from(decodePDFRawStream(cmap).decode()).toString("ascii");
  // PDFKit emits four-digit CIDs and beginbfchar sections for embedded fonts.
  for (const group of content.matchAll(/beginbfchar\s+([\s\S]*?)\s+endbfchar/g)) {
    for (const row of group[1].matchAll(/<([\da-f]{4})>\s*<([\da-f\s]+)>/gi)) {
      const bytes = Buffer.from(row[2].replace(/\s+/g, ""), "hex");
      if (bytes.length % 2 === 0) mapping.set(row[1].toLowerCase(), bytes.swap16().toString("utf16le"));
    }
  }
  return mapping;
}

function glyphText(glyph: Glyph) {
  return String.fromCodePoint(...glyph.codePoints);
}

function matchPositionedRun(block: string, run: Run, fonts: Map<string, Font>): PositionedRun | undefined {
  if (!run.glyphs.length) return undefined;
  const fontName = block.match(/^(\/F\d+) \S+ Tf$/m)?.[1];
  if (!fontName) return undefined;
  const font = fonts.get(fontName);
  if (!font) return undefined;
  const encoded = [...block.matchAll(/^\[.*\] TJ$/gm)]
    .flatMap((line) => [...line[0].matchAll(/<([\da-f]+)>/gi)].map((part) => part[1]))
    .join("").toLowerCase();
  if (encoded.length !== run.glyphs.length * 4) return undefined;
  const codes = encoded.match(/.{4}/g) ?? [];
  const decoded: string[] = [];
  for (const code of codes) {
    const value = font.mapping.get(code);
    if (value === undefined) return undefined;
    decoded.push(value);
  }
  return { ...run, font, codes, decoded };
}

/** Supply logical Devanagari text while keeping the original shaped page drawing. */
export async function preserveIndicActualText(bytes: Buffer, renderLayout: unknown): Promise<Buffer> {
  const layout = renderLayout as Layout | undefined;
  if (!layout?.children?.length) return bytes;

  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  if (pdf.getPageCount() !== layout.children.length) return bytes;
  const fontsByRef = new Map<string, Font>();
  const pages = pdf.getPages().map((page, index) => {
    const contents = page.node.Contents();
    const stream = contents instanceof PDFRawStream ? contents
      : contents instanceof PDFArray && contents.size() === 1 ? contents.lookupMaybe(0, PDFRawStream) : undefined;
    if (!stream) return undefined;
    const drawing = Buffer.from(decodePDFRawStream(stream).decode()).toString("latin1");
    const blocks = [...drawing.matchAll(/^BT\n[\s\S]*?^ET$/gm)];
    const runs: Run[] = [];
    collectRuns(layout.children![index], runs);
    if (blocks.length !== runs.length) return undefined;

    const resources = page.node.Resources()?.lookupMaybe(PDFName.of("Font"), PDFDict);
    const fonts = new Map<string, Font>();
    for (const [name, ref] of resources?.entries() ?? []) {
      const fontKey = ref.toString();
      let font = fontsByRef.get(fontKey);
      if (!font) {
        const cmapRef = pdf.context.lookupMaybe(ref, PDFDict)?.get(PDFName.of("ToUnicode"));
        const cmap = pdf.context.lookup(cmapRef);
        if (!(cmap instanceof PDFRawStream)) continue;
        font = { mapping: unicodeMapping(cmap), glyphIdsByCode: new Map() };
        fontsByRef.set(fontKey, font);
      }
      fonts.set(name.toString(), font);
    }
    const positioned = blocks.map((block, i) => matchPositionedRun(block[0], runs[i], fonts));
    for (const run of positioned) {
      if (!run || !run.glyphs.every((glyph, i) => glyphText(glyph) === run.decoded[i])) continue;
      // Prove the relationship between original glyph and subset CID before
      // treating a differently mapped Unicode sequence as an alias.
      run.glyphs.forEach((glyph, i) => {
        const code = run.codes[i];
        const established = run.font.glyphIdsByCode.get(code);
        run.font.glyphIdsByCode.set(code, established === undefined || established === glyph.id ? glyph.id : null);
      });
    }
    return { page, drawing, blocks, positioned };
  });

  let changed = false;
  for (const result of pages) {
    if (!result) continue;
    const { page, drawing, blocks, positioned } = result;
    const chunks: string[] = [];
    let cursor = 0;
    positioned.forEach((run, i) => {
      if (!run || !/\p{Script=Devanagari}/u.test(run.text) || run.text === run.decoded.join("")) return;
      if (!run.glyphs.every((glyph, j) => glyphText(glyph) === run.decoded[j] ||
        run.font.glyphIdsByCode.get(run.codes[j]) === glyph.id)) return;
      const start = blocks[i].index;
      const logical = Buffer.from(run.text, "utf16le").swap16().toString("hex").toUpperCase();
      chunks.push(drawing.slice(cursor, start), `/Span << /ActualText <FEFF${logical}> >> BDC\n`, blocks[i][0], "\nEMC");
      cursor = start + blocks[i][0].length;
    });
    if (!chunks.length) continue;
    chunks.push(drawing.slice(cursor));
    page.node.set(PDFName.of("Contents"), pdf.context.register(pdf.context.flateStream(Buffer.from(chunks.join(""), "latin1"))));
    changed = true;
  }
  return changed ? Buffer.from(await pdf.save({ useObjectStreams: false })) : bytes;
}
