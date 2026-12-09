# UK index integration — main-synced successor

Date: 2026-12-09
Status: `UK_CODE_PORTED_EXPORT_FIX_ADDED_CI_PENDING`

## Scope

Port the UK local-unit index implementation from PR #221 onto the reconciled US dataset branch (PR #259). This PR contains UK route and data-pipeline code, not the full UK data snapshot from PR #222.

## Source and measurement

- Nomis dataset: `NM_141_1` (local units / workplaces), not `NM_142_1` (enterprises).
- `ingest-uk.mjs` records the series and unit in metadata.
- Missing/suppressed values remain null/qualified; rounded size bands are not used to infer missing values.
- Four nations are supported: England, Scotland, Wales, Northern Ireland.

## Newly discovered workflow defect and correction

PR #221 changed the data workflow to call `export-urls-gsc.mjs --base=uk`, but the exporter only implemented US paths. Without a fix, a UK ingestion run would export the wrong corpus or fail. This successor generalizes the exporter to `us` and `uk`, uses the corresponding dataset directory and path builder, compares against the matching baseline if it exists, and treats an absent UK baseline as an empty set.

The guarded output directory now accepts both `urls-us-NNN.txt` and `urls-uk-NNN.txt`; tests cover UK export naming and baseline absence. The workflow writes to `/tmp/gsc-export` (accepted by `validarDestino`) and opens generated data PRs against the branch from which it was dispatched, preserving the stacked dependency chain.

## Current scope boundary

- UK routes, metadata validation, static sitemap generation and snapshot counting are integrated.
- The full UK Business Counts dataset and final UK snapshot are deliberately not included here; those are the scope of the successor to PR #222.
- No Google submission, IndexNow, KV write, Worker deploy, production deployment or merge.

## Validation

CI must verify TypeScript/build, Nomis tests, sitemap parity, UK exporter fixture, SEO integration and static output. The full inventory reconciliation runs after the UK dataset is integrated.