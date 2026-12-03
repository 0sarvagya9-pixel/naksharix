import packs from "./calculator-preview-copy.json";

export function calculatorPreviewCopy(code: string | undefined) {
  if (code && Object.hasOwn(packs, code)) return packs[code as keyof typeof packs];
}
