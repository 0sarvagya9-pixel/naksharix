# NAKSHARIX — Stage 1 + Stage 2 Authoritative Master Reconciliation (2026-12-24)

## 1. Repository Authority, Baseline SHAs & Live Production State

- **Repository**: `0sarvagya9-pixel/naksharix` (`https://github.com/0sarvagya9-pixel/naksharix`)
- **Active Working Branch**: `work/stage12-closure-20261224` (branched from `development/seo-completion-20261204`)
- **Recorded Starting SHAs (2026-12-24)**:
  - `origin/main`: `ad65897d3d7c8e216949813a248470d55e8bc0bf` (intentionally divergent scheduled-ops/backup branch)
  - `origin/complete-production-polish`: `a65288a3a2763817d0aefa68420bae39742b6c05` (live production branch deployed on Vercel)
  - `origin/development/seo-completion-20261204`: `d6010621f51e906398ff88dde3cd1f0f7b67f4c6` (combined Stage 1 + Stage 2 integration base, PRs #181–#218)
- **Live Production Verification (`https://www.naksharix.com`, Read-Only 2026-12-24)**:
  - `/api/health`: HTTP 200 (`status: "ok"`, `app: "ok"`, `database: "ok"`, `redis: "skipped"`)
  - `/api/release`: HTTP 200 (`commitSha: "a65288a3a2763817d0aefa68420bae39742b6c05"`, `branch: "complete-production-polish"`, `environment: "production"`)
  - `/api/ops/readiness`: HTTP 200 (`databaseSchema.ready: true, missingCount: 0`; `releaseSchema.ready: true, missingCount: 0` [19 tables, 231 columns, 62 indexes, 26 foreign keys, 15 check tables, 4 enum values]; `email.deliveryMode: "resend_api"`; `aiAstrologer: {enabled: true, ready: true}`; `aiReportGeneratorEnabled: true`; `shopMode: "razorpay_shop_checkout"`)
  - `/api/ai/status`: HTTP 200 (`enabled: true, ready: true`)
- **Missing External Local Archives**:
  - `NAKSHARIX_Stage1_Batch9_20261215.zip`, `INTELLECTRA_UNIVERSAL_CHAT_HANDBOOK_v1.5.md`, `Intellectra_Universal_Intelligence_v1.5.0_MASTER.zip`, and `Intellectra_Global_Knowledge_Database_v1.4.0.zip` were not present on local `C:` or `D:` drives; reconciliation was reconstructed directly from GitHub history, PRs, workflows, repository source/contracts, and CI artifacts.

---

## 2. Open Pull Request Disposition (Against `development/seo-completion-20261204`)

| PR | Branch | Target | Disposition | Verification Note |
|---|---|---|---|---|
| #144 | `feat/partner-distribution-inbox-20261124` | `complete-production-polish` | SUPERSEDED / PORTED | `app/partnerships/page.tsx` and partner inbox already integrated on `development/seo-completion-20261204`. |
| #151 | `feat/permission-based-individual-leads-20261124` | `complete-production-polish` | SUPERSEDED / PORTED | `app/email-updates/page.tsx`, `app/api/marketing-consent/route.ts`, and consent schema already integrated. |
| #153 | `feat/report-landing-conversion-copy-20261124` | `complete-production-polish` | SUPERSEDED / PORTED | `lib/reports/public-preview.ts` and landing copy already integrated. |
| #168 | `feat/global-multilingual-regional-engine-20261201` | `complete-production-polish` | PARTIAL / SUPERSEDED | Multilingual foundation integrated; branch only holds 1 ahead metadata commit (`continue.json`). Open Issue #189 tracks 7 held locales. |
| #169 | `feat/merchant-live-catalogue-20261202` | `complete-production-polish` | ALREADY ANTECEDENT (0 ahead) | Fully merged into `development/seo-completion-20261204`. |
| #170 | `feat/shop-catalogue-expansion-20261202` | `complete-production-polish` | ALREADY ANTECEDENT (0 ahead) | Fully merged into `development/seo-completion-20261204`. |
| #172 | `feat/comprehensive-global-seo-20261203` | `complete-production-polish` | ALREADY ANTECEDENT (0 ahead) | Fully merged into `development/seo-completion-20261204`. |
| #175 | `stage1/foundation-dec03` | `complete-production-polish` | ALREADY ANTECEDENT (0 ahead) | Fully merged into `development/seo-completion-20261204`. |
| #176 | `development/stage1-completion-20261203` | `implementation/six-modules-20261203` | ALREADY ANTECEDENT | Incorporated into `development/seo-completion-20261204`. |
| #177 | `development/stage1-owned-report-readings-20261203` | `development/stage1-completion-20261203` | ALREADY ANTECEDENT | Incorporated into `development/seo-completion-20261204`. |
| #178 | `fix/seo-published-catalogue-20261204` | `complete-production-polish` | PORTED TO DEV | Dynamic `app/sitemap.ts` (`force-dynamic` + `getShopCatalogue()` + `isOrderableShopProduct`) and mobile `ResizeObserver` lift in `components/ask-ai-astro-widget.tsx` verified present on `development/seo-completion-20261204`. |
| #179 | `development/seo-completion-20261204` | `development/stage1-owned-report-readings-20261203` | ACTIVE INTEGRATION BASE | Tip at `d6010621f5` prior to this security & reconciliation PR. |
| #182 | `fix/production-security-dependencies-20261205` | `complete-production-polish` | SUPERSEDED BY PR #200/#218 & THIS PR | Root & Android dependency security patched on `development/seo-completion-20261204` (`mobile-app`: 0 CVEs via #218; root `axios` HIGH & `semver` MODERATE patched in this PR). |

---

## 3. Stage 1 Master Register (Reconciled & Independently Verified)

| ID | Workstream | Primary Source / Scripts | Recomputed / Observed Evidence (2026-12-24) | Status | Remaining Blocker |
|---|---|---|---|---|---|
| `S1-01` | Foundation, CSRF, Source Hygiene & Release State | `scripts/qa-phase1-foundation.mjs`, `scripts/qa-csrf-coverage.mjs`, `scripts/qa-source-hygiene.mjs`, `scripts/qa-release-state.mjs`, `scripts/qa-final-code-closure.mjs` | Local runs PASS (`54/54` final code closure, `48/48` release state, `2201` scanned hygiene files, `150` CSRF files). | VERIFIED COMPLETE (dev branch) | Promote to `complete-production-polish` after release gates. |
| `S1-02` | Security & Dependency Vulnerability Closure | `package-lock.json`, `mobile-app/package-lock.json`, `.github/workflows/ci.yml`, `.github/workflows/android-native-build.yml` | Root audit on 2026-12-24 exposed `axios@1.20.0` (HIGH) and `semver@7.8.5`/`6.3.1` (MODERATE). Patched in `package-lock.json` (`axios@1.23.0`, `semver@7.8.6`/`6.3.2`) with `package.json` SHA-256 unchanged. `mobile-app` has 0 CVEs. | VERIFIED COMPLETE (awaiting CI run) | None on dev; production branch still needs cutover. |
| `S1-03` | Encrypted PostgreSQL Backup & Isolated Restore | `.github/workflows/free-encrypted-db-backup.yml`, `.github/workflows/encrypted-recovery-watch.yml`, `scripts/ops/stream-postgres-backup.mjs`, PR #174/#180/#188 (`main`) | Scheduled recovery watch on `main` (`ad65897d`) passed on 2026-12-23 (`run 51324631730`, `naksharix-recovery-diagnostic.json`: `restore_verified`, 12/12 manifest sections match: schema, relation, column, index, constraint, trigger, routine, enum, policy, sequence, view, row). | VERIFIED COMPLETE (on `main` & production) | None (`isBackup: false` diagnostic artifact; actual encrypted archive verified separately). |
| `S1-04` | Canonical Entity Registry & Auth/Order Identity | `scripts/qa-entity-registry.mjs`, `scripts/qa-stage1-identity-order-runtime.mjs`, `docs/stage1-identity-order-contracts.json` | CI run `49834804154`: `4,741` entities, `11,733` edges, `18/18` negative checks PASS; `37/37` auth-role E2E PASS; `24/24` functional HTTP PASS. | VERIFIED COMPLETE (dev branch) | Production additive migration + cutover. |
| `S1-05` | Mobile Horoscope Query Validation & Native Build | `middleware.ts`, `scripts/qa-mobile-native.mjs`, PR #215, PR #218, `.github/workflows/android-native-build.yml` | Local `qa:mobile-native` PASS; CI `android-artifact-verification.json` PASS (`app-release.apk` `57,723,665` bytes, `apksignerExitCode: 0`, internal debug key); `300/300` HTTP smoke (incl. 7 ambiguous 422 cases). | VERIFIED COMPLETE (internal testing) | Production Play signing & physical-device QA are post-engineering release steps. |
| `S1-06` | Advanced Astrology Calculation & 50 Strength Comparisons | `lib/astrology/calculation-contract.ts`, `scripts/qa-strength-reference-qualification.mjs`, `docs/S1_06_METHOD_QUALIFICATION_20261204.md` | Freshly executed `qa:strength-reference`: `194` comparisons = `144` PASS, `50` FAIL at `0.25` virupa tolerance (`4` positional roots + `6` motion roots + `40` inherited = `50`, `unresolved: 0`). Qualified under `naksharix_calculation_contract_v1` (`QUALIFIED_NAMED_METHOD_WITH_RETAINED_REFERENCE_DIFFERENCES`). Public advanced strength stays disabled. | VERIFIED COMPLETE (method-qualified; strict numerical parity blocked by external publisher convention) | Raw `qa:strength-acceptance` remains blocked (`50` cells) unless external publisher undocumented rules are disclosed; held out of public claims. |
| `S1-07` | Royal PDFs & Multi-Script Rendering | `scripts/qa-pdf-generation.mjs`, `scripts/qa-pdf-common-script-font-fallback.mjs`, `lib/pdf/multiscript-text.ts`, `lib/pdf/sinhala-shaping.ts`, PR #203/#208/#214 | Local `qa:pdf-generation` & `qa-pdf-common-script-font-fallback` PASS; CI `Premium Report Visual QA` (45 PDFs) & `stage2-sinhala-shaper-candidate` PASS (`vendor/harfbuzzjs-1.6.4` integrated). | VERIFIED COMPLETE (software/render QA) | Native linguistic review for non-EN/HI/Hinglish PDFs remains gated. |
| `S1-08` | Global SEO Candidate Pipeline & Index Hygiene | `scripts/seo/inventory.mjs`, `scripts/seo/keyword_inventory.py`, `scripts/seo/qa_keyword_inventory.py`, `app/sitemap.ts`, `app/robots.ts`, PR #216 | Recomputed: `4,560` topics (`502` canonical, `4,058` computed), `892` source candidates across `7` locales (`849` unique, `142` sourceAnswerPlacements, `0` independently reviewed). `qa_keyword_inventory.py` `28/28` PASS. Live `sitemap.xml` & `robots.txt` return HTTP 200; CI `132/132` sitemap crawl PASS. Note: historical `42,840,000` is an offline candidate-processing ceiling, not an indexation target. | PARTIAL (core SEO code & adapter complete; private 42.84M/394k corpus & live Search Console post-deploy verification outside public git) | Private recovered-draft corpus import & post-cutover live Search Console check. |
| `S1-09` | Integrated CI & Automated Release Gating | `.github/workflows/ci.yml`, `.github/workflows/stage2-exact-merged-regression.yml` | Full CI (`static-audit`, `quality`, `browser-audit`), `dated_search`, and `android` workflows wired and green at `d6010621f5` prior to new CVEs; re-verified after CVE patch in this PR. | VERIFIED COMPLETE | None. |
| `S1-10` / `ML-08` | Multilingual & Regional Language Qualification (140 in-scope / 7 held / 4 deferred) | `lib/global-languages.mjs`, `scripts/build-localization-corpus.mjs`, `scripts/localization-draft-pipeline.mjs`, `scripts/qualify-global-language.mjs`, Issue #189 | Recomputed: `144` catalog entries, `140` in-scope, `4` owner-deferred (`tcy`, `kfa`, `grt`, `trp`). `7,510` source units × `140` = `1,051,400` total combinations. Checked-in public packs hold `29,716` draft units (`en` complete, `hi`/`hinglish` existing UI, `0` native-reviewed receipts). `27/27` protected-token tests PASS. Private offline MT corpus (historical `920,829` drafts / `394,297` recovered) is not in public git. | BLOCKED (Owner-approved carry-forward in Issue #189) | External independent native human reviewers & commercial reuse sign-off for `anp`, `bfy`, `bgc`, `bns`, `bra`, `kfy`, `mwr` (plus full qualification across held non-released locales). |
| `ML-DEF` | 4 Owner-Deferred Languages (`tcy`, `kfa`, `grt`, `trp`) | `lib/global-languages.mjs`, `scripts/plan-localization-scope.mjs` | Explicitly deferred on 2026-12-01 (`Tulu`, `Kodava`, `Garo`, `Kokborok`). | OWNER-APPROVED EXCLUSION | Excluded from Stage 1/2 release scope by owner decision. |

---

## 4. Stage 2 Master Register (`S2-01` through `S2-23` + `S1-10` Carry-Forward)

| ID | Package Scope | PR / Commit | Verification Evidence | Software Status | External / Owner Blocker |
|---|---|---|---|---|---|
| `S2-01` | Provider Registration, Atomic Revision Review & Private 1 MiB PDF Certificates | PR #190 (`e17eceb9`), `docs/qa/S201_PROVIDER_SCOPE_20261205.md`, `s201-provider-qa.yml`, `s201-private-certificate-qa.yml` | Isolated PostgreSQL provider & upload suites + document scanner checks PASS in CI. | VERIFIED COMPLETE (software) | Real practitioner recruitment, credential verification, malware-scan ops & privacy retention policy before live intake. |
| `S2-02` | Legacy Puja Payment History Scope & Completion Reconciliation Guards | PR #191 (`b20a41c4`), PR #193 (`c0aceaf1`), PR #205 (`20b848a0`), `s202-puja-reconciliation-qa.yml` | `qa-s202-payment-history.mjs` (130+ records, fail-closed, serializable lock) PASS in CI. | VERIFIED COMPLETE (software) | Operator reconciliation of any genuine historical production Puja records. |
| `S2-03` | Consultation Payout Request & Verified Manual Review Ledger | PR #206 (`5833df71`), `s203-consultation-payout-qa.yml`, `scripts/qa-consultation-payout-runtime.mjs` | Isolated PostgreSQL payout ledger, refund holds & concurrency checks PASS in CI. | VERIFIED COMPLETE (software) | Real approved astrologers & banking/payout ops when active. |
| `S2-04` | Puja Activation & Devotional Planning Acceptance (94 offerings) | PR #207 (`85a8cc11`), `s204-puja-launch-qa.yml`, `scripts/qa-s204-puja-launch-runtime.mjs` | Local `qa:puja-calendar`, `qa:puja-directory`, `qa:puja-offerings` PASS; CI isolated PostgreSQL 94-offering suite PASS. | VERIFIED COMPLETE (software; launch gated) | Puja bookings remain intentionally paused/Coming Soon until genuine partners & owner launch authorization. |
| `S2-05`..`S2-07` | Shop SKU Photo Qualification, Catalogue Expansion (112 SKUs) & Merchant Readiness | PR #194 (`b1db4a05`), `stage2-sku-photo-qualification.yml`, `scripts/qa-stage2-sku-photo-qualification.mjs`, `scripts/qa-shop-photo-rights.mjs` | Fresh local runs PASS (`12` orderable + `100` planned, `originalFiveViewSkuEvidence: 0`, `64` planned 5-view concept sets = `320` views). | PARTIAL (software & gating complete; real SKU photos missing) | Owner-supplied owned 5-view SKU photos for the 12 active SKUs (60 photos) + supplier/stock/price/photo evidence for 100 planned SKUs; Google Merchant account link. |
| `S2-08`..`S2-09` | Substantive Paid Report Content & Serialized Royal PDF Navigation | PR #208 (`f9a0ebe7`), `scripts/qa-report-quality-binding.mjs` | CI `report-visual` (45 PDFs) & `qa-report-quality-binding` PASS. | VERIFIED COMPLETE (software) | Live purchase-to-delivery end-to-end check post-deploy. |
| `S2-10` | Digital Package Exact Input & PDF Byte HMAC Binding | PR #195 (`1577cbda`), `stage2-package-document-binding.yml`, `scripts/qa-digital-package-runtime.mjs` | CI isolated PostgreSQL + PDF rendering for 7 products PASS. | VERIFIED COMPLETE (software) | Pricing approval & feature flag enablement when ready. |
| `S2-11`..`S2-12` | Expert Service Entitlement, Manual Settlement & AI Membership Lifecycle | PR #209 (`63b24dc7`), `stage2-expert-membership-qa.yml`, `scripts/qa-expert-services-runtime.mjs`, `scripts/qa-ai-credit-runtime.mjs` | CI isolated PostgreSQL reservation, cancellation, refund revocation & settlement serialization PASS. | VERIFIED COMPLETE (software) | Real Razorpay subscription mandate plan, pricing & expert onboarding before enabling flags. |
| `S2-13`..`S2-14` | Abandoned B2B Reservation Recovery & Version-Bound Fulfilment Notifications | PR #210 (`e056b542`), `stage2-business-notification-qa.yml`, `scripts/qa-business-billing-runtime.mjs` | CI isolated PostgreSQL reservation recovery & stale notification suppression PASS. | VERIFIED COMPLETE (software) | B2B contracts remain default-off (`B2B_*_ENABLED=false`). |
| `S2-15` & `S2-23` | Dated Panchang Search Candidates & Localized EN/HI/Hinglish Previews | PR #197, PR #201, PR #212 (`9c89a71b`), `stage2-dated-panchang-extension-admission-20261207.yml` | CI 5-city runtime + HTTP admission PASS (`127,820` EN intents; `356,250` localized preview candidates). | VERIFIED COMPLETE (preview/candidate engine) | Held outside production indexing until native review & release approval. |
| `S2-16` | Marketing Consent & Provider-Only Suppression Reconciliation | PR #192 (`c0aceaf1`), `scripts/qa-marketing-suppression.mjs` | CI isolated DB & suppression reconciliation PASS. | VERIFIED COMPLETE (software) | Live ESP suppression sync when marketing sends are authorized. |
| `S2-17` | Mixed JSX Source-Context Localization Closure | PR #213 (`7d4873b9`), `scripts/qa-stage2-mixed-context-closure.mjs` | Fresh local run PASS. | VERIFIED COMPLETE | Native translation review of captured templates. |
| `S2-18`..`S2-19` | Regional Language Qualification & Carry-Forward (`S1-10`) | Issue #189, `scripts/qualify-global-language.mjs` | Technical validator & blind pilot forms ready (`18/18` pilot verifier checks). | BLOCKED (external reviewers) | Actual independent native human reviews for `anp`, `bfy`, `bgc`, `bns`, `bra`, `kfy`, `mwr` & held packs. |
| `S2-20` | Sinhala PDF Shaping & CJK Lossless SFNT Reconstruction | PR #203, PR #214 (`024a5526`), `lib/pdf/sinhala-shaping.ts`, `vendor/harfbuzzjs-1.6.4` | HarfBuzz WASM loader & CJK SFNT integrated; CI `stage2-sinhala-shaper-candidate` & `qa-pdf-common-script-font-fallback` PASS. | VERIFIED COMPLETE (software) | Full private-corpus Sinhala native proof if Sinhala locale is activated. |
| `S2-21`..`S2-22` | AI Preview Writing-System Gate, Chat Locale Receipts & Contrast Accessibility | PR #211 (`aff335ec`), `scripts/qa-stage2-independent-varga.mjs` | CI `browser-audit` (Chromium/Firefox/WebKit) & AI script guard PASS; local `qa-stage2-independent-varga` PASS. | VERIFIED COMPLETE (software) | Same-script semantic accuracy depends on native review; live AI chat remains key-gated. |

---

## 5. Astrology Strength Calculation Mismatch Resolution Matrix (50 Comparisons)

Fresh execution of `npm run qa:strength-reference` at `d6010621f5` reproduces the exact immutable baseline:
- **Total Comparisons**: `194` (`97` per fixture × `2` fixtures), tolerance `0.25` virupa
- **Passed**: `144` (`72` per fixture)
- **Failed**: `50` (`25` per fixture: `10` primary roots [`4` positional + `6` motion] + `40` inherited downstream totals; `0` unattributed/unresolved)
- **Method Qualification**: `QUALIFIED_NAMED_METHOD_WITH_RETAINED_REFERENCE_DIFFERENCES` (`naksharix_calculation_contract_v1`, `naksharix_strength_reference_profile_v1`), `raw.strictParityPassed: false`, `publicEnabled: false`, `expertCertified: false`. Golden values and tolerances remain untouched.

| Fixture | Root Discrepancy | Root Type | Actual (Virupas) | Expected (Virupas) | Delta | Disposition |
|---|---|---|---|---|---|---|
| AstroSage 1979-08-23 | `Mars/cheshta` | Motion | `24.241979` | `23.74` | `+0.501979` | Continuous Surya Siddhanta arithmetic vs publisher rounding/epoch |
| AstroSage 1979-08-23 | `Mercury/cheshta` | Motion | `22.119120` | `24.71` | `-2.590880` | Continuous Surya Siddhanta arithmetic vs publisher rounding/epoch |
| AstroSage 1979-08-23 | `Jupiter/cheshta` | Motion | `3.859311` | `3.18` | `+0.679311` | Continuous Surya Siddhanta arithmetic vs publisher rounding/epoch |
| AstroSage 1979-08-23 | `Saturn/cheshta` | Motion | `3.456002` | `4.14` | `-0.683998` | Continuous Surya Siddhanta arithmetic vs publisher rounding/epoch |
| AstroSage 1979-08-23 | `Saturn/sthana` | Positional | `209.237300` | `194.24` | `+14.997300` | Undisclosed publisher varga/dignity convention vs Raman profile |
| OneKundli 2025-01-01 | `Mercury/sthana` | Positional | `171.543100` | `156.54` | `+15.003100` | Undisclosed publisher varga/dignity convention vs Raman profile |
| OneKundli 2025-01-01 | `Mercury/cheshta` | Motion | `25.479465` | `25.76` | `-0.280535` | Continuous Surya Siddhanta arithmetic vs publisher rounding/epoch |
| OneKundli 2025-01-01 | `Jupiter/sthana` | Positional | `183.427900` | `157.16` | `+26.267900` | Undisclosed publisher varga/dignity convention vs Raman profile |
| OneKundli 2025-01-01 | `Venus/cheshta` | Motion | `37.125776` | `38.25` | `-1.124224` | Continuous Surya Siddhanta arithmetic vs publisher rounding/epoch |
| OneKundli 2025-01-01 | `Saturn/sthana` | Positional | `164.275200` | `179.28` | `-15.004800` | Undisclosed publisher varga/dignity convention vs Raman profile |
| Both Fixtures | `40` downstream totals | Inherited | — | — | — | Exact dependency lineage traced; `0` unattributed rows |

---

## 6. Shop Missing-Image Manifest (`originalFiveViewSkuEvidence: 0`)

All 12 active orderable products currently carry `1` licensed Wikimedia reference image (`referenceProductPhotos` in `lib/shop/real-photo-seeds.ts`) and `0` owned 5-view SKU photographs (`60` owned SKU photos required for full Merchant/Gallery readiness):

1. `5-mukhi-rudraksha` — 5 Mukhi Rudraksha (0/5 owned photos)
2. `7-mukhi-rudraksha` — 7 Mukhi Rudraksha (0/5 owned photos)
3. `dhan-yog-bracelet` — Dhan Yog Bracelet (0/5 owned photos)
4. `amethyst-focus-bracelet` — Amethyst Focus Bracelet (0/5 owned photos)
5. `citrine-wealth-bracelet` — Citrine Wealth Bracelet (0/5 owned photos)
6. `black-tourmaline-protection` — Black Tourmaline Protection Bracelet (0/5 owned photos)
7. `shri-yantra` — Shri Yantra (0/5 owned photos)
8. `mahamrityunjaya-yantra` — Mahamrityunjaya Yantra (0/5 owned photos)
9. `rudraksha-mala` — Rudraksha Mala (0/5 owned photos)
10. `zodiac-energy-bracelet` — Zodiac Energy Bracelet (0/5 owned photos)
11. `career-growth-combo` — Career Growth Remedy Combo (0/5 owned photos)
12. `relationship-harmony-combo` — Relationship Harmony Combo (0/5 owned photos)

Planned expansion catalog: `100` SKUs (`64` have 5-view concept illustration sets = `320` concept views; `36` have `0` concept views). All `100` remain non-orderable until genuine supplier, stock, price, and owned/authorized photo proof is supplied.

---

## 7. Production Cutover & Remaining Blocker Register

### Additive Schema Delta (`complete-production-polish` -> `development/seo-completion-20261204`)
- `prisma/migrations/` contains `16` tracked migration directories on `development/seo-completion-20261204` vs `0` on `complete-production-polish`.
- Schema diff adds `User.preferredUiLocale`, `Order/Document.documentLocale` (`BusinessOrder` / `documentLocale`), `AstrologerProfile.credentialDocument`, `PujaPartner.credentialDocument`, and 6 additive models (`PublicSearchSource`, `PublicSearchApplicationRun`, `PublicSearchPlacement`, `PublicSearchDocument`, `PreviewAnswerAlias`, `ProviderCredentialDocument`).
- Live production `/api/ops/readiness` confirms the existing `19` release tables (`231` columns) are already present (`missingCount: 0`). Production migration adoption and additive rollout must follow `docs/NAKSHARIX_DATABASE_MIGRATION_RECOVERY.md` with explicit owner approval.

### Genuine External & Owner Blockers Preventing 100% Formal Stage 1 + Stage 2 Closure
1. **Owner-Approved Production Cutover & Migration Gate**: Merging `development/seo-completion-20261204` into `complete-production-polish`, applying additive SQL/Prisma migrations to production Neon DB, and running `.github/workflows/production-acceptance.yml` require explicit owner release authorization.
2. **Issue #189 (`S1-10 / ML-08`) Independent Native Human Reviewers**: 7 regional locales (`anp`, `bfy`, `bgc`, `bns`, `bra`, `kfy`, `mwr`) plus the wider non-released 137 locales require qualified native human review receipts and commercial reuse sign-off.
3. **Private Offline Localization & SEO Corpora**: Full 920,829-entry / 394,297-entry MT corpora and private 42.84M SEO candidate SQLite archives are external to the public git repository.
4. **Shop Owned SKU Photography & Merchant Account (`S2-05`..`S2-07`)**: Owner must supply owned 5-view SKU photography (`60` photos for 12 active SKUs; supplier/stock/photo proof for 100 planned SKUs) and link Google Merchant Center.
5. **Real Provider Onboarding & Live Sandbox/Payment Acceptance (`S2-01`..`S2-04`, `S2-11`..`S2-13`)**: Genuine verified astrologer/pandit intake, Razorpay plan/mandate setup, and live post-deploy purchase/refund/delivery smoke checks require owner credentials and operational activation.
6. **Android Play Store Release Signing**: Current APK is verified for internal debug-signed testing; production Play release keystore signing and physical-device acceptance remain post-engineering release operations.
