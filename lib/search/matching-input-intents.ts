import { answerAnchor } from "./answer-anchor";

// Search Console, sc-domain:naksharix.com, 2025-08-03 through 2026-11-30.
// Each exact query was observed on /matchmaking. The answer comes from the
// calculator's public reading guide and reflects the inputs its engine accepts.
export const matchingInputIntents = [
  {text:"name compatibility test for marriage gun milan", heading:"Can names alone provide an Ashtakoota Guna Milan score?"},
  {text:"numerology kundali matching", heading:"Does numerology calculate the Kundli matching score?"},
].map(row => ({...row, locale:"en" as const, path:"/matchmaking" as const, anchor:answerAnchor(row.heading)}));
