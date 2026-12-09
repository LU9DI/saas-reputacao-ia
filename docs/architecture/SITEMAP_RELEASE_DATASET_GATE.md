# Sitemap release dataset eligibility gate

Date: 2026-12-09  
Status: `BLOCKED_DATASET_BRANCH_NOT_INTEGRATED`

## Executive result

The versioned publisher was exercised against the current PR #257 branch using the actual build script and the actual CLI in dry-run mode. Artifact generation and publisher validation passed, but the mandatory territory-scope gate failed. No Cloudflare KV writes were attempted.

The current branch produces only the existing baseline inventory, not the requested expanded US + UK release.

## Exact CI evidence

Workflow: `.github/workflows/sitemap-kv-staging-release.yml`  
Run: `48360654375`  
Commit: `2f813d433971acda7573d832513dc9583309824c`

Observed build output:

- Total URLs: `43,920`
- Shards: `5` (10,000; 10,000; 10,000; 10,000; 3,920)
- Release ID: `staging-48360654375`
- Manifest objects: `6` (index + five shards)
- Publisher dry-run: `published=false`, `dryRun=true`, `objectCount=6`, `shardCount=5`
- Territory scope gate: failed because `/uk` URLs were absent.
- Staging publication step: skipped.
- Cloudflare KV writes: `0`.

The 43,920 URLs correspond to the known baseline inventory (28,853 Brazil + 15,067 existing US pilot URLs). The run does not contain the 75,509 new US candidates from PR #220 or the 27,633 UK URLs from PR #222.

## Dependency mismatch

Current sitemap implementation chain:

- PR #256 (`feat/versioned-sitemap-releases`) is based on `main`.
- PR #257 (`feat/sitemap-kv-release-publisher`) is based on PR #256.
- The current PR #256/#257 generator contains `caminhosIndexaveis` and `caminhosUS`, but does not import or call `caminhosUK`.

Data implementation chain:

- PR #219: US segment expansion, base `main`.
- PR #220: US CBP data, based on PR #219.
- PR #221: UK pilot and `caminhosUK` generator integration, based on PR #220.
- PR #222: UK Business Counts data and expanded US data, based on PR #221.
- PRs #219–#222 are still open; none is part of the PR #256/#257 base chain.

The PR #222 head contains UK generator integration and the UK data files. That implementation is not present in the current PR #257 branch. PR #223 is a separate LLM/Markdown branch based on PR #221 and is not a prerequisite for the sitemap data corpus itself.

## Safety controls added

`.github/workflows/sitemap-kv-staging-release.yml`:

1. Builds a unique versioned artifact under the runner temporary directory.
2. Runs the actual `publish-static-sitemap-release.mjs` CLI in default dry-run mode.
3. Requires the generated XML corpus to contain both `/us` and `/uk` paths.
4. Rejects unexpected `/asia` paths.
5. Allows an explicit manual dispatch to publish only to the hard-coded staging namespace `2f2749567ae444b88ed90d2ea4266db3`; production namespace IDs are not referenced.
6. Publication is disabled by default and requires the Cloudflare API token secret plus an explicit `publish_staging=true` dispatch input.

The failed scope gate is intentional and protective. It prevents a technically valid but incomplete 43,920-URL release from being written to staging.

## Required sequence before the staging publish test

1. Review and integrate the data chain in dependency order: #219 → #220 → #221 → #222. Do not skip the review gates on those PRs.
2. Reconcile the reported source counts and the snapshot inventory; the PR snapshot totals have previously differed from the candidate counts.
3. Rebase or stack PR #256 on the final #222 data head, resolving overlap in `build-static-sitemaps.mjs` and `static-sitemaps.mjs` without dropping the versioned release/manifest behavior.
4. Retarget/synchronize PR #257 on the updated PR #256 head.
5. Re-run the generation, real publisher dry-run, territory gate and all CI checks. Expected scope: Brazil baseline + US + UK; no Asia.
6. Only after all checks pass, manually dispatch the staging workflow with `publish_staging=true`. Use `expect_empty=true` only if the staging pointer is confirmed absent; otherwise supply the exact reviewed active release ID.
7. Validate all objects and HTTP behavior, then test a second release/rollback on staging.

## Production boundary

No production KV key, production Worker, route, domain, secret, deployment, or Google indexing submission was changed. This gate does not authorize production publication.
## Inventory reconciliation required

The #222 snapshot reports `151,685` total URLs:

- Brazil: `28,853`
- US: `91,497`
- UK: `31,335`

The candidate inventory previously reported for the same expansion implies `147,062`:

- Brazil baseline: `28,853`
- US: `15,067` baseline + `75,509` new = `90,576`
- UK: `27,633` new

Difference: `+4,623` URLs in the snapshot, comprising `+921` US and `+3,702` UK. These values must be reconciled against the actual generated release and duplicate/eligibility rules before activation. Do not infer that all 151,685 are new URLs or indexable merely because the snapshot contains them.

## Review-thread status in the data chain

- #219: no review submissions or inline threads returned.
- #220: three outdated inline threads remain formally unresolved. The author replied with claimed fixes for parity/runbook counts and CBP missing size-band semantics; verify the current head contains those fixes before integration.
- #221: one outdated P1 thread remains formally unresolved. The author replied that the ingestion uses Nomis local-units series `NM_141_1`; verify current code and tests before integration.
- #222: the sitemap parity thread is resolved; the author reports `npm test` 130/130 and static artifact validation at 151,685 URLs / 16 shards.

Outdated status does not itself prove a fix is present in the latest branch head. Confirm the current code and checks before closing or merging these PRs.

## Current mergeability of the data dependency chain

A fresh PR metadata check found PR #219 is `mergeable=false`, `mergeable_state=dirty`. Its base is recorded at `b84fa1c1e0a67823f3c5f6459ca2609266df9a02`, while current `main` is `6ec933eb794cac978e3d8ff91445827c5bd813db`. The compare reports #219 as diverged: 4 commits ahead and 12 behind current main. Therefore the first dependency cannot be merged as-is.

The stacked PRs #220, #221 and #222 report mergeable=true against their immediate parent branches, but their integration still depends on resolving #219 first. Reconcile #219 with current main, resolve conflicts and rerun its checks before advancing the chain. Do not retarget #220–#222 directly to main; preserve the dependency chain and validate each resulting diff.
