// Existing saved charts can contain one of three legacy fallback sentences.
// Preserve authored interpretations and the underlying calculation record.
export function chartSummaryText(value: string): string {
  return value
    .replace("Calculated chart sections are ready. AI interpretation is temporarily limited", "Calculated chart sections are ready. Chart interpretation is temporarily limited")
    .replace("Calculated chart sections ready hain. AI interpretation abhi limited hai", "Calculated chart sections ready hain. Chart interpretation abhi limited hai")
    .replace("गणना किए गए चार्ट सेक्शन तैयार हैं। AI व्याख्या फिलहाल सीमित है", "गणना किए गए चार्ट सेक्शन तैयार हैं। कुंडली की व्याख्या फिलहाल सीमित है");
}
