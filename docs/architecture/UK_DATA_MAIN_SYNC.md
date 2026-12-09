# UK index integration — main-synced successor

Date: 2026-12-09
Status: `PORT_COMPLETE_CI_PENDING`

## Scope

Port of PR #221 onto the US/main-synced chain (PR #259), preserving the original PR and its review history. This adds the UK application, ONS/Nomis local-units ingestion, static sitemap integration, and UK-aware snapshot accounting. It does not include the actual UK dataset; that remains the separate PR #222 data step.

## Source-series correction

- Nomis dataset: `NM_141_1` (local units), not `NM_142_1` (enterprises).
- Unit metadata must declare `local units`.
- `check-data.mjs` rejects UK data whose series is not `NM_141_1`, and rejects synthetic UK data unless the explicit local-only sample flag is set.
- UK ingestion has output-path validation and guards against unsafe contents in the target stats directory.

## Sitemap integration

- Static sitemap generation now combines BR + US + UK paths when the optional `data-uk/` corpus exists.
- UK routes remain disabled when `data-uk/` is absent; the candidate snapshot records `uk: 0`.
- Snapshot total remains `120,350` (BR + US only) until PR #222's real UK dataset is ported and reconciled.
- UK page paths and sitemap paths are checked through `caminhosUK` and the combined sitemap parity tests.

## Additional defect corrected during port

PR #221 changed the ingestion workflow to call `export-urls-gsc.mjs --base=uk`, but the exporter on its base only supported US. This would make the UK export step fail. The successor extends the exporter to explicit `--base=us|uk`, uses the corresponding data folder and path generator, handles a baseline that has no `indice/data-uk/meta.json` as an empty UK baseline, and names artifacts `urls-uk-*.txt`. Existing US behavior and US summary labels are preserved.

## Validation gates

- Run full repository CI on this successor head.
- Run UK export against `origin/main` and verify `current - excluded = exported`.
- Port PR #222's real UK dataset only after confirming its inventory and metadata.
- Reconcile UK URL count and all sitemap shards before any publication.

## Boundaries

- No KV writes, Worker deploys, route changes, production deploys, or Google URL submissions.
- Original PR #221 remains open and unchanged.
- No merge performed.