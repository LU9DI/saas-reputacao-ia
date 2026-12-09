# UK Business Counts dataset — main-synced successor

Date: 2026-12-09
Status: `UK_DATA_PORTED_INVENTORY_RECONCILED_CI_PENDING`

## Source

- Office for National Statistics / Nomis, dataset `NM_141_1` (local units / workplaces).
- Reference year: 2026.
- Input rows recorded: 6,162,270.
- Authorities in the dataset: 361 across England, Scotland, Wales and Northern Ireland.
- Published categories after coverage filtering: 112.

## Candidate URL inventory

- Snapshot reports 31,335 UK indexable URLs.
- The current `main` branch has no `indice/data-uk/meta.json`; the matching UK baseline is empty.
- Exact exporter run `48368854409`: 31,335 current UK URLs - 0 existing in `origin/main` = **31,335 unique new UK URLs**.
- This resolves the earlier estimate: 27,633 understated the unique UK inventory by 3,702.
- Combined snapshot: 28,853 BR + 91,497 US + 31,335 UK = 151,685 URLs, 16 shards.

## Validation

- Full UK sitemap parity test and SEO integration tests are included from the reviewed #222 branch.
- `.github/workflows/uk-inventory-reconciliation.yml` runs the actual exporter against `origin/main`, checks `current - baseline = unique new`, and uploads the resulting blocks. It uses `/tmp/gsc-export`, allowed by `validarDestino`.
- The runbook's production availability gate derives all shards from `ceil(snapshot.urls.total / 10,000)` and does not rely on a fixed five-shard list.

## Boundaries

No production deployment, KV writes, Worker deploy, GSC submission, IndexNow submission or merge.

Artifact SHA-256: `401335b50bf48d4bf26ae5497bf1c87beedf8ef0ce764c0ba665183682e7b3c6` (retained until 2027-01-08).
