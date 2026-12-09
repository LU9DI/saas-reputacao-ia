# Versioned sitemap release port — BR + US + UK

Date: 2026-12-09
Status: `PORT_COMPLETE_CI_PENDING`

## Scope

Port of PR #256 onto the validated BR + US + UK candidate chain (PR #263). Adds immutable versioned sitemap artifacts, SHA-256/byte manifests, versioned URL generation, and Worker-side exact-release validation.

## Preserved corpus behavior

- Static path generation remains BR + US + UK, with UK `lastmod` sourced from `data-uk/meta.json`.
- Snapshot parity still validates the combined 151,685 URL inventory and 16 shards.
- Versioned XML indexes point only to `/indice/releases/<release-id>/sitemap/<n>.xml`.

## Manifest

- `schema_version: 1`, unique `release_id`, creation timestamp, previous release ID placeholder, index key, shard count, total URL count.
- Every index/shard object records exact byte length and SHA-256.
- The manifest itself is emitted alongside the immutable release objects.
- Release generation refuses an existing output root, so it cannot recursively delete a previous release or overwrite/reuse a release ID. Legacy non-versioned generation retains its validated output-directory cleanup behavior.

## Worker behavior

- Versioned reads resolve only within the exact release ID and verify manifest, bytes, and SHA-256.
- Versioned shard misses/corruption return 503 `no-store`; no cross-release fallback.
- Canonical index reads consult `sitemap-active.json` and can fall back to the previous complete release index if the active release is not yet fully visible.
- Legacy shard keys remain available for previously cached indexes.
- No Worker deployment or KV write is part of this PR.

## Validation

The `indice-ci` workflow generates a versioned release in a fresh runner temp directory, checks it with `--check`, and independently recalculates every object's byte length and SHA-256. The combined static artifact validation from PR #263 separately confirmed 151,685 URLs in 16 shards.

## Boundaries

No Cloudflare KV mutation, Worker deploy, route change, GSC/IndexNow submission, production deployment, or merge.