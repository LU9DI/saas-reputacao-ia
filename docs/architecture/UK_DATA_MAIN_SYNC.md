# UK integration — main-synced successor

Date: 2026-12-09  
Status: `PORT_COMPLETE_CI_PENDING`

## Scope

Port of PR #221's UK Business Counts integration onto the current US successor branch. The original PR #221 and its source branch remain unchanged. This branch is based on `feat/indice-us-data-on-main-sync` (PR #259's head), itself stacked on PR #258.

## Data semantics

- Source: Office for National Statistics UK Business Counts through Nomis.
- Required series: `NM_141_1`, local units/workplaces; explicitly not `NM_142_1` enterprises.
- The original P1 review thread on PR #221 is outdated but not formally resolved. Its author response states the correction; source code confirms `DATASET = 'NM_141_1'` and `UNIDADE = 'local units'`.
- Missing, suppressed and not-applicable values are not converted to zero.
- UK sample data is synthetic, isolated under `data-uk.sample/`, and guarded from production publication.

## Ported integration

- UK route pages for nation, local authority and SIC segment, plus methodology.
- UK structured Dataset metadata with OGL v3 licence and source attribution.
- Canonical sitemap iterator and static sitemap generator include UK paths when `data-uk/` exists.
- Main-site snapshot count includes UK URLs; current `uk=0` because the real UK dataset is not yet ported.
- Build-time validation checks UK metadata, `NM_141_1`, four nations, authority coverage and aggregate values.
- Ingestion workflow supports `base=uk`.
- URL export CLI now has explicit `--base=us|uk`, distinct `urls-us-*` / `urls-uk-*` files, and an empty-baseline path for first UK publication.

## Blocker found and corrected during port

The original UK workflow passed `--base=uk`, but the inherited exporter only read `data-us/`, generated `urls-us-*`, and compared against `indice/data-us`. The port generalizes the exporter and output-directory validator to handle both data families. This correction has not yet run in CI on this successor head; the new workflow and tests must prove it.

## Gates

1. CI on this exact successor head.
2. Verify UK exporter with a synthetic fixture and absent UK baseline; output must contain only `/uk/` URLs and `urls-uk-*` blocks.
3. Port PR #222 UK real data separately; reconcile exact URL counts and sitemap snapshot before any release.
4. Keep geographic scope restricted to Brazil, United States and United Kingdom.

## Boundaries

No KV writes, Worker deploys, production route changes, GSC/IndexNow submission, or production publication. This PR remains Draft; no merge.
