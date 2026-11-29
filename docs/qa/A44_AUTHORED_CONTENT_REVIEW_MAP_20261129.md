# A44 authored content and journey review map

## Purpose

The earlier 17-component operational inventory and subsequent five account components were deliberately bounded. This maintained inventory enumerates every Next.js page entry and its ancestor shell/error/loading entries, maps directly imported content and literal API paths, and includes interface components, API response contracts, report/learning/product copy, notification composition and native-mobile source candidates.

Run `node scripts/inventory-authored-content.mjs` from the repository root. The default output is `artifacts/language-review/authored-content-inventory.json`; `AUTHORED_CONTENT_INVENTORY_OUTPUT` may select a review artifact location. CI generates and retains the inventory for its actual checked-out source. No application, database, mailbox, provider, account or payment is contacted.

The artifact includes a SHA-256 manifest of every parsed source module. That manifest, not a manually maintained page count, identifies the exact source reviewed. Dynamic route patterns are recorded once; they do not imply that every production article, product, practitioner or customer record was inspected.

## Review sequence

1. Select a journey from `routes` and inspect its page body separately from shared translated navigation. Follow direct content dependencies, ancestor shells and literal API references. Computed URLs and dynamic data require explicit runtime review.
2. Review English, Hindi and Hinglish for the actual initial, empty, loading, error, retry, success, consent and revoked/expired states that the journey implements. Preserve stored identifiers and permissions while mapping human-visible statuses to copy.
3. Use `contentModules` to find authored text, possible response messages, mail composition and native-mobile candidates not limited to one page entry. A possible-message property can contain a technical value; it is a candidate for review, not an automatically confirmed untranslated string.
4. Use static test-source references to locate maintained harnesses, then attach their **executed** receipt and source revision. An import or a reference inside a test does not establish that a runtime case passed.
5. For database-backed journeys, collect an authorized content inventory without copying customer-entered personal data into the report. Source-only enumeration cannot certify stored CMS content or purchased lessons that originate outside the source tree.
6. Record independent native-language/editorial reviewer identity, exact source/PDF hashes, corrections and acceptance separately. Real localized mailbox receipts and physical-device/assistive-technology acceptance require their own evidence.

## Declared language is part of the product contract

The digital-package catalogue declares the business-name PDF, self-study course, study workbook and reference-calendar PDF as English products. Paid lessons use authored English chapters and cases. The fictional public report sample is also explicitly English. Translated controls do not make those bodies translated products; retain the disclosure until separately authored translations are approved.

Customer names and staff-authored records, product identifiers, consent versions, database enums, URLs, external-source titles and internal logs must not be mechanically translated. A raw enum displayed to a person still needs a human-readable localized label.

## Acceptance boundary

This completes a reproducible **source-entry and content-candidate inventory**, not global language acceptance. Locale markers, script counts and shared layout translations are signals only. The inventory reports zero independent approvals supplied by its generation. The original A44 criterion remains subject to complete rendered journeys, authored-content disposition, independent native-language approval and genuine localized delivery evidence where applicable.

No original requirement status, report content language, commercial flag or public claim is promoted by adding this map.
