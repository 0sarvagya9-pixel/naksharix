# NAKSHARIX — Consolidated Owner Approval & Production Cutover Package (2026-12-24)

This document consolidates every genuine owner approval and external operational dependency required to close **Stage 1**, **Stage 2**, **Stage 3**, and **VISUAL-01** across `0sarvagya9-pixel/naksharix`. Explicit owner authorization for Gate 1 (`backup`, `16 additive migrations`, `cutover`) and non-blocking deferrals for AdSense (`P3-ADS`) and remaining product photography are recorded; only missing external credentials/third-party portals remain below.

---

## Gate 1 — Production Code Cutover & Additive PostgreSQL 17 Migration

- **Current Live Production**: Branch `complete-production-polish` at `a65288a3a2763817d0aefa68420bae39742b6c05` (`0` commits ahead, `414` commits behind dev; `https://www.naksharix.com`).
- **Target Development Base**: Branch `development/seo-completion-20261204` (`b49c6f84ad964b404df8d0de6288999dcc8e7ef6` + Five-Gate closure PR on `work/five-gate-release-closure-20261224`, verified engineering receipt `PASS_EXACT_COMBINED_ENGINEERING` run `51620217533`, `Stage 3 Commercial Launch QA` run `51620217470`, PG17 16-migration upgrade rehearsal `PASS_STAGE12_PRODUCTION_UPGRADE_REHEARSAL` run `51580901981`).
- **Fresh Pre-Cutover Encrypted Backup (`main`)**: Run `51630347777` (`ad65897d3d7c8e216949813a248470d55e8bc0bf`, `restore_verified`, `12/12` manifest sections matched on 2026-12-24 17:02 UTC).
- **Schema Delta**: `User.preferredUiLocale`, `DigitalPackageOrder.documentLocale`, `AstrologerProfile.credentialDocument`, `PujaPartner.credentialDocument`, and 6 additive models (`PublicSearchSource`, `PublicSearchApplicationRun`, `PublicSearchPlacement`, `PublicSearchDocument`, `PreviewAnswerAlias`, `ProviderCredentialDocument`).

### Exact Ordered Additive Migrations (16 Directories)

| # | Migration Directory | SHA-256 (`migration.sql`) |
|---|---|---|
| 01 | `20261201131500_global_ui_language_preference` | `a29dd761828bf0fc45abf80dbfae7ad51b914f1fe91944e80f20392efb57ee26` |
| 02 | `20261202080000_verified_search_placements` | `87019f9d08e7e6409d5164eae71ecafd29c654a64d1b90eabcce019e78bc5420` |
| 03 | `20261202080010_initial_verified_search_terms` | `ca279cb28cf053c25f605f47c7b95df66918826dde40617dec8950134b43bd80` |
| 04 | `20261202080020_search_result_descriptions` | `4a61d4d200a2ca43a368f2ddfb9928c3d61f0cb88c48b4e1bc7d7dac59fad9ac` |
| 05 | `20261202080030_refresh_verified_search_snapshot` | `d1aa96e91c91d8cde8786515a46ffefdbf145e375a89397f8e8c4bcd5afcb609` |
| 06 | `20261203153000_development_answer_aliases` | `1337c7e4a3e7c177ce6d8dd9289f3516a48173f96d4016ced00989600b50e6eb` |
| 07 | `20261203153500_development_topic_aliases` | `4a27295decbb310535886ebef0699a72a80f8441498fc8795f6d5b2d4dcbece4` |
| 08 | `20261203154500_additional_preview_answer_searches` | `a182a18dd42bf098815fa3b8d2c41b7849724f70a3f1368600b9fdd23c591626` |
| 09 | `20261203154500_business_document_locale` | `6bbbb2d8e66d515fafe3c1786c03fecb12e9ffbf3ffdcf236b70966632e5f4d9` |
| 10 | `20261203161000_protected_nakshatra_names` | `384fc58220441dddb9974108702cb82da2a5dc0a5ab236499829d2a06677a` |
| 11 | `20261203161500_verified_guide_name_variants` | `72e932fc559c512d1a190452a10c9d601a71feb6d9eb9889866b22e9ecf4f7de` |
| 12 | `20261203161600_five_shard_preview_questions` | `9f0ae69791c2a839fcbcfe034fe3914c2ce94ef6a965554477db826fb89a4330` |
| 13 | `20261203200000_application_search_placements` | `872fbd23fb1f507d1692472c4b4a177e459f74053d9163475ccc64bd76169df0` |
| 14 | `20261203200010_verified_application_search_terms` | `6fe3dab446889c2dc4a6605e0d3eb85ddf4df7ad25642d9ededd94eee064d97b` |
| 15 | `20261204041500_receipted_public_search_headings` | `4a8818a96d6a9ad6e1359a9dbf83f7e35ecc7a3178f41e0652e749b19131b395` |
| 16 | `20261205170000_provider_credential_documents` | `6d10e58fb868d6a328190087b0d45622360f84dfd3a9a2eb297449284a38a0c2` |

### Exact Non-Destructive Cutover Procedure (Authorized Operator Runbook)
> Owner authorization is explicitly granted; the sole remaining prerequisite is configuring `PRODUCTION_DATABASE_URL` and `PRODUCTION_DIRECT_URL` secrets under GitHub Settings -> Environments -> `Production` (or exporting them locally in an authorized shell). Never substitute `BACKUP_DATABASE_URL` (read-only backup role) for write migrations.

1. Fresh encrypted backup & isolated restore already verified today (`run 51630347777` on `main`, `12/12` sections matched). Re-run `gh workflow run free-encrypted-db-backup.yml --repo 0sarvagya9-pixel/naksharix --ref main` if >24h elapses before cutover.
2. Dry-run verified (`PASS_ADDITIVE_MIGRATION_DRY_RUN`, `16/16` SHA-256 digests). Once `PRODUCTION_DATABASE_URL` and `PRODUCTION_DIRECT_URL` are stored in the GitHub `Production` environment, run the one-click workflow:
   `gh workflow run gate1-production-cutover-migrations.yml --repo 0sarvagya9-pixel/naksharix --ref development/seo-completion-20261204 -f confirm_apply=YES_APPLY_16_MIGRATIONS`
   (Or run locally: `CONFIRM_PRODUCTION_ADDITIVE_MIGRATION=YES_APPLY_16_MIGRATIONS bash scripts/ops/apply-stage12-additive-migrations.sh`.)
3. Fast-forward promote `development/seo-completion-20261204` into `complete-production-polish` (`git push origin development/seo-completion-20261204:complete-production-polish` — verified `0` ahead / fast-forward clean).
4. Trigger `.github/workflows/production-acceptance.yml` on `complete-production-polish` (`gh workflow run production-acceptance.yml --repo 0sarvagya9-pixel/naksharix --ref complete-production-polish`) and confirm `https://www.naksharix.com/api/release`, `/api/health`, `/api/ops/readiness`, `/api/ai/status`, `/privacy` -> `/privacy-policy`, `/robots.txt`, and `/sitemap.xml`.
5. Rollback path: revert `complete-production-polish` / Vercel production alias to `a65288a3a2763817d0aefa68420bae39742b6c05` (all 16 migrations are additive and backward-compatible with `a65288a3`).

---

## Gate 2 — Regional Language Release Qualification (`S1-10` / `ML-08`, `S2-18`..`S2-19`)
- **Non-Blocking Cutover Rule**: All technical validation for `anp`, `bfy`, `bgc`, `bns`, `bra`, `kfy`, and `mwr` is complete (`qa-global-languages`, `qa-core-language-packs`, `qa-localization-protected-tokens`, `qa-regional-foundation`, `qa-stage2-mixed-context-closure`, `qa-pdf-common-script-font-fallback` PASS). These 7 held locales remain behind their existing release gates and **do not block platform cutover or verified languages**.
- Independent qualified native human review receipts and commercial reuse sign-offs are required before activating any held pack (`0` fabricated reviewers).

---

## Gate 3 — Commerce & Google Merchant Center (`S2-05`..`S2-07`)
- **Owner-Approved Exclusion (`OWNER_APPROVED_DEFERRED_NON_BLOCKING`)**: Remaining `60` owned active SKU photos and `100` planned SKU photo/supplier sets are explicitly deferred non-blocking by owner directive. Existing approved reference imagery is preserved; un-evidenced SKUs remain gated/non-orderable (`originalFiveViewSkuEvidence: 0`).
- Connect Google Merchant Center to `https://www.naksharix.com/merchant-feed.xml` once Gate 1 deploys `/merchant-feed.xml` and Merchant account access is available.

---

## Gate 4 — Providers, Live Razorpay & Android Play Signing (`S2-01`..`S2-04`, `S2-11`..`S2-13`, `S3-02`, `S1-05`)
- All provider/Puja/Razorpay sandbox/Android native/emulator checks pass on `b49c6f84` (`51620217533`).
- Onboard genuine verified astrologers/Pandits, configure Razorpay live subscription/mandate plans + controlled live INR 1 capture/refund E2E (`S3-02`), and supply Google Play production release keystore / EAS credentials for Play Store submission.

---

## Gate 5 — Search Console, White-Label & Commercial Launch (`S3-00`..`S3-09`, `S3-WL-TLS`, `P3-ADS`)
- **Owner-Approved Exclusion (`OWNER_APPROVED_DEFERRED_NON_BLOCKING`)**: Google AdSense `Ready` site approval and ad-unit IDs (`P3-ADS`) are explicitly excluded from mandatory cutover/engineering gates. Existing safe readiness gates remain code-intact and disabled (`ADSENSE_SITE_APPROVED=false`).
- **Business KPI Separation (`S3-08`)**: Software tracking & `/admin/revenue` `10,000` paid digital report sales milestone progress bar are verified; live market accumulation to `10,000` genuine captured non-refunded sales is a post-launch business KPI (non-blocking).
- Official Google Search Console verification (`#171`, `#65`, `#10`) and Vercel/DNS custom-domain TLS attachment for verified R31 white-label partners (`S3-WL-TLS`) remain post-cutover account operations.
