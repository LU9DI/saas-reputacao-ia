# SEC-03-R3 — destructive output-path inventory

**Status:** RESEARCH INVENTORY — NOT REMEDIATED  
**Branch:** `research/sec-03-immutable-publication`  
**Production status:** SEC-03 remains OPEN  
**Review basis:** current contents of `research/sec-03-immutable-publication`, compared with the repository's indexed code-search results at base commit `b84fa1c1e0a67823f3c5f6459ca2609266df9a02`.

## 1. Confirmed output-path consumers

| Script | Destructive operation | Validation / isolation | R3 assessment |
|---|---|---|---|
| `indice/scripts/ingest.mjs` | `rm(OUT, { recursive: true, force: true })` | `validarDestino` at startup and immediately before removal | Still pathname-based; immediate revalidation narrows but does not close the race. |
| `indice/scripts/ingest-us.mjs` | `rm(OUT, { recursive: true, force: true })` | `validarDestino` at startup and immediately before removal | Same residual TOCTOU. |
| `indice/scripts/ingest-uk.mjs` | `rm(OUT, { recursive: true, force: true })` | `validarDestino` immediately before removal | Same residual TOCTOU. |
| `indice/scripts/export-urls-gsc.mjs` | `rmSync(OUT, { recursive: true, force: true })` | `validarDestino` at startup and immediately before removal | Same residual TOCTOU. The baseline extraction directory is separately created with `mkdtempSync` and cleaned in `finally`; that private temp cleanup is not the caller-selected OUT path. |
| `indice/scripts/build-static-sitemaps.mjs` | `rmSync(dirSaida, { recursive: true, force: true })` | `validarDestino` immediately before removal | Same residual TOCTOU. Must be included in the publication remediation; it was not covered by the earlier ingest/GSC fixes. |

### Why the sitemap path remains exposed

`build-static-sitemaps.mjs` calls `validarDestino(dirSaida, raiz, 'sitemaps')`, then calls recursive `rmSync(dirSaida)`, then recreates and writes through the original pathname. `validarDestino` resolves the parent with `realpathSync`, checks the target with `lstatSync`, and enumerates/validates entries. Those checks and the later destructive pathname operation are separate syscalls.

A concurrent process able to mutate the relevant namespace can change the output directory or an ancestor after validation. In particular, replacement of the parent path can cause the subsequent pathname-based recursive removal to resolve somewhere other than the directory that was validated. Replacing only the final target with a symlink has different Node deletion semantics and must not be confused with the parent-replacement case.

This is a code-path finding. The race has **not yet been reproduced in a dedicated test for this script**. Do not describe it as an observed production deletion or a completed exploit.

## 2. Other recursive removals found

| Script | Operation | Initial classification |
|---|---|---|
| `indice/scripts/ingest.mjs` | `rmSync(TMP, { recursive: true, force: true })` in process-exit cleanup | Per-run directory created with `mkdtemp`; private-temp cleanup, not the caller-selected data output. Still requires the deployment's temp-directory permissions to be trusted. |
| `indice/scripts/ingest-us.mjs` | `rmSync(TMP, { recursive: true, force: true })` in process-exit cleanup | Same per-run `mkdtemp` classification. |
| `indice/scripts/ingest-us.mjs` | `rm(TMP, { recursive: true, force: true })` at successful completion | Same private per-run temp path. |
| `indice/scripts/make-sample.mjs` | `rm(dir, { recursive: true, force: true })` for fixed `.tmp/sample` | Development/sample generator; fixed workspace path, no capability pinning. Keep outside production remediation only if its execution environment is explicitly trusted. |
| `indice/scripts/make-sample-us.mjs` | `rm(dir, { recursive: true, force: true })` for fixed `.tmp/sample-us` | Same development/sample classification. |

The repository code search also found `backend/lib/backup.ts` pruning old backup files with `unlinkSync(path.join(dir, old.f))`. This is not an Index publication consumer and is not included in the SEC-03 closure scope here; it should receive a separate backup-directory ownership/path review rather than being silently treated as covered.

Test cleanup calls that recursively remove paths returned by `mkdtemp` are harness teardown, not production output publishers.

## 3. Shared root cause

`indice/scripts/lib/output-dir.mjs` uses pathname operations (`realpathSync`, `lstatSync`, `readdirSync`) to validate a destination. Its own documentation explicitly states that validation and removal are separate and a concurrent writer can replace entries between them.

The caller's subsequent `rm`/`rmSync` and `mkdir`/write operations re-resolve pathnames. Repeating validation immediately before removal is useful defense-in-depth but does not provide an atomic relationship between the validated directory identity and the destructive operation.

R3's secure boundary must cover all five output publishers in section 1, not just the three ingest scripts. The API must not expose recursive deletion of caller-selected paths. A future migration should build immutable generations under the protected root and atomically publish the manifest, while retaining old outputs until a separately proven garbage-collection protocol exists.

## 4. Required follow-up tests

- Add deterministic adversarial tests for the sitemap builder: replace the output parent after validation and before `rmSync`; assert that an external sentinel tree is never removed or modified.
- Add equivalent tests for BR, US, UK, and GSC output publishers at their final validation/removal boundary.
- Include replacement of the target, parent, and higher ancestor; symlink and Windows junction/reparse variants.
- Run the tests under a separate attacker identity and verify the protected parent ACL prevents mutation. Same-identity direct write access is not a threat that the helper alone can contain.
- Keep sample generators explicitly classified as development-only, or migrate them to private per-run output directories that are not shared with untrusted writers.
- Review backup rotation separately; do not expand SEC-03 closure claims to it without a dedicated finding and tests.

## 5. Disposition

**Confirmed:** five production-facing Index/GSC output publishers perform recursive deletion of validated, pathname-selected output directories. The sitemap builder is an additional consumer that must be included. BR/US/UK/GSC already perform immediate revalidation in the current research branch, but this does not eliminate the underlying race.

**Not established:** no external deletion/write has yet been reproduced for the sitemap, ingest, or GSC scripts in this inventory. No production data loss or exploitation is claimed.

**SEC-03 remains OPEN.** No production code, workflow, `main`, PR, deployment, GSC, or IndexNow was changed by this inventory.


## 6. Current execution topology (from repository workflows and deployment notes)

- `.github/workflows/indice-data.yml` runs the BR/US/UK ingestion job on `ubuntu-latest`. It runs the relevant Node ingestion script in the checkout, stages `indice/data*` and the frontend snapshot, creates a dataset branch, pushes it, and opens a PR. The workflow is an ephemeral GitHub-hosted runner; it is not a persistent multi-user publication server.
- `.github/workflows/indice-sitemaps-kv.yml` also runs on `ubuntu-latest`. It builds the sitemap output under `$RUNNER_TEMP/sm`, and only writes to Cloudflare KV when the manually supplied `dry_run` input is false (default true).
- `.github/workflows/indice-ci.yml` runs the main build/test job on Ubuntu and the output-path regression suite on Ubuntu and Windows. The Windows matrix is test coverage, not evidence that Windows is a production publisher platform.
- `indice/DEPLOY.md` describes the runtime Index as a separate Node service on Render, while ingestion is performed by the GitHub Actions workflow and reviewed through a PR.

**Implication:** Linux is the first implementation target for the current production publication path. Windows still needs correct regression behavior for scripts developers may run there, but a Windows native publisher backend is not a prerequisite for the current GitHub Actions production writer if the application explicitly refuses secure-publication mode on Windows. Do not silently run the legacy pathname publisher on Windows while claiming the hostile-writer guarantee.

**Important boundary:** GitHub-hosted runner isolation reduces persistence and cross-job exposure, but it does not isolate workflow steps from one another. A process executing with the same runner identity and workspace permissions can directly alter the checkout/output and is outside what a helper can defend against. The workflow must therefore treat all code executed in the publication job as trusted; untrusted build/test/plugin code must not share that privileged job. This is a deployment trust assumption, not a property established by the filesystem helper.
