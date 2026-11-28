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

## Tests authored

1. Complete generation is published and resolved.
2. A second successful publication replaces the manifest while the old generation remains readable.
3. Validation failure preserves the prior manifest/generation.
4. Concurrent cooperative publisher is rejected while the first holds the lock.
5. Path traversal in a generation filename is rejected.
6. Symlinked generations directory is rejected.
7. Symlinked publication root is rejected.

These tests have been **authored but not executed** in this environment. No Linux or Windows result is claimed.

## Explicit limitations / threat-model gaps

- The lock coordinates only cooperating publishers. It does not stop a malicious local process from changing parent entries or files.
- Pathname-based `lstat`, `mkdir`, and `rename` remain subject to races against a writer with access to the same parent. Node's portable high-level APIs do not provide a demonstrated dirfd-relative, no-follow transaction here.
- Same-directory rename replacement semantics must be executed and verified on supported Linux and Windows filesystems. A Windows sharing violation or antivirus lock may fail publication; the old pointer must remain readable.
- File `sync()` is attempted, but parent-directory fsync and full power-loss durability are not implemented or claimed.
- No automatic stale-lock recovery, generation garbage collection, rollback command, reader lease, multi-dataset release manifest, or runtime reader integration.
- A successful unit test cannot prove atomicity under kernel crash, power loss, filesystem corruption, hostile concurrent writers, or every Windows reparse-point configuration.

## Next validation gate

Run the test file directly with Node 22 on Linux and Windows. Then add deterministic failure injection around manifest temp creation and replacement, process-kill replay, replacement-on-existing-target tests, stale-lock recovery review, and a hostile parent-entry replacement harness. If portable Node APIs cannot establish the required hostile-writer invariant, stop the implementation path and consider a native helper or a stronger OS-level ownership boundary.

**Disposition:** SEC-03 remains OPEN. This prototype demonstrates a cooperative publication experiment only; it does not close the TOCTOU finding and is not suitable for production use.
