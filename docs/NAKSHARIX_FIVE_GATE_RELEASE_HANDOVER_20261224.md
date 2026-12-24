# NAKSHARIX — Five-Gate Final Release Package & Operational Handover (2026-12-24)

## 1. Deployed vs. Release Candidate Identity

| Branch / Target | Commit SHA | Status |
|---|---|---|
| Live Production (`complete-production-polish`, `https://www.naksharix.com`) | `a65288a3a2763817d0aefa68420bae39742b6c05` | Live serving HTTP `200` on `/api/health`, `/api/release`, `/api/ops/readiness`; `0` commits ahead, `414` commits behind `development/seo-completion-20261204`. |
| Verified Development Checkpoint (`development/seo-completion-20261204`) | `b49c6f84ad964b404df8d0de6288999dcc8e7ef6` | `38/38` check runs settled (`34` success, `4` expected skipped, `0` failed); `PASS_EXACT_COMBINED_ENGINEERING` (`51620217533`) + `Stage 3 Commercial Launch QA` (`51620217470`). |
| Scheduled Ops & Encrypted Recovery (`main`) | `ad65897d3d7c8e216949813a248470d55e8bc0bf` | Fresh encrypted backup & isolated restore drill PASS (`51630347777`, `2026-12-24T17:02:53Z`). |
| Five-Gate Closure PR Candidate (`work/five-gate-release-closure-20261224`) | Pending PR #223 merge | Adds `scripts/ops/apply-stage12-additive-migrations.sh` + updated Five-Gate handover & owner-approved exclusion dispositions. |

## 2. Owner-Approved Non-Blocking Exclusions (`OWNER_APPROVED_DEFERRED_NON_BLOCKING`)

| Item | Disposition | Enforcement / Guard Preservation |
|---|---|---|
| **Google AdSense Approval & Ad-Unit IDs (`P3-ADS`)** | `OWNER_APPROVED_DEFERRED_NON_BLOCKING` | Existing AdSense integration preserved (`app/ads.txt`, `/advertising`, `components/adsense/educational-ad.tsx`), fail-closed disabled (`ADSENSE_SITE_APPROVED=false`, `ADSENSE_CMP_VERIFIED=false`, `ADSENSE_ENABLE_SERVING=false`). Not required for cutover or engineering closure. |
| **Remaining Product Photography (`60` active SKU photos + `100` planned SKU sets, `S2-05`..`S2-07`)** | `OWNER_APPROVED_DEFERRED_NON_BLOCKING` | Approved reference imagery preserved; un-evidenced SKUs remain gated/non-orderable (`originalFiveViewSkuEvidence: 0`). Never fabricated. |
| **10,000 Paid Digital Report Sales Target (`S3-08`)** | Ongoing Business KPI (Non-Blocking for Software Completion) | Counter (`countLiveReportOrders`, `summarizeReportSalesGoal`, `PAID_REPORT_SALES_TARGET=10000`, `/admin/revenue`) implemented and verified; actual customer orders (`0 -> 10,000`) accrue post-launch without synthetic orders. |

## 3. Gate-by-Gate Consolidated Evidence

- **Gate 1 — Backup, Migration Executor & Cutover Readiness**:
  - Fresh pre-cutover encrypted PostgreSQL backup & isolated restore verified on `main` (`ad65897d`, Run `51630347777`, `2026-12-24T17:02:53Z`, `restore_verified`, `12/12` manifest sections `match`).
  - PG 17 production-to-development 16-migration upgrade rehearsal verified (`51580901981`, `PASS_STAGE12_PRODUCTION_UPGRADE_REHEARSAL`, `16/16` additive SQL migrations, `75/75` table restore parity, zero Prisma diff).
  - Fail-closed production additive executor authored at `scripts/ops/apply-stage12-additive-migrations.sh` (`--dry-run` verifies all 16 SHA-256 digests and zero destructive SQL; live execution requires explicit `CONFIRM_PRODUCTION_ADDITIVE_MIGRATION=YES_APPLY_16_MIGRATIONS` and authorized Neon write `DATABASE_URL` held outside GitHub/local environment).
- **Gate 2 — Regional Language Release Qualification (`anp`, `bfy`, `bgc`, `bns`, `bra`, `kfy`, `mwr`)**:
  - Technical QA green (`qa-global-languages`, `qa-core-language-packs`, `qa-localization-protected-tokens`, `qa-regional-foundation`, `qa-stage2-mixed-context-closure`, `qa-pdf-common-script-font-fallback`).
  - Held locales remain gated behind existing language release flags without blocking verified languages (`en`, `hi`, `hinglish`) or platform deployment; native human review receipts remain tracked in `docs/STAGE123_PERMANENT_REQUIREMENT_TRACKER_20261224.md`.
- **Gate 3 — Commerce & Merchant Feed (`S2-05`..`S2-07`)**:
  - All 11 Commerce/Merchant QA suites (`qa-commerce-admission`, `qa-commerce-enquiry`, `qa-shop-photo-rights`, `qa-shop-market-pricing`, `qa-shop-expansion`, `qa-merchant-feed`, `qa-stage2-sku-photo-qualification`, `qa-organic-shop-sales`, `qa-predeploy-commerce`, `qa-public-commerce-resilience`, `qa-country-shipping`) exited `0`.
  - Live `https://www.naksharix.com/merchant-feed.xml` currently returns HTTP `404` on pre-cutover `a65288a3` and activates upon Gate 1 cutover; Google Merchant Center account linking requires owner portal credentials.
- **Gate 4 — Providers, Razorpay Sandbox & Android**:
  - All 10 payment/Puja/mobile QA scripts + `mobile-app` `qa:native` + `mobile-app` `audit` (`0` vulnerabilities) exited `0`; post-merge `51620217533` passed `android / android-internal-apk` + `installed-emulator` (with `/privacy-policy` URL alignment).
  - Live practitioner verification, Razorpay live mandate/capture E2E (`S3-02`), and Google Play production signing keystore (`eas credentials`) remain external owner credential/operational gates.
- **Gate 5 — SEO, Search Console, White-Label, Analytics & Stage 3 (`S3-00`..`S3-09`)**:
  - Post-merge `Stage 3 Commercial Launch QA` (`51620217470`) and `Stage 2 exact merged development regression` (`51620217533`) passed on `b49c6f84` (`PASS_EXACT_COMBINED_ENGINEERING`, `PASS_STAGE3_RELEASE_CANDIDATE_MANIFEST`, `PASS_STAGE3_15_REPORTS_QUALIFICATION`, `PASS_STAGE3_NETWORK_DEVICE_A11Y`, `373`-check unit economics model).
  - Root `package.json` SHA-256 preserved byte-identical (`77de3644645a7886af6e4ecdd5629f69f2de3a15305d83665379ab0188ec331b`); `npm audit --omit=dev --audit-level=high`: `0` vulnerabilities.
  - Note on local vs. CI difference: `qa-business-white-label-defaults.mjs` checks Linux/CI font stream SHA-256 (`cef62964...`), which passes on Ubuntu CI (`51620217533`), while Windows font rendering yields a different PDF stream hash with identical pages/annotations/receipt.

## 4. Genuine External Dependencies Remaining (Blocked Only on External Credentials / Humans)

1. **Neon Production DB Write Execution (`DATABASE_URL`) + Git/Vercel Cutover (`complete-production-polish`)**: Local `vercel` token is invalid and no production Neon write credential exists in GitHub Secrets/environment. Operator executes `scripts/ops/apply-stage12-additive-migrations.sh` against production Neon, promotes `development/seo-completion-20261204` → `complete-production-polish`, and runs `production-acceptance.yml`.
2. **Issue `#189` Native Human Reviewers (`Gate 2`)**: Authentic human review & commercial reuse sign-off for held regional locales (`anp`, `bfy`, `bgc`, `bns`, `bra`, `kfy`, `mwr`) and private MT archive recovery.
3. **Google Merchant Center, Google Search Console & R31 White-Label Custom Domain TLS (`Gates 3 & 5`)**: Authenticated Google portal setup post-cutover and Vercel/DNS custom-domain attachment (`S3-WL-TLS`).
4. **Live Practitioners, Razorpay Live Capture/Refund (`S3-02`) & Play Release Keystore (`Gate 4`)**: Owner/operator credentials and live transaction authorization.
5. **10,000 Genuine Paid Digital Report Sales (`S3-08`)**: Ongoing real customer demand metric (`0 -> 10,000`).

## 5. Production Operational Cutover & Rollback Runbook

```bash
# 1. Verify dry-run of all 16 additive migration SHA-256 digests and destructive-SQL guards
bash scripts/ops/apply-stage12-additive-migrations.sh --dry-run

# 2. Export authorized production DATABASE_URL (never commit or log) and apply 16 additive migrations
export DATABASE_URL="postgresql://..."
export CONFIRM_PRODUCTION_ADDITIVE_MIGRATION="YES_APPLY_16_MIGRATIONS"
bash scripts/ops/apply-stage12-additive-migrations.sh

# 3. Promote verified development branch into production (fast-forward clean: 0 commits ahead on prod)
git push origin development/seo-completion-20261204:complete-production-polish

# 4. Run live production acceptance workflow
gh workflow run production-acceptance.yml --repo 0sarvagya9-pixel/naksharix --ref complete-production-polish
```

**Rollback**: If `production-acceptance.yml` fails after cutover, revert the Vercel production alias / `complete-production-polish` branch to `a65288a3a2763817d0aefa68420bae39742b6c05` (all 16 migrations are purely additive and backward-compatible with `a65288a3`).
