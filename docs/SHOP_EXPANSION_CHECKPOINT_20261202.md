# Shop expansion — owner-approved design and scope
Base: 7bc76ad93f500974ffdb1584c7466b7b995251d0 (tested Merchant Feed PR #169). Separate branch; PR168 and PR169 unchanged.
- Original 12 IDs/URLs/prices retained. 100 planned entries from Stage 1 Products 112 register. Seed fallback includes 112 when no snapshot; saved snapshot remains authoritative. Append-only explicit admin import for existing snapshots.
- Planned items have browse/detail pages but no checkout, no price, no Product offer schema and no Merchant feed submission. Genuine stock, identifiers, price and exact authorized photo required before activation. No invented reviews or claims.
- Compact responsive 2/3/4/5/6-column listing, real category counts, search, price/purpose/availability filters, sorting, local saved products, 24-item pagination. Existing cart/checkout reused. Detail quantity, gallery zoom, keyboard and reduced-motion effects.
- CSS perspective is a UI effect, not a true 3D product model. Existing credited imagery retained; draft category references clearly labelled. Native 5-image sets and actual stock/photo/specifications remain open. No publication of AI concepts as inventory proof.
- Current EN/HI/Hinglish draft copy; independent native review and 140-language scope remain with multilingual PR.
- QA: npm run qa:shop-expansion; exact-head build, full existing regression and browser/live acceptance mandatory. No production changes until gates pass.
