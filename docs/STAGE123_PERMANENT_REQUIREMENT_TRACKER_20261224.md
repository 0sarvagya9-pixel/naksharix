# NAKSHARIX — Permanent Stage 1 + Stage 2 + Stage 3 Requirement Tracker (2026-12-24)

## 1. Execution & Governance Baseline

- **Repository**: `0sarvagya9-pixel/naksharix`
- **Verified Engineering Base**: `development/seo-completion-20261204` (`16286fb9f67a0ec1a9c51d340029082bfdb93b6f`, PR #219 merged, `PASS_EXACT_COMBINED_ENGINEERING` run `51562547529`)
- **Active Release Candidate Branch**: `work/stage123-closure-20261224`
- **Live Production Branch**: `complete-production-polish` (`a65288a3a2763817d0aefa68420bae39742b6c05` — untouched pending owner cutover)
- **Scheduled Ops Branch**: `main` (`ad65897d3d7c8e216949813a248470d55e8bc0bf` — untouched)
- **Missing External Inputs**: `NAKSHARIX_Stage1_Batch9_20261215.zip`, `INTELLECTRA_UNIVERSAL_CHAT_HANDBOOK_v1.5.md`, `Intellectra_Universal_Intelligence_v1.5.0_MASTER.zip`, `Intellectra_Global_Knowledge_Database_v1.4.0.zip`, and any off-repo Stage 3 feature specification beyond the three Stage 3 operational boundaries present in repo source.

Permitted Requirement States: `NOT_STARTED`, `PARTIALLY_IMPLEMENTED`, `IMPLEMENTED_UNVERIFIED`, `VERIFIED_ENGINEERING_COMPLETE`, `PRODUCTION_ACCEPTANCE_PENDING`, `VERIFIED_COMPLETE`, `BLOCKED_EXTERNAL_DEPENDENCY`, `OWNER_APPROVED_EXCLUSION`.

---

## 2. Eighteen-Team Assignment Matrix

| Team | Domain Ownership | Assigned Requirement IDs |
|---|---|---|
| Team 01 — Program Governance | Requirements recovery, reconciliation, approval packages | All `S1-*`, `S2-*`, `S3-*` governance |
| Team 02 — Architecture | Multi-stage boundaries, Next.js routing, feature flags | `S1-01`, `S1-04`, `S3-WL-TLS` |
| Team 03 — Backend | APIs, astrology handlers, B2B/expert/package ledgers | `S1-04`, `S2-01`..`S2-14`, `S2-21` |
| Team 04 — Frontend | UI/UX, responsive layout, WCAG accessibility | `S2-17`, `S2-22`, `A08`, `A13`, `A40`..`A43`, `A52` |
| Team 05 — Astrology | Ephemeris, Dasha, D9/D10, Panchang, 194 strength checks | `S1-06`, `S2-22` (`A02`..`A04`, `A21`..`A22`) |
| Team 06 — Linguistics | 144-language registry, 7 held regional locales, tokens | `S1-10` / `ML-08`, `S2-17`..`S2-19`, `ML-DEF` |
| Team 07 — Reports | Royal PDF, 45 variants, Sinhala HarfBuzz, CJK SFNT | `S1-07`, `S2-08`..`S2-10`, `S2-20` |
| Team 08 — SEO | Canonical URLs, sitemap, Search Console, Panchang SEO | `S1-08`, `S2-15`, `S2-23`, `#171`, `#65` |
| Team 09 — Commerce | 12 active + 100 planned SKUs, Merchant feed, photos | `S2-05`..`S2-07` (`A28`) |
| Team 10 — Puja Operations | Provider onboarding, 94 offerings, booking lifecycle | `S2-01`, `S2-02`, `S2-04` (`A23`..`A27`) |
| Team 11 — Payments | Razorpay orders, webhooks, payouts, refunds, mandates | `S1-04`, `S2-02`, `S2-03`, `S2-11`..`S2-13`, `S3-02` |
| Team 12 — Mobile | Android Expo/RN app, Hermes bundle, APK, privacy link | `S1-05`, `S2-MOBILE` |
| Team 13 — Security | Auth, CSRF, RBAC, dependency CVEs, private PDF scan | `S1-02`, `S1-04`, `S2-01`, `S2-16` |
| Team 14 — Database | Prisma 16 migrations, PG17 upgrade rehearsal, backups | `S1-03`, `S2-DB`, `A01`, `A48` |
| Team 15 — DevOps | GitHub Actions, Vercel Preview, uptime/recovery watch | `S1-09`, `#124`, `#10` |
| Team 16 — Stage 3 Specialists | Live settlement/fulfilment, WL hosting/TLS, AdSense/CMP | `S3-02`, `S3-WL-TLS`, `P3-ADS` |
| Team 17 — Independent QA | Deterministic, PostgreSQL 17, 3-browser & Android QA | Cross-stage `qa:all`, `ci.yml`, `stage2-exact-merged-regression.yml` |
| Team 18 — Release Management | Production cutover, migration execution, post-deploy smoke | Production promotion of `complete-production-polish` |

---

## 3. Stage 1 Permanent Register

| ID | Description | Authority | Files / Scripts | Team | Commit / Evidence | Disposition | Blocker |
|---|---|---|---|---|---|---|---|
| `S1-01` | Foundation, CSRF, i18n safety, source hygiene & release state | `docs/WORLDCLASS_ACTION_REGISTER_20261124.md` | `scripts/qa-phase1-foundation.mjs`, `scripts/qa-csrf-coverage.mjs`, `scripts/qa-source-hygiene.mjs`, `scripts/qa-release-state.mjs`, `scripts/qa-final-code-closure.mjs` | Team 02, Team 17 | `16286fb9` (`CI 51562554763`) | `PRODUCTION_ACCEPTANCE_PENDING` | Promote to `complete-production-polish`. |
| `S1-02` | Dependency vulnerability closure (root + Android) | `package-lock.json`, `mobile-app/package-lock.json`, PR #218, PR #219 | `npm audit --omit=dev --audit-level=high`, `npm audit` | Team 13 | `8f7ebeb5` / `16286fb9` (`0` CVEs in root & `mobile-app`) | `PRODUCTION_ACCEPTANCE_PENDING` | Promote to `complete-production-polish`. |
| `S1-03` | Encrypted PostgreSQL backup & isolated restore | `.github/workflows/free-encrypted-db-backup.yml`, `.github/workflows/encrypted-recovery-watch.yml` | `scripts/ops/stream-postgres-backup.mjs`, `scripts/ops/check-encrypted-recovery.mjs` | Team 14 | `main` `ad65897d` (run `51324631730`, `12/12` manifest sections) | `VERIFIED_COMPLETE` | Legacy Vercel Hobby Sandbox (`#124`) quota-blocked; GitHub encrypted recovery active. |
| `S1-04` | Canonical entity registry (`4,741` entities), Auth & Order contracts | `docs/stage1-identity-order-contracts.json` | `scripts/qa-entity-registry.mjs`, `scripts/qa-stage1-identity-order-runtime.mjs` | Team 02, Team 03 | `16286fb9` (`4,741` entities, `11,733` edges, `37/37` auth E2E) | `PRODUCTION_ACCEPTANCE_PENDING` | Additive DB migration + production cutover. |
| `S1-05` | Mobile horoscope query guard & Android v2 internal APK | PR #215, PR #218, `mobile-app/` | `middleware.ts`, `mobile-app/app.json`, `scripts/qa-mobile-native-v2.mjs` | Team 12 | `16286fb9` (`51562554421` + privacy-policy fix on this branch) | `PRODUCTION_ACCEPTANCE_PENDING` | Production Play Store release keystore & store submission. |
| `S1-06` | Advanced astrology calculation & 194 strength comparisons | `docs/S1_06_METHOD_QUALIFICATION_20261204.md` | `lib/astrology/calculation-contract.ts`, `scripts/qa-strength-reference-qualification.mjs` | Team 05 | `16286fb9` (`144` PASS, `50` FAIL [`4` pos + `6` motion + `40` inherited], `0` unresolved) | `VERIFIED_ENGINEERING_COMPLETE` | Undisclosed external publisher convention; public advanced strength held disabled. |
| `S1-07` | Royal PDFs & multi-script rendering (45 variants + 15 samples) | `docs/ROYAL_REPORT_GENERATION_AND_QUALIFICATION.md` | `scripts/qa-pdf-generation.mjs`, `lib/pdf/multiscript-text.ts` | Team 07 | `16286fb9` (run `51562554488` `report-visual` PASS) | `PRODUCTION_ACCEPTANCE_PENDING` | Native linguistic sign-off for held non-EN/HI/Hinglish editions. |
| `S1-08` | Global SEO candidate pipeline, sitemap, `/privacy` redirect & Search Console | Issue `#171`, `scripts/seo/inventory.mjs`, `next.config.mjs` | `app/sitemap.ts`, `app/robots.ts`, `scripts/seo/keyword_inventory.py`, `scripts/qa-http-smoke.mjs` | Team 08 | `16286fb9` (`4,560` topics, `892` source candidates, `28/28` unit tests, `132/132` sitemap crawl) | `PARTIALLY_IMPLEMENTED` | Private `42.84M` offline corpus + live post-cutover Search Console & `#65` / `#171` rollout. |
| `S1-09` | Integrated CI & exact combined regression gating | `.github/workflows/ci.yml`, `.github/workflows/stage2-exact-merged-regression.yml` | `ci.yml`, `stage2-exact-merged-regression.yml` | Team 15 | `16286fb9` (8/8 workflows, 34 check runs PASS) | `VERIFIED_COMPLETE` | None. |
| `S1-10` / `ML-08` | 140-language scope & 7 held regional locales (`anp`, `bfy`, `bgc`, `bns`, `bra`, `kfy`, `mwr`) | Issue `#189`, `lib/global-languages.mjs` | `scripts/build-localization-corpus.mjs`, `scripts/qualify-global-language.mjs`, `scripts/localization-draft-pipeline.mjs` | Team 06 | `16286fb9` (`7,510` units × `140` = `1,051,400`, `29,716` checked-in drafts, `0` native reviews) | `BLOCKED_EXTERNAL_DEPENDENCY` | Independent qualified native human reviewers + commercial reuse sign-off + private MT archive. |
| `ML-DEF` | Four owner-deferred languages (`tcy`, `kfa`, `grt`, `trp`) | `lib/global-languages.mjs`, `scripts/plan-localization-scope.mjs` | `lib/global-languages.mjs` | Team 06 | `16286fb9` | `OWNER_APPROVED_EXCLUSION` | Excluded by owner on 2026-12-01. |

---

## 4. Stage 2 Permanent Register (`S2-01` through `S2-23` + `S1-10` Carry-Forward)

| ID | Description | Authority | Files / Scripts | Team | Commit / Evidence | Disposition | Blocker |
|---|---|---|---|---|---|---|---|
| `S2-01` | Provider registration, atomic review & 1 MiB private PDF certificates | PR #190, `docs/qa/S201_PROVIDER_SCOPE_20261205.md` | `app/api/provider-credential-document/**`, `scripts/qa-s201-provider-db.mjs`, `scripts/qa-s201-document-upload-db.mjs` | Team 10, Team 13 | `16286fb9` (isolated PG17 + ClamAV QA PASS) | `VERIFIED_ENGINEERING_COMPLETE` | Real practitioner intake, credential review & malware/retention ops. |
| `S2-02` | Legacy Puja payment history scope & completion reconciliation guards | PR #191, #193, #205 | `scripts/qa-s202-payment-history.mjs` | Team 10, Team 11 | `16286fb9` (130+ records PG17 PASS) | `VERIFIED_ENGINEERING_COMPLETE` | Operator reconciliation of any genuine legacy production Puja records. |
| `S2-03` | Consultation payout request & verified manual review ledger (`A49`) | PR #206 | `scripts/qa-consultation-payout-runtime.mjs` | Team 11 | `16286fb9` (isolated PG17 PASS) | `VERIFIED_ENGINEERING_COMPLETE` | Real approved astrologers & manual transfer ops. |
| `S2-04` | Puja launch gates & 94-offering planning runtime | PR #207 | `scripts/qa-s204-puja-launch-runtime.mjs`, `qa:puja-*` | Team 10 | `16286fb9` (94 offerings PG17 PASS) | `VERIFIED_ENGINEERING_COMPLETE` | Puja bookings intentionally paused until real partner contracts & owner authorization. |
| `S2-05`..`S2-07` | Shop SKU photo metadata unification, 112-item catalogue & Merchant feed | PR #194, `docs/MERCHANT_FEED_OPERATIONS.md` | `scripts/qa-stage2-sku-photo-qualification.mjs`, `scripts/qa-shop-expansion.mjs`, `scripts/qa-merchant-feed-http.mjs` | Team 09 | `16286fb9` (`12` active + `100` planned, `originalFiveViewSkuEvidence: 0`) | `PARTIALLY_IMPLEMENTED` | Owner-supplied 5-view photos for 12 active SKUs (60 photos), supplier/price/photo proof for 100 planned SKUs, Merchant Center account link. |
| `S2-08`..`S2-09` | Substantive paid report content & serialized Royal PDF navigation | PR #208 | `scripts/qa-report-quality-binding.mjs`, `scripts/qa-royal-report-matrix.mjs` | Team 07 | `16286fb9` (45 PDFs + PG17 PASS) | `PRODUCTION_ACCEPTANCE_PENDING` | Live post-cutover purchase-to-delivery acceptance. |
| `S2-10` | Digital package exact input & PDF byte HMAC binding (`R06`..`R10`, `R26`, `R28`) | PR #195 | `scripts/qa-digital-package-runtime.mjs` | Team 03, Team 07 | `16286fb9` (7 products, 14 PDFs PG17 PASS) | `VERIFIED_ENGINEERING_COMPLETE` | Owner pricing approval & feature flags. |
| `S2-11`..`S2-12` | Expert entitlement, manual settlement & AI membership lifecycle (`R11`..`R13`, `R17`) | PR #209 | `scripts/qa-expert-services-runtime.mjs`, `scripts/qa-ai-credit-runtime.mjs` | Team 03, Team 11 | `16286fb9` (isolated PG17 PASS) | `VERIFIED_ENGINEERING_COMPLETE` | Real Razorpay subscription plan/mandate & expert onboarding. |
| `S2-13`..`S2-14` | Abandoned B2B billing reservation recovery & fulfilment notice version binding (`R30`..`R34`) | PR #210 | `scripts/qa-business-billing-runtime.mjs`, `scripts/qa-business-integrations-runtime.mjs` | Team 03 | `16286fb9` (isolated PG17 PASS) | `VERIFIED_ENGINEERING_COMPLETE` | B2B feature flags remain off pending commercial contracts. |
| `S2-15` & `S2-23` | Dated Panchang English & localized search preview candidates | PR #197, #201, #212 | `scripts/qa-dated-panchang-*.mjs` | Team 08 | `16286fb9` (`51562554542` 5-city runtime + HTTP PASS) | `VERIFIED_ENGINEERING_COMPLETE` | Held outside production indexing until native review & release approval. |
| `S2-16` | Marketing consent & provider-only suppression reconciliation (`A38`) | PR #192 | `scripts/qa-marketing-suppression.mjs` | Team 13 | `16286fb9` (isolated PG17 PASS) | `VERIFIED_ENGINEERING_COMPLETE` | Live ESP suppression sync when email marketing activates. |
| `S2-17` | Mixed JSX source-context localization closure | PR #213 | `scripts/qa-stage2-mixed-context-closure.mjs` | Team 06 | `16286fb9` (PASS) | `VERIFIED_ENGINEERING_COMPLETE` | Native review of captured templates. |
| `S2-18`..`S2-19` | Regional language qualification & `S1-10` carry-forward (7 held locales) | Issue `#189` | `scripts/qualify-global-language.mjs`, `scripts/localization-stage12-pilot.py` | Team 06 | `16286fb9` (`18/18` pilot verifier checks) | `BLOCKED_EXTERNAL_DEPENDENCY` | Independent native human reviewers & commercial reuse permission. |
| `S2-20` | Sinhala PDF HarfBuzz WASM shaping & CJK lossless SFNT reconstruction | PR #203, #214, #219 | `lib/pdf/sinhala-shaping.ts`, `lib/pdf/cjk-sfnt.ts`, `vendor/harfbuzzjs-1.6.4` | Team 07 | `16286fb9` (CI `wasm-shaping` & `qa-stage2-cjk-sfnt` PASS) | `VERIFIED_ENGINEERING_COMPLETE` | Full private-corpus Sinhala native review before locale activation. |
| `S2-21`..`S2-22` | AI preview writing-system gate, chat locale receipts, D9/D10 & contrast A11y | PR #198, #211 | `scripts/qa-stage2-independent-varga.mjs`, `tests/e2e/` | Team 04, Team 05 | `16286fb9` (3-browser E2E + 864 varga comparisons PASS) | `PRODUCTION_ACCEPTANCE_PENDING` | Same-script semantic accuracy depends on native review. |
| `S2-DB` | Production-to-Development 16-migration additive schema upgrade | `prisma/migrations/` | `scripts/qa-stage12-production-upgrade-rehearsal.sh`, `.github/workflows/stage12-migration-upgrade-rehearsal.yml` | Team 14 | Authored on `work/stage123-closure-20261224` (rehearsed on PG17) | `PRODUCTION_ACCEPTANCE_PENDING` | Owner authorization to execute additive migrations on Neon production. |

---

## 5. Stage 3 Recovered Boundaries & Missing Authority Register

Exhaustive search across all branches, tags, issues, PRs, and git history confirmed **no separate Stage 3 feature specification document (`S3-01`, `S3-03+`) exists in the repository**. The three explicit Stage 3 operational boundaries present in checked-in specifications are tracked below without inventing unapproved requirements:

| ID | Description | Source of Authority | Current Software Foundation | Team | Disposition | Exact Missing Authority / External Gate |
|---|---|---|---|---|---|---|
| `S3-02` | External capture-to-inbox delivery, gateway settlement, processed live refunds & commercial fulfilment | `docs/stage1-identity-order-contracts.json:29` | Razorpay order/verify/webhook, signed refund revocation, Resend HTTPS email, R2/S3 storage & order recovery implemented and isolated-DB tested. | Team 11, Team 16 | `BLOCKED_EXTERNAL_DEPENDENCY` | Live Razorpay capture/settlement/refund test authorization, live inbox receipt verification (`#10`), and real fulfilment logistics (`A20`, `A28`, `A50`). |
| `S3-WL-TLS` | Hosting attachment, TLS provisioning & live public serving for verified R31 white-label custom hostnames | `docs/qa/r31-white-label-acceptance.md:13` | `app/api/partner-site`, `next.config.mjs` `x-naksharix-public-site` rewrite, `B2B_WHITE_LABEL_PUBLIC_HOSTS`, DNS TXT verification & PNG brand normalization implemented and PG17-tested. | Team 02, Team 16 | `BLOCKED_EXTERNAL_DEPENDENCY` | Vercel/DNS custom-domain attachment, TLS certificate issuance, real B2B partner license contracts & enabling `B2B_*` flags. |
| `P3-ADS` | Phase 3 monetization: AdSense site approval, Google-certified regional IAB-TCF CMP & manual ad units | `lib/ops/three-phase-acceptance.ts:82-96`, `app/ads.txt` | `ads.txt`, `/advertising`, readiness-gated ad slots, and `/admin/readiness` Phase 3 tracker implemented and static-tested. | Team 08, Team 16 | `BLOCKED_EXTERNAL_DEPENDENCY` | Google AdSense dashboard `Ready` approval, Google-certified IAB-TCF CMP deployment for EEA/UK/CH, and numeric Google ad-unit IDs. |
| `S3-SPEC` | Any additional Stage 3 product features outside `S3-02`, `S3-WL-TLS`, and `P3-ADS` | Missing from public GitHub repo (`0` milestones, `0` Stage 3 spec files) | Cannot be invented without owner specification. | Team 01, Team 16 | `NOT_STARTED` | Owner must supply the authoritative Stage 3 specification document if additional Stage 3 features exist outside the repository. |
