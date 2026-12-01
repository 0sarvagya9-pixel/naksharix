# NAKSHARIX AI marketing engine — isolated setup

Status: draft-only source implementation, independent of the production website. No automatic publishing, external email sending, ads, price changes, or database writes. No credentials in Git. Existing GSC/OpenSEO, Metricool Instagram, Brevo free account, and payment reconciliation are separate integrations.

## Start
Node.js 22+; no dependencies. From the repo root:

    node --test ops/marketing-engine/engine.test.mjs
    node ops/marketing-engine/engine.mjs --dry-run

The campaign queue is based on actual final Search Console data for 31 October–27 November 2026: 29 clicks / 1089 impressions. Existing 10,000 verified paid report purchase target. Not a sales guarantee.

## Safe API activation
1. Confirm the linked API organization's **active promotional grant, remaining balance, expiry and no separate paid balance/billing** in https://platform.openai.com/settings/organization/billing/overview. No auto recharge, no top-ups. Set an enforced spend limit and retain a buffer. Alerts alone are not limits; external calls by other workloads can consume credits.
2. Use only the existing owner-authorized project key via a private OS environment or secure secret manager as NAKSHARIX_MARKETING_OPENAI_API_KEY. Never paste it in source or outputs. If a key has been exposed, rotate it before production use; no replacement is created by this setup.
3. Use a private persistent NX_MARKETING_STATE_DIR directory. Copy grant.example.json there as grant.json. Enter the verified cycle ID, timestamps, remaining cents, caps, and actual confirmations. Do not enable until these are true. Initial proposed maximum: USD 1/day and USD 20/cycle; lower limits are accepted. This is a conservative local reservation cap, not a provider billing guarantee. The owner must verify actual grant and price for the chosen model.
4. Run one job explicitly, e.g.:

    node ops/marketing-engine/engine.mjs --execute --job seo-numerology-en

The engine reserves budget before the request and never retries automatically. Unknown outcomes retain the reservation and stop all further requests until reviewed. Use one runner and one persistent directory; do not copy/reset the ledger or delete locks without reconciling outstanding requests. For credit-only operation, keep the linked organization on the promotional grant without a paid fallback; if the configuration cannot be confirmed, leave disabled.
5. Each result is a private JSON or PNG DRAFT_REQUIRES_REVIEW. Review claims, visual rights, language, product availability and destination before use. Publish via the already authorized social/website workflow; consent and suppression must be verified before any marketing email. No personal customer records in generation prompts.

## Models and cost envelope
Text: gpt-6.1-terra, standard $1 input/$5 output per million tokens (checked 30 Nov 2026), fixed 2048 output tokens, bounded prompt, reserve 5 US cents per call. Image: gpt-image-2.6-flare, one low-quality 1024x1024 image, reserve 25 US cents; actual image usage and price vary. Estimates are not invoices. No tools, retries, paid media, or external provider fallback. Verify prices and model access again before enabling. No live API call has yet been authorized against a verified credit receipt.

## Connected channel checklist
OpenSEO project 47b1ffe8-221c-46cd-96b9-bed7a616652f: connected, free GSC property sc-domain:naksharix.com verified. Metricool brand 8326186: Instagram connected. Brevo free account: available, no naksharix.com sender found; configure verified business sender and permission/suppression sync first. GA4 read-only access: not verified; use native Google tools or approved free export, not paid GSC Wizard. Connect FB Page, YouTube, LinkedIn, Pinterest when applicable; no paid plans required unless explicitly approved. Existing Neon/Razorpay reconciliation remains authoritative for paid report counts. No WhatsApp paid messaging or advertising spend is authorized.

## QA
Offline tests use injected fake responses only; they verify guard behavior, not real model outputs, account balance, or external delivery. Initial queue is seeded from real data; all assets remain drafts until reviewed. Existing production deployment is unaffected. The branch disables Vercel automatic deployment for itself.

## Single live acceptance (01 Dec 2026)
The owner provided a $22 free-trial grant screenshot (expiry 04 Dec 2026), and separately verified the existing key with a successful direct Responses API call. The spending-limit switch was absent. A distinct manual preview-only text acceptance is allowed with one fixed SEO job, five-cent local reserve, current standard prices, 768 output tokens, no tools, no retry, and exact SHA permit. It uses the existing sensitive branch-scoped environment variable. The test is not a general spend-limit bypass; normal recurring jobs remain blocked without verified hard-limit or a separately approved and verified replacement policy. The permit must be disabled after the one deployment. No secrets or marketing drafts are published by this build. Actual grant deductions are not proven by token estimates. The ledger is private to the single build; do not reuse/redeploy the live permit.


## 01 Dec 2026 — persistent budget checkpoint and retired acceptance permits
The three actual Vercel build receipts verify 10 usable drafts, one unknown original video request, 11 historical reservations totaling $0.75, and $0.039714 estimated successful usage (not an invoice). The original failure remains fully reserved. The one-shot, batch and continuation live permits are retired; this branch's build is now offline only. Never rerun the old deployment SHAs or re-enable the acceptance permit.

Initialize a private **single-runner persistent** state directory once, outside the source tree, with `NX_MARKETING_STATE_DIR` set to an absolute path and `node ops/marketing-engine/budget-status.mjs --init-ledger`. This uses exclusive creation and will refuse to overwrite a ledger. The seed is reconstructed from verified build receipts. Back up the private ledger; never reset, delete or create a second runner. All recurring requests require the complete history, a current verified promotional grant, an enforced provider hard limit, and zero unresolved reservations. The unknown video request can be marked reconciled only with actual provider billing evidence in the private ledger (status reconciled, reconciliation kind provider-billing-receipt, evidence reference and checkedAt). No refund of the held five cents is assumed. Synthetic test fixtures are not proof of real reconciliation. A fresh cycle ID cannot replay historical jobs. No actual provider credit balance or enforceable hard limit is asserted. Do not schedule recurring calls until these gates are independently verified. New campaign IDs require editorial review. No paid fallback, recharge or publishing is enabled.


## Persistent runtime — 1 December 2026
The existing NAKSHARIX Neon database now contains the isolated `nx_marketing` schema, 11 inherited reservations (75 cents), an empty approved-job queue, and a disabled runtime control row. See `deploy/sql/20261201-marketing-runtime-ledger.sql`. Atomic PostgreSQL reservation locks the singleton control, checks exact history, current evidence, expiry, hard limit, remaining balance with $1 buffer, no paid fallback, no unresolved requests, caps and approval. All jobs remain draft-only. The original local-file runner is retained for offline tests but cannot make live requests. The private Node 22 database worker uses the pinned official Neon driver. Its initial recurring scope is text only; images require separate review. Run `node ops/marketing-engine/db-runtime/cli.mjs --status` with the existing private database configuration. Only after actual billing evidence and reconciliation, private authorized worker configuration, and distinct reviewed jobs are present, may `NX_MARKETING_RECURRING_ENABLE=true` and `--next` be used. Do not add fake evidence, reset history, or use a public API endpoint. Do not create a paid service or recharge. Preview acceptance reads aggregate state and tests the disabled DB guard; no OpenAI request. Do not confuse a verified reservation with an invoice. Two organic Instagram posts were scheduled through Metricool (448766219, 448766246) for 2–3 December at 10:00 IST; publication/delivery must be verified after the scheduled dates. Email consent count remains zero. LinkedIn and Facebook are separate owner-authorized channel work.


## 1 Dec 2026 — finite promotional-credit qualification
Owner provided current $21.96 balance, $0.04 reported spend, expiry 4 December, and no paid billing plan. Hard limit is not verified and is not marked verified. Separate credit-only control permits precisely two distinct text draft jobs, 5 cents reserve each, with all historical reserves retained and a combined 85-cent maximum. Evidence expires six hours after balance observation; stop conservatively before 4 December in India. Ordinary recurring runtime remains disabled. The old failed video is held, never marked reconciled. New unknown outcomes stop the batch. Exact SHA is required; the private preview explicitly runs the finite acceptance entrypoint, which closes its permit in finally. Default Vercel build does not run it. See migration. No payment details, recharge, or purchased credits are added. Future scheduled generation requires fresh evidence and separate durable worker configuration; a successful finite preview is not proof of unattended recurring execution.


### Preview command selection repair
Vercel used the repository build command rather than the requested per-deployment command in the first attempt. No provider calls or new ledger rows occurred; that permit was closed. The repository now selects finite live acceptance only for an exact enabled and unexpired database permit on this preview branch. Every other preview is offline database-only. Git automatic deployment remains disabled. The prior SHA must not be enabled again.
