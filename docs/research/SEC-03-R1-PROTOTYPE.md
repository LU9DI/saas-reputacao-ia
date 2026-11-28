# SEC-03-R1 — Immutable publication prototype (non-integrated)

**Status:** PROTOTYPE_RECORDED — NOT A SECURITY FIX  
**Branch:** `research/sec-03-immutable-publication`  
**Runtime target:** Node.js 22  
**Data:** synthetic fixtures only.

## Implemented boundary

- `indice/scripts/research/immutable-publication-prototype.mjs`
- `indice/scripts/research/immutable-publication-prototype.test.mjs`

The prototype writes files into a fresh UUID generation directory, validates the completed directory, writes a uniquely named sibling manifest temp file, fsyncs that file, and renames it to `current.json`. Readers validate the manifest schema and resolve the selected generation directory. Old generations are retained. Failed generations are intentionally left as orphans rather than recursively deleted.

A cooperative lock is acquired with exclusive `mkdir`. A second publisher fails fast with `EEXIST`; it does not wait or silently overwrite. A process crash can leave a stale lock that requires manual recovery. This is deliberate: automatic stale-lock breaking would require a separately proven ownership/liveness protocol.

## Tests and executed CI evidence

Fourteen tests are present:

1. Complete generation is published and resolved.
2. A second successful publication replaces the manifest while the old generation remains readable.
3. Validation failure preserves the prior manifest/generation.
4. Concurrent cooperative publisher is rejected while the first holds the lock.
5. Path traversal in a generation filename is rejected.
6. Symlinked generations directory is rejected (junction on Windows).
7. Symlinked publication root is rejected (junction on Windows).
8. Malformed JSON and invalid manifest schema are rejected.
9. A manifest pointing to a missing generation is rejected.
10. A symlinked current manifest is rejected.
11. A pre-existing cooperative lock is not automatically broken.
12. Injected manifest-replacement failure leaves the previous generation current.
13. A publisher process killed at the pre-commit gate leaves the old manifest readable; the stale lock fails closed.
14. Replaces the checked `generations` directory with a symlink/junction and reproduces a write into the external target.

**GitHub Actions execution: PASS on both configured runners.**

- Initial seven-test run: [46201571661](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46201571661) — success on both runners.
- Expanded eleven-test run: [46202137937](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46202137937) — success on both runners.
- Thirteen-test run: [46203260878](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46203260878) — success on both runners.
- Final thirteen-test run: [46203296763](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46203296763) — success on both runners.
- Fourteen-test adversarial run: [46203378575](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46203378575) — success on both runners.
- Latest tested commit: `570f917e5183d9463228c5710b93063070f1aeef`.
- `Prototype tests (ubuntu-latest)`: completed / success; test step completed / success.
- `Prototype tests (windows-latest)`: completed / success; test step completed / success.
- Runtime setup: Node.js 22 on both runners.

The fourteen-test suite executed successfully on both GitHub-hosted runner images. It includes deterministic manifest-replacement failure, child-process termination at the pre-commit gate, and a controlled reproduction of the checked-parent-directory replacement race. The workflow checkout is pinned to the triggering commit SHA, so the recorded run identifies the exact tested tree. It does not establish behavior on every filesystem, Windows reparse-point configuration, or under hostile concurrent mutation.

## Explicit limitations / threat-model gaps

- The lock coordinates only cooperating publishers. It does not stop a malicious local process from changing parent entries or files.
- Pathname-based `lstat`, `mkdir`, `readFile`, and `rename` remain subject to races against a writer with access to the same parent. In particular, `readCurrent()` checks the manifest with `lstat` and then opens it by pathname, leaving a replacement window.
- The adversarial test replaces the already-checked `generations` directory with a symlink/junction before generation creation. The publisher follows the replacement and writes `proof.txt` into the external target. It later rejects the symlink while resolving the newly written manifest, but the external write has already happened. This is a concrete reproduction of the TOCTOU write-redirection risk in the prototype.
- Same-directory rename replacement succeeded in the tested Linux and Windows CI runs for the current fixture, but that is not a guarantee for every supported filesystem or sharing/antivirus condition. A simulated manifest-replacement failure preserved the previous pointer in the test suite. Failure injection at temp-file creation, OS-level sharing violations, and all rename failure modes remains untested.
- File `sync()` is attempted, but parent-directory fsync and full power-loss durability are not implemented or claimed.
- No automatic stale-lock recovery, generation garbage collection, rollback command, reader lease, multi-dataset release manifest, or runtime reader integration.
- The process-termination test kills the publisher before manifest-temp creation; it does not simulate termination during write, fsync, or rename. The suite does not prove atomicity under kernel crash, power loss, filesystem corruption, hostile concurrent writers, or every Windows reparse-point configuration.

## Next validation gate

Continue with failure injection around manifest-temp creation and each publication transition; process-kill/restart replay at every transition (including during manifest write and replacement); stale-lock/manual-recovery tests beyond fail-fast preservation; and equivalent hostile replacement tests for the publication root, lock path, manifest path, and `lstat`/open window. A production design must prevent the reproduced external write, not merely detect the substituted directory afterward. Verify that every failed replacement leaves the previous manifest readable. If portable Node APIs cannot establish the required hostile-writer invariant, stop the implementation path and consider a native helper or a stronger OS-level ownership boundary.

**Disposition:** SEC-03 remains OPEN. This prototype demonstrates a cooperative publication experiment only; it does not close the TOCTOU finding and is not suitable for production use.
