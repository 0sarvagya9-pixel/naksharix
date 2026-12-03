# Embedded report fonts

The Noto faces originate from the system distributions of Google's Noto core fonts and Noto Sans CJK. Their distribution notices and the SIL Open Font License accompany the assets in this directory. The core faces retain their original outlines and OpenType shaping tables in WOFF containers. Their TrueType glyph table uses four-byte alignment so the pinned PDF font subsetter can safely copy glyphs into a document.

Naksharix CJK Text is a derived horizontal font for customer-supplied Han, kana and Hangul text. It uses the Japanese default outlines in face 0 of NotoSansCJK-Regular.ttc (source SHA-256 `b76b0433203017ca80401b2ee0dd69350349871c4b19d504c34dbdd80541690a`). Its Unicode-mapped outlines were converted from cubic to quadratic curves at 0.7 units maximum error and repackaged with their horizontal metrics under a new family name to permit TrueType subsetting. It provides one visual weight. The KR, SC and TC supplements hold only Unicode mappings whose glyph differs from the Japanese face. The edition locale selects Korean, Simplified Chinese or Traditional Chinese forms. These assets support horizontal layout.

The report server reads these packaged assets by registered script and embeds document-local subsets. Coverage is checked for the actual graphemes in a report.
