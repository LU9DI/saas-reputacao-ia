# SEC-03-R2 — Secure publication boundary decision (research)

**Status:** DESIGN DECISION — NOT IMPLEMENTED  
**Branch:** `research/sec-03-immutable-publication`  
**Production status:** SEC-03 remains OPEN.

## 1. Evidence driving this decision

The R1 prototype now has fourteen tests. The latest adversarial test replaces the already-validated `generations` directory with a symlink/junction before the publisher creates the generation. The publisher follows the replacement and writes a fixture file into the external target. It notices the substituted directory only later, while resolving the newly written manifest. Detection after the write is not prevention.

Latest executed CI: [run 46203378575](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46203378575), Ubuntu and Windows jobs successful, tested commit `570f917e5183d9463228c5710b93063070f1aeef`.

This is a controlled reproduction in the research prototype, not evidence that a production ingest has been exploited. It demonstrates that the current pathname-based approach cannot satisfy the hostile-parent-replacement invariant.

## 2. Required security invariant

For every read, create, rename, or removal involved in publication:

- Resolve the operation relative to a directory identity already held open, not by re-resolving a mutable absolute pathname.
- Reject symlinks/reparse points at every relevant component, not only the final leaf.
- Keep the opened directory identity stable across validation and mutation.
- Never perform recursive cleanup of a caller-selected or re-resolved path.
- A failed publication must leave the previously committed manifest readable.
- A reader must pin one validated generation for the complete read operation; it must not mix generations by repeatedly resolving a mutable pointer.
- The security claim must state whether hostile processes running under the same OS identity are in scope. If they are in scope, ordinary same-user ACLs alone are not a sufficient isolation boundary.

## 3. Implementation options

### Option A — Native handle-relative filesystem helper (preferred if hostile local writers are in scope)

Use a small, narrowly scoped native component behind a stable Node API.

- Linux: open and retain directory file descriptors; use `openat2` with restrictive resolution flags where available (for example, beneath-root and no-symlink/no-magic-link constraints), and handle-relative create/open/rename/unlink operations. Define a deliberate fallback policy for kernels/filesystems that lack the required primitives; do not silently downgrade the security guarantee.
- Windows: use directory/file handles, inspect reparse-point attributes and file identities, and use handle-relative native operations. A Windows implementation must account for junctions, mount points, reparse tags, sharing violations, and replacement semantics. A plain sequence of `GetFileAttributes`/path checks followed by pathname APIs is not an acceptable substitute.
- Keep the helper's API small: open publication root; create exclusive generation; create files with exclusive/no-follow semantics; validate/open generation; atomically replace manifest; sync files/directories where supported; release handles.
- Audit the native code and its FFI boundary independently. Do not assume that a portable-looking wrapper provides equivalent guarantees on both operating systems.

This option has meaningful maintenance and portability costs. It is the strongest direction to investigate if the threat model includes another local process able to mutate the publication tree concurrently.

### Option B — OS-enforced ownership boundary (possible only with a narrower threat model)

Place publication data under a directory whose parent and entries are writable only by a dedicated service identity. Ensure ingestion, web runtime, maintenance jobs, and deployment tooling have explicit roles and cannot mutate one another's paths.

This can reduce exposure if untrusted processes cannot run as, or obtain the credentials of, that identity. It does not protect against a hostile process with the same effective identity or equivalent privileges. The threat model must say so explicitly.

### Option C — Portable Node pathname checks only (rejected for hostile-writer guarantee)

Repeated `lstat`, canonicalization, random names, `O_EXCL`, and immediate revalidation are useful defense-in-depth, but do not pin parent directory identity across later pathname operations. R1's external-write reproduction demonstrates the gap. Do not label this approach a complete SEC-03 fix.

## 4. Publication protocol still required

Regardless of the chosen boundary:

1. Create a unique immutable generation without following substituted parent entries.
2. Write each file exclusively; validate exact contents and expected inventory.
3. Sync file contents and required directory metadata according to the declared durability target.
4. Write the new manifest to an exclusive temporary file in the same pinned publication directory.
5. Atomically replace the manifest relative to that pinned directory.
6. Sync the publication directory where supported.
7. Keep prior generations until reader lifetime/lease and rollback semantics are proven. No automatic garbage collection yet.
8. Readers resolve and validate one manifest once, then retain the generation identity for the entire read.

Multi-dataset coherence (BR/US/UK), cache invalidation, static sitemap generation, artifact workflows, and runtime reader compatibility remain separate integration gates. The existing `build-static-sitemaps.mjs` output cleanup path also requires review because it validates a path before recursive removal.

## 5. Required adversarial acceptance tests

- Replace the root, `generations`, lock, manifest, and temp-file parent after each validation point; prove no write or deletion reaches an external target.
- Exercise symlink and Windows reparse-point swaps, including junctions and mount points where available.
- Race manifest open against replacement and prove the reader consumes one pinned regular file/generation.
- Inject failure at every create/write/sync/rename/sync-directory transition; prove the previous manifest remains readable.
- Kill the publisher at every transition, restart, and prove recovery is fail-closed without deleting a live or ambiguous lock.
- Test same-user and different-user attackers separately, matching the declared threat model.
- Run on supported Linux and Windows filesystems, not only a single GitHub-hosted runner image.

## 6. Decision

Do not integrate R1 into production. Do not attempt to close SEC-03 by adding more pathname checks to the existing helper. First choose and document the threat model, then prototype Option A or Option B in a separate research step. If the hostile same-identity writer is in scope, Option A (or an equivalently strong OS primitive) is required.

**Disposition: SEC-03 OPEN.** No production files, main, PRs, deployment, GSC, or IndexNow were changed by this research decision.
