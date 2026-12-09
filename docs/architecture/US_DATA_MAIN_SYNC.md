# US CBP dataset — main-synced successor

Date: 2026-12-09  
Status: `PORT_COMPLETE_CI_PENDING`

## Scope

This branch is stacked on `fix/indice-us-segmentos-main-sync` (PR #258), which is a clean port of PR #219 onto current `main`. It ports the reviewed US CBP dataset and code changes from PR #220 without changing or closing the original PR.

## Dataset facts

Source: U.S. Census Bureau, County Business Patterns 2023.

- Input rows read: `1,100,961`.
- In-scope CBP records: `186,988`.
- Configured NAICS segments: 149.
- Published segments after the minimum-coverage filter: 140.
- Candidate US indexable URLs in snapshot: `91,497`.
- Brazil snapshot baseline: `28,853`.
- Combined candidate: `120,350` URLs, `13` shards (0–12).
- Snapshot's US total is 921 above the prior arithmetic estimate of 90,576. This discrepancy is preserved and explicitly requires reconciliation against generated URL inventory; it is not treated as an error-free expected count.

## Data quality controls carried forward

- CBP special values `N`, `S`, and `X` are preserved as unavailable, suppressed, and not applicable, not silently converted to zero.
- Partial size-band distributions remain null/partial; detail pages qualify unavailable values rather than showing false zero percentages.
- Optional NAICS segments are filtered by minimum county coverage to avoid thin pages.
- Duplicate NAICS mappings are rejected.
- The generated snapshot and sitemap parity test include the US corpus.
- `check-data.mjs` rejects synthetic US data for production.

## Review follow-up

PR #220 contains three outdated, formally unresolved review threads. Its author replies document fixes: sitemap parity derives the expected total from the snapshot and validates shard bounds; runbook documents 120,350 URLs / 13 shards; CBP missing size bands use null plus `szStatus`, with regression tests and “Not available” rendering.

These fixes are present in the ported files, but the outdated threads have not been marked resolved. Review status and test evidence must be checked on this successor branch before merge.

## Validation

PR #220's latest recorded CI run `46190063797` passed on its original head `de4209a50d2523112d5bdea24499f4ea423c237d`. This is source-branch evidence only; the new successor must run CI independently because its base is PR #258.

## Boundaries

- No sitemap KV writes or Worker deploys.
- No production deployment or route changes.
- No Google Search Console or IndexNow submission.
- No merge performed.