# Sitemap KV staging validation record

Date: 2026-12-09  
Status: `STAGING_HTTP_VALIDATION_PASS_WITH_RESTRICTIONS`

## Scope and isolation

- Worker: `filtra-indice-proxy-staging`
- Endpoint: `https://filtra-indice-proxy-staging.filtra-ai.workers.dev`
- Active deployment: `2a949e83-cb3c-4436-a080-86d03b53adcb`
- Active version: `bd0a9c98-d407-487a-9901-16ef368f0ae2`
- Compatibility date: `2026-10-26`
- Sole binding: `SITEMAPS` -> staging namespace `2f2749567ae444b88ed90d2ea4266db3`
- Production namespace `f5b0571d113649c28f4ad2e7408b50e6` is not bound to this Worker.
- `workers.dev` enabled; preview deployments disabled.
- The staging Worker source is tracked in `infra/cloudflare/filtra-indice-proxy-staging.js`.

The deployed staging Worker is intentionally separate from the production proxy. It only serves the canonical versioned index and versioned release objects from its staging KV binding. It contains no origin fetch, no Render fallback, no production binding, and returns 404/no-store for all other paths.

## Important finding and remediation

The first HTTP probe exposed a serious isolation defect in the initial staging copy: an empty staging KV request to `/indice/sitemap-index.xml` returned HTTP 200 with `x-indice-proxy: render-origin` and `x-render-origin-server: Render`. That proved the copied production Worker could proxy to the production origin despite its staging-only KV binding.

The initial copy was replaced with the minimal staging-only implementation now tracked in this repository. Subsequent HTTP responses identified themselves as either `staging-kv-only` or `staging-fail-closed`; the test suite checks `Cache-Control: no-store`. No production Worker, route, binding, or KV value was modified.

## Live HTTP evidence

GitHub Actions workflow: `.github/workflows/sitemap-worker-staging-http.yml`

| Scenario | Run ID | Observed result |
|---|---:|---|
| Valid active release: canonical index and versioned shard return 200; unknown release returns 503; disallowed legacy path returns 404 | `48357916300` | PASS |
| Active index absent; canonical index falls back to the previous complete release; previous shard returns 200 | `48358182982` | PASS |
| Manifest declares an incorrect SHA-256 for a stored shard; index is served, shard is rejected with 503/no-store | `48358506338` | PASS |
| Manifest declares a shard whose object is absent; direct shard request returns 503/no-store | `48358724844` | PASS |
| Malformed active pointer; canonical index returns 503/no-store | `48358870911` | PASS |

The early failing smoke runs were useful detection evidence, not passing tests. They identified the unintended Render-origin fallback and the stale response observed before the staging-only replacement.

## Cleanup and final state

After the scenarios completed:

- All 12 staging test keys, including `sitemap-active.json`, were deleted successfully.
- Staging namespace key listing returned 0 keys.
- Production namespace still contains exactly six legacy keys: `sitemap-index.xml` and `sitemap/0.xml` through `sitemap/4.xml`.
- No production KV writes, production Worker deploys, route changes, Google submissions, or paid-resource creation occurred.

## Restrictions / remaining work

- This validates the isolated staging Worker and its HTTP behavior; it does not validate the real publisher CLI against Cloudflare KV.
- Cloudflare KV is eventually consistent. A successful write/readback from one location does not establish global propagation or eliminate transient 503s.
- No release was activated in production.
- PRs #256 and #257 remain Draft/open; neither was merged.
- Before production use, separately review the tracked staging Worker source against the production Worker implementation, exercise the actual publisher against staging, validate the complete release corpus and all shards, and run a controlled propagation/rollback test.

## Real publisher CLI preflight on the staging branch

Workflow: `.github/workflows/sitemap-kv-staging-release.yml`  
Run: `48365325692`  
Commit: `154d65599eae732d0353f9096d84fb1cc5875dfc`

- Release generation succeeded.
- The actual publisher CLI dry-run succeeded: `published=false`, `dryRun=true`, `objectCount=6`, `shardCount=5`.
- The required dataset-scope gate then failed because the current #257 branch still lacks UK paths. This is the intended fail-closed result, not a publisher failure.
- The publish step was skipped. Cloudflare KV writes: `0`.

The first attempt had revealed a path-policy mismatch: `runner.temp` resolves outside `os.tmpdir()` on GitHub-hosted runners, while `validarDestino` only permits the repository or OS temp directory. The staging workflow was corrected to use `/tmp/sitemaps`. The same issue was fixed in the US inventory export workflow using `/tmp/gsc-export`.

This is the first verified invocation of the real release publisher CLI in dry-run mode from GitHub Actions. It is not yet a Cloudflare staging publish test; the complete BR+US+UK corpus must be integrated first.
