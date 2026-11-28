# SEC-03-R1 — Consumer and mutation inventory (follow-up)

**Branch:** `research/sec-03-immutable-publication`  
**Base:** `eaf8a8bf3281c15b07286c15b56c2e617915db64`  
**Scope:** read-only repository inspection; no runtime, data, workflow, or production changes.

## 1. Confirmed data readers

| Dataset | Runtime reader | Default path / override | Cache behavior |
|---|---|---|---|
| BR | `indice/src/lib/data.ts` | `indice/data` / `INDICE_DATA_DIR` | Module-level `cache` and `lastmodCache` |
| US | `indice/src/lib/us.ts` | `indice/data-us` / `INDICE_US_DATA_DIR` | Module-level `cache` |
| UK | `indice/src/lib/uk.ts` | `indice/data-uk` / `INDICE_UK_DATA_DIR` | Module-level `cache` |

All three readers resolve a directory path and then open multiple files by pathname. A manifest must be resolved once per load and the resulting generation root must be held consistently for every file in that load. Merely changing an environment variable or manifest does not refresh an already populated module cache. A process restart/rebuild boundary is the simplest currently compatible publication boundary; hot reload is not assumed.

## 2. Additional read/build/test consumers

The first architecture note's inventory was incomplete. The following consumers were verified on the research branch:

### Validation and analysis
- `indice/scripts/check-data.mjs`: validates BR, US and UK using separate path overrides (`INDICE_DATA_DIR`, `INDICE_US_DATA_DIR`, `INDICE_UK_DATA_DIR`), required files and statistics directories.
- `indice/scripts/audit-indexability.mjs`: reads BR data.
- `indice/scripts/diagnose-memory.mjs` and `diagnose-memory-data.mjs`: read BR and US data directly.
- `indice/scripts/test-seo.mjs`: independently reads BR, US and UK fixed paths and compares the generated frontend snapshot.
- `indice/scripts/lib/hub-links.test.mjs`: reads BR and optional US fixed paths.
- `indice/scripts/lib/static-sitemaps.test.mjs`: reads BR, US and UK fixed paths and checks their counts against the frontend snapshot.
- `indice/scripts/lib/rankings.test.mjs`: checks BR data from the default path or `INDICE_DATA_DIR`.

These are not all production readers, but they are compatibility gates and must be migrated or deliberately adapted. A test suite silently reading the old fixed paths would provide false confidence after a storage migration.

### Sitemap generation and frontend snapshot
- `indice/scripts/build-static-sitemaps.mjs`: reads BR/US/UK datasets via the three environment variables, checks `frontend/src/generated/indice-snapshot.json`, and writes a separate sitemap output directory.
- `frontend/scripts/sync-indice-snapshot.mjs`: reads BR at `indice/data`, US at `indice/data-us`, UK at `indice/data-uk`; writes `frontend/src/generated/indice-snapshot.json`.
- `frontend/src/app/sitemap-index.xml/route.ts`: imports the committed snapshot at build time; the route does not read the dataset directories at request time.
- `frontend/package.json`: frontend build runs snapshot `--check`; `sync:indice` is a separate explicit script.

The sitemap artifact and frontend snapshot must describe the same dataset generation. A publisher cannot independently resolve BR/US/UK pointers at unrelated times and then claim a coherent cross-dataset snapshot. The design must define whether the publication unit is per-dataset or a single release manifest spanning all datasets.

## 3. Output writers and destructive operations

| Writer | Output | Current mutation | SEC-03 implication |
|---|---|---|---|
| `ingest.mjs` | BR data directory | Recursive removal then recreate/write | Must publish a fresh generation; never delete the prior published tree |
| `ingest-us.mjs` | US data directory | Recursive removal then recreate/write | Same |
| `ingest-uk.mjs` | UK data directory | Recursive removal then recreate/write | Same |
| `export-urls-gsc.mjs` | `.gsc-export` (or approved temp path) | Recursive removal then recreate/write | Separate export artifact; should use private generation and explicit artifact handoff |
| `build-static-sitemaps.mjs` | `.static-sitemaps` or `--out` | `validarDestino`, then `rmSync(...recursive)`, recreate/write | Also has a validate/delete TOCTOU window; it is an output writer, not merely a reader |

The current `indice/scripts/lib/output-dir.mjs` explicitly documents that validation and recursive removal are separate operations and that a concurrent writer can replace entries between them. Its path/type/entry checks are valuable guardrails but do not bind deletion to the directory object inspected.

The sitemap writer is an important additional finding: it calls `validarDestino(dirSaida, raiz, 'sitemaps')` and then recursively removes `dirSaida`. It was not included in the earlier short list of remediation targets. This should be tracked as part of the same output-publication threat family, even if its final mitigation is a separate immutable-artifact flow.

The GSC export's baseline extraction uses a unique `mkdtemp` directory and removes that private temporary directory in a `finally` block. That cleanup is conceptually different from deleting a caller-selected shared output path; preserve this distinction in the threat model.

## 4. Workflow and deployment compatibility

- `.github/workflows/indice-data.yml` runs the dataset-specific ingestion, optionally exports GSC URL artifacts, synchronizes the frontend snapshot for US/UK, then stages and commits fixed paths (`indice/data`, `indice/data-us`, or `indice/data-uk`) into a dataset PR branch. It pushes that branch and opens a PR; the workflow does not auto-merge.
- `.github/workflows/indice-ci.yml` runs unit tests, typecheck, build, SEO integration checks, and the output-path security suite. Its current push filters include `main` and `fix/index-output-path-hardening`, not this research branch. The research branch therefore has no automatic push CI evidence from this workflow.
- `.github/workflows/indice-sitemaps-kv.yml` generates the static sitemap artifact under `$RUNNER_TEMP/sm`, assembles a KV payload, and has a `dry_run` input (default true). A storage migration must preserve this generated artifact contract. This research did not dispatch the workflow and did not write to KV.
- `indice/DEPLOY.md` describes the runtime as a separate Node/Next service and documents the dataset PR/merge flow and static sitemap publication. Runtime packaging must include the selected generation and keep the application process's data view stable.

## 5. Design decisions required before a prototype can be meaningful

1. **Publication granularity:** per-dataset pointer (BR/US/UK) or one release manifest binding a mutually consistent set of dataset generations. The snapshot and sitemap checks imply that cross-dataset coherence matters.
2. **Reader API:** resolve one manifest once at the start of a load; validate schema/version and generation identifier; reject path traversal and links; never re-resolve per file.
3. **Concurrency:** define whether multiple publishers may run concurrently. If yes, a lock/CAS protocol must prevent a stale publisher from replacing a newer release. A last-writer-wins rename is insufficient.
4. **Durability:** explicitly distinguish process-crash consistency from OS-crash/power-loss durability. Define file and parent-directory flush requirements and test what Node/OS APIs can actually guarantee.
5. **Windows support:** verify file replacement, open-handle sharing behavior, antivirus interference, junction/reparse behavior and lock acquisition on Windows runners. Do not infer POSIX guarantees.
6. **Rollback and recovery:** specify the exact states for an unpublished orphan, a fully written generation, a new manifest temp, a committed pointer, and a failed pointer replacement. Previous published data must remain readable.
7. **Garbage collection:** out of the initial prototype. Retain generations indefinitely during the experiment; cleanup must not be coupled to publication until reader leases/retention and ownership are proven.
8. **Fixed-path bridge:** determine how the GitHub data PR workflow, local scripts, static build, tests and deploy package consume a generation without copying it back over a mutable shared directory.

## 6. Recommended prototype boundary

Do not prototype by changing the live ingestion scripts or by swapping the existing `data/` directories. First create a standalone, non-integrated prototype under an isolated research path with synthetic fixtures only. It should exercise:
- unique immutable generation creation;
- manifest schema validation and path containment;
- same-directory temporary manifest write and replacement;
- two concurrent publishers with an explicit stale-writer policy;
- deterministic process termination at every transition;
- old-generation readability after every failed publication;
- symlink/reparse-point rejection and path traversal rejection;
- Linux and Windows behavior.

The prototype must not recursively delete prior generations and must not contain a production-data migration. If Node's portable filesystem APIs cannot prove the required Windows/POSIX semantics, stop and document the limitation rather than claiming atomic publication.

## 7. Current disposition

This is a read-only inventory. No production code, data, workflows, frontend artifacts, KV, PRs, or deployments were changed. No CI was triggered on this branch.

**Verdict:** `DESIGN_REVIEW_REQUIRED`. SEC-03 remains open. The inventory broadens the scope to include static sitemap output and establishes that a coherent multi-dataset publication protocol must be designed before reader integration.
