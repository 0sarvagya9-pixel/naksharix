# Public-copy review import

Owner scope: 140 entries, four deferred. This workflow is **preview only**, not full language qualification or production release.

1. Regenerate the actual source corpus and current registry. Use the scoped public review queue as a reviewer aid, not as approval. Ordinary candidates are in `packs`. The `conflictPacks` entries include the source digest and candidate variants so reviewers can choose or correct the translation.
2. A qualified independent reviewer supplies a JSON receipt with schemaVersion 1, purpose NATIVE_PUBLIC_COPY_REVIEW, exact locale, corpusSha256, independentReview true, reviewer, reviewBasis, and entries containing id, sourceSha256, text, textSha256 and decision APPROVED. The receipt may correct a candidate. Missing, duplicate, deferred, stale, unsafe or conflicting approvals fail closed.
3. Execute `python scripts/compile-public-review-packs.py --corpus CORPUS.json --registry REGISTRY.json --receipts RECEIPTS_DIR --out lib/localization/public-copy-reviewed.json` from the repository root. The compiler records source and receipt hashes, removes reviewer names from client bundles and never authorizes release.
4. Commit the compiled artifact only with genuine review evidence. Run `python scripts/compile-public-review-packs.py --self-test` and `node scripts/qa-public-localization-copy.mjs`.
5. Current runtime uses reviewed public labels only inside a permitted preview. All production, PDF, AI credit, account, payment and email contracts remain unchanged. The original independent module/route and functional qualification gates still apply.

The initial checked-in pack is empty: no review approvals have been supplied. A synthetic test receipt is not review evidence.
