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

Seven tests are present:

1. Complete generation is published and resolved.
2. A second successful publication replaces the manifest while the old generation remains readable.
3. Validation failure preserves the prior manifest/generation.
4. Concurrent cooperative publisher is rejected while the first holds the lock.
5. Path traversal in a generation filename is rejected.
6. Symlinked generations directory is rejected (junction on Windows).
7. Symlinked publication root is rejected (junction on Windows).

**GitHub Actions execution: PASS on both configured runners.**

- Workflow run: [46201571661](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46201571661)
- Tested commit: `c29ebb7adfbae9eb71d2f8fb70d5218a75052385`
- `Prototype tests (ubuntu-latest)`: completed / success; test step completed / success.
- `Prototype tests (windows-latest)`: completed / success; test step completed / success.
- Runtime setup: Node.js 22 on both runners.

This establishes that the current seven-test suite executed successfully on those GitHub-hosted runner images. It does not establish behavior on every filesystem, Windows reparse-point configuration, or under hostile concurrent mutation.

## Explicit limitations / threat-model gaps

- The lock coordinates only cooperating publishers. It does not stop a malicious local process from changing parent entries or files.
- Pathname-based `lstat`, `mkdir`, `readFile`, and `rename` remain subject to races against a writer with access to the same parent. In particular, `readCurrent()` checks the manifest with `lstat` and then opens it by pathname, leaving a replacement window.
- Same-directory rename replacement succeeded in the tested Linux and Windows CI runs for the current fixture, but that is not a guarantee for every supported filesystem or sharing/antivirus condition. A replacement failure must leave the previous pointer readable; broader failure-injection coverage is still absent.
- File `sync()` is attempted, but parent-directory fsync and full power-loss durability are not implemented or claimed.
- No automatic stale-lock recovery, generation garbage collection, rollback command, reader lease, multi-dataset release manifest, or runtime reader integration.
- The test suite does not prove atomicity under kernel crash, power loss, filesystem corruption, hostile concurrent writers, or every Windows reparse-point configuration.

## Next validation gate

Add deterministic failure injection around manifest temp creation and replacement; process-kill/restart replay; truncated/corrupt manifest cases; stale-lock/manual-recovery tests; and a hostile parent-entry replacement harness targeting the `lstat`/open and `lstat`/rename windows. Verify that every failed replacement leaves the previous manifest readable. If portable Node APIs cannot establish the required hostile-writer invariant, stop the implementation path and consider a native helper or a stronger OS-level ownership boundary.

**Disposition:** SEC-03 remains OPEN. This prototype demonstrates a cooperative publication experiment only; it does not close the TOCTOU finding and is not suitable for production use.
