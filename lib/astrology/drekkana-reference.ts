/** A textual method reference, not a personalized chart calculator.
 * Brihat Jataka I.11–12; source receipts and language identity evidence are in
 * docs/seo-puja-drekkana-sources.json. Public Varga output remains gated. */
export const drekkanaReference = {
  id: "drekkana-d3",
  heading: "Drekkana (D3)",
  answer: "Drekkana divides each 30° zodiac sign into three 10° parts. In the own, fifth and ninth sign convention, the first part belongs to the natal sign, the second to the fifth sign counted from it, and the third to the ninth. D3 is a divisional-chart reference in Indian astrology.",
  paragraphs: [
    "Brihat Jataka, chapter I, verse 11, assigns the three Drekkana rulers to the sign itself and its fifth and ninth signs. The following verse records an alternative convention. A reading should therefore name the convention it uses.",
    "A 10° division may also be called a decan. That shared size does not determine the ruling planet or make every decan system a D3 chart. For example, William Lilly's Christian Astrology gives Mercury the first face of Taurus. The own/fifth/ninth Drekkana convention gives the first part of Taurus to its own ruler, Venus. The example below uses the Indian convention."
  ],
  example: [
    { interval: "0° to less than 10°", sign: "Leo", relationship: "Natal sign" },
    { interval: "10° to less than 20°", sign: "Sagittarius", relationship: "Fifth sign from Leo" },
    { interval: "20° to less than 30°", sign: "Aries", relationship: "Ninth sign from Leo" }
  ],
  sources: [
    { label: "Brihat Jataka, I.11–12 (Aiyar, 1905), pp. 9–10", href: "https://www.wilbourhall.org/pdfs/brihatjataka00varaiala.pdf#page=53" },
    { label: "William Lilly: Christian Astrology, chapter XVIII, p. 103", href: "https://www.renaissanceastrology.com/essentialdignities.html" },
    { label: "Dehkhoda dictionary: the Indian three-part division (Persian)", href: "https://vajehyab.com/dehkhoda/%D8%AF%D8%B1%DB%8C%DA%AF%D8%A7%D9%86" }
  ]
} as const;
