declare module "bidi-js" {
  type Levels = {levels: Uint8Array; paragraphs: {start: number; end: number; level: number}[]};
  export default function bidiFactory(): {
    getEmbeddingLevels(text: string): Levels;
    getReorderedIndices(text: string, embedding: Levels): number[];
    getMirroredCharacter(character: string): string | null;
  };
}
