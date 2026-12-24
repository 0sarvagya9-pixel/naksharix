# NAKSHARIX — Consolidated Owner Approval & Production Cutover Package (2026-12-24)

This document consolidates every genuine owner approval and external operational dependency required to close **Stage 1**, **Stage 2**, and **Stage 3** across `0sarvagya9-pixel/naksharix`. Ordinary development, bug fixes, isolated CI, and reversible staging verification do not require approval; only the irreversible or external items below require explicit owner action.

---

## Gate 1 — Production Code Cutover & Additive PostgreSQL 17 Migration

- **Current Live Production**: Branch `complete-production-polish` at `a65288a3a2763817d0aefa68420bae39742b6c05` (`https://www.naksharix.com`).
- **Target Development Base**: Branch `development/seo-completion-20261204` (`7fda192a190981256d55760c1bdd7f565c76bd37` + Stage 3 `S3-00`..`S3-09` closure branch `work/stage3-commercial-launch-20261224`, verified engineering receipt `PASS_EXACT_COMBINED_ENGINEERING`, zero dependency vulnerabilities, `/privacy` -> `/privacy-policy` redirect, PG17 16-migration upgrade rehearsal `PASS_STAGE12_PRODUCTION_UPGRADE_REHEARSAL`).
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

### Exact Non-Destructive Cutover Procedure (Requires Explicit Owner Approval)
1. Trigger manual `NAKSHARIX Free Encrypted PostgreSQL Backup` (`free-encrypted-db-backup.yml`) and confirm fresh restore watch green (`encrypted-recovery-watch.yml`).
2. Record Neon production baseline schema snapshot & row counts (`npm run qa:prod-db-readonly` with authorized read-only connection).
3. Run additive SQL migrations `01`–`16` against production Neon (and establish `_prisma_migrations` adoption per `docs/NAKSHARIX_DATABASE_MIGRATION_RECOVERY.md`; never run `prisma migrate reset` or `prisma db push --accept-data-loss`).
4. Promote verified `development/seo-completion-20261204` into `complete-production-polish`.
5. Run `.github/workflows/production-acceptance.yml` (`https://www.naksharix.com/api/release`, `/api/health`, `/api/ops/readiness`, `/api/ai/status`, `/privacy` -> `/privacy-policy`, canonical/sitemap/robots).
6. Rollback path: revert `complete-production-polish` alias in Vercel to `a65288a3a2763817d0aefa68420bae39742b6c05` (additive schema columns/tables are backward-compatible with `a65288a3a2`).

---

## Gate 2 — Multilingual & Issue #189 Native Reviewers (`S1-10` / `ML-08`, `S2-18`..`S2-19`)
- Supply independent qualified native human reviewers and signed review receipts with commercial reuse permission for `anp` (Angika), `bfy` (Bagheli), `bgc` (Haryanvi), `bns` (Bundeli), `bra` (Braj), `kfy` (Kumaoni), and `mwr` (Marwari), plus any additional non-released locales intended for activation (`137` held packs).
- Supply access to the private offline MT corpus (`920,829` / `394,297` drafts) if integration into public-safe packs is desired.

---

## Gate 3 — Shop Owned Photography & Google Merchant Account (`S2-05`..`S2-07`)
- Provide `60` owned 5-view SKU photographs (`5` views × `12` active orderable SKUs listed in `docs/STAGE12_MASTER_RECONCILIATION_20261224.md` Section 6).
- Provide supplier, stock, pricing, and owned/licensed photo evidence for the `100` planned SKUs (`64` have concept illustrations, `36` have none) before enabling checkout.
- Connect the live Google Merchant Center account to `/merchant-feed.xml`.

---

## Gate 4 — Live Providers, Razorpay Operations & Android Play Signing (`S2-01`..`S2-04`, `S2-11`..`S2-13`, `S1-05`)
- Onboard genuine verified astrologers and Pandit partners (with real credential verification, malware-scan policy, and privacy retention sign-off) before activating Puja bookings or expert services.
- Configure Razorpay live subscription plan/mandate IDs (`AI_MEMBERSHIP_SALES_ENABLED`) and authorize controlled live-mode INR 1 test capture/refund/webhook acceptance (`S3-02`).
- Provision production Android Play App Signing keystore / EAS credentials and run physical-device + Google Play submission (`mobile-app`).

---

## Gate 5 — Stage 3 Authority, Monetization & Commercial Growth (`S3-00`..`S3-09`, `S3-WL-TLS`, `P3-ADS`)
- The owner explicitly supplied `S3-00`..`S3-09` as the working Stage 3 execution baseline; engineering verification (`qa-stage3-release-candidate.mjs`, `qa-stage3-sales-goal.mjs`, `qa-p0-commercial-sensitivity.mjs`, `qa-stage3-15-reports-determinism.mjs`, `qa-stage3-network-device-a11y.mjs`, `.github/workflows/stage3-commercial-launch-qa.yml`) and the `10,000` genuine paid report sales goal tracker are implemented on the development candidate.
- External third-party & market-dependent approvals remain gated until genuinely achieved: Google AdSense `Ready` site approval + Google-certified EEA/UK/CH IAB-TCF CMP + numeric ad-unit IDs (`P3-ADS`), Vercel/DNS custom-domain attachment + TLS certificates for verified R31 white-label hosts (`S3-WL-TLS`), official Google Search Console property verification post-cutover (`#171`, `#65`, `#10`), and real market accumulation of `10,000` captured non-refunded digital report sales (`S3-08`).
