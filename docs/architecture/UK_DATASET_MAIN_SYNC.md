# UK Business Counts dataset — main-synced successor

Date: 2026-12-09
Status: `DATASET_PORTED_INVENTORY_RECONCILED_CI_PENDING`

## Dataset

Source: ONS UK Business Counts 2026, via Nomis local-units series `NM_141_1`.

- 4 nations represented: England, Scotland, Wales, Northern Ireland.
- 361 local authorities in the source dataset.
- 31,335 candidate indexable UK URLs; exact export against `origin/main` confirms 0 already present and 31,335 net-new.
- UK metadata explicitly declares `serie: NM_141_1` and `unidade: local units`.
- The ONS rounded/suppressed size-band semantics are retained; size bands are not used to infer missing values.

## Combined candidate inventory

- Brazil: 28,853 URLs.
- United States: 91,497 URLs (76,430 net new against main, confirmed by the exact exporter run on PR #259).
- United Kingdom: 31,335 URLs (exact against the dataset snapshot; net-new reconciliation is running on this branch).
- Combined: 151,685 candidate URLs, 16 shards (0–15); shards 0–14 contain 10,000 URLs and shard 15 contains 1,685.
- No Asia URLs are included.

## Port and validation

This branch ports the data files from PR #222 onto the main-synced chain, updates the generated snapshot and SEO runbook, and adds exact UK URL reconciliation against `origin/main`. Static sitemap parity tests now assert both the US and UK sub-inventories separately as well as the combined total.

PR #222's previous review thread about UK sitemap parity is resolved on its source branch. The successor CI must independently re-run the parity test and `test:seo` on this exact head.

## Publication boundary

Generated and validated inventory is not evidence of publication or indexation. No GSC submission, IndexNow submission, KV write, Worker deployment, production deployment, or route change is performed here.