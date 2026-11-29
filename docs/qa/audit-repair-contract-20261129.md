# 29 November audit repair acceptance contract

Baseline: `10e56b542d6c9e33e3d4124a16ae510a457ee699`. These changes address the nine findings from the 28 November deployment audit and the remaining scoped account/practitioner language gaps in A44. The original 102-requirement acceptance register is not replaced by individual test counts.

| Finding | Change | Required regression evidence |
| --- | --- | --- |
| NEW-01 | Retire the legacy professional registration POST and route both old page aliases through canonical signup, verification and profile continuation. | Actual API/middleware contracts, no session or registration side effects from the retired route, canonical transaction/quota tests, and six compiled-page OTP continuation journeys. |
| NEW-02 | Use readable foreground/surface pairs for cream and navy content, repair overbroad legacy selectors, preserve both themes and approved imagery. | Actual rendered contrast in both themes, all reported route families, open language menus, calculator feedback, learning feedback and enabled AI states. |
| NEW-03 | Use a modal navigation dialog with focus entry, boundary wrapping, background inertness and Escape/focus return. | Native Tab/Shift+Tab and Escape in Chromium and Firefox in all three languages. |
| NEW-04 | Search actual public tools, report topics, active shop products and public articles with localized input, matching and empty states. | Distinct Kundli/Rudraksha results, real GET submissions, unmatched/empty queries, all locales, active-product filtering and unavailable catalogue handling. |
| NEW-05 | Distinguish a malformed JSON request body from an application SyntaxError. | Client parse errors 400, schema errors 422, genuine failures 500 and transient persistence errors 503; preserve localized auth responses. |
| NEW-06 | Complete language listbox keyboard navigation and focus handling. | Selected-option entry, arrows/Home/End, selection, Escape and focus return, including inside the navigation dialog. |
| NEW-07 | Keep the root main landmark and replace nested page/component main wrappers without changing their classes. | One `main#main-content`, preserved skip target and layout, and no duplicate-main violations across affected routes. The standalone global error document retains its own main. |
| NEW-08 | Compact the header when actual text/control widths no longer fit; size the drawer with font-relative units and reflow footer columns. | Native Firefox textZoom 2 with unchanged viewport, actual control-center hit tests and footer text-range checks. Normal 100% layout must retain the approved footer columns. CSS scaling is not equivalent evidence. |
| NEW-09 | Share explicit annual calendar month labels across the server and browser instead of independently formatting ICU month names. | Twelve SSR/client labels agree, Hindi October is stable, sign selection remains functional and no hydration mismatch occurs in Chromium/Firefox. |

## Additional scoped A44 work

Dashboard, profile, practitioner navigation, the application button and account menu now use shared English/Hindi/Hinglish copy. Account timestamps explicitly state IST; stored birth civil dates/times remain unchanged. Unknown role/status/error values use controlled translated fallbacks. Ownership queries, feature gates, payloads and guardian/refund/download restrictions remain covered by the account workspace regression.

The previously documented English-only admin diagnostic email copy is also localized. The single diagnostic and all eleven suite messages follow the existing saved language cookie; a malformed preference safely falls back to English. Suite subjects retain the established `[NAKSHARIX REAL EMAIL TEST n/11]` prefix while the category suffix and message body use the selected language. Canonical category identifiers, response/receipt contracts, fixed server-owned recipient selection, admin authorization, strict mode-only request schema, advisory locking, quotas, pacing and idempotency keys remain unchanged. Audit metadata records the language; no browser-provided destination or message body is accepted.

The focused actual-route/Resend-serialization check passes 20 cases covering 36 core localized payloads, cookie fallback, canonical receipts, unchanged idempotency namespaces and refusal paths. Existing email acceptance (48 cases), deferred routes/pages (82 + 27), delivery (12 checks) and nonpayment guards also pass. These runs intercept identity, persistence and provider HTTP and send no real email. They establish technical localized diagnostic copy, not independent native-language review or actual mailbox delivery; A44 remains partial under its original complete journey requirement.

## Reproducible checks

- `npm run qa:registration-json-contract`
- `npm run qa:public-search`
- `npm run qa:annual-rules`
- `npm run qa:account-workspace`
- `node scripts/qa-diagnostic-email-locales.mjs`
- `node scripts/qa-account-workspace.mjs --browser`
- `node scripts/qa-registration-continuation-browser.mjs` with a disposable local Next server
- `node scripts/qa-navigation-accessibility.mjs` with a disposable local Next server and the pinned Firefox binary
- The browser release suite includes `readable-surfaces.spec.ts` and `search-and-annual.spec.ts` alongside the existing regression suite.

The registration browser harness intercepts provider/persistence responses. It establishes real page, form and OTP continuation behavior without creating accounts or sending messages; it is not merchant/email acceptance. Its loopback origin is normalized to localhost to agree with Next middleware redirects while preserving the strict same-origin request allowlist.

## Acceptance boundaries

No new schema migration, commercial feature activation, prices, payment credentials or customer data changes are part of these repairs. Original strength reference tolerance, fixture values and strict qualification remain intact. Independent practitioner/native-language approval and genuine authorized merchant-to-inbox receipts remain separate original acceptance conditions. Failed earlier diagnostic runs must remain distinguishable from the final built-source results; a source token check or a successful diagnostic process alone does not close a rendered or commercial gate.
