# SEC-03-R1 — Immutable output publication (architecture investigation)

**Status:** DESIGN_REVIEW_REQUIRED  
**Branch:** `research/sec-03-immutable-publication`  
**Base:** `eaf8a8bf3281c15b07286c15b56c2e617915db64`  
**Scope:** local filesystem integrity for the index data generators (BR, US, UK and GSC export).  
**Non-goals:** production deployment, sitemap submission, GSC/IndexNow publication, changes to `main`, or claiming race-free deletion.

## 1. Problem statement

The current generators validate an existing output directory and later remove it recursively. The validation and recursive removal are separate pathname-based operations. A concurrent local process able to modify the relevant parent directory may replace an entry after validation and before removal (TOCTOU).

The existing hardening reduces accidental deletion risk and rejects symlinks/reparse-like entries observed during validation. It does **not** bind the later recursive operation to the exact directory object that was inspected. A second `lstat`, `realpath`, or equivalent check only narrows the race window; it does not close it.

## 2. Threat model

In scope:
- A concurrent unprivileged local process that has write permission to the output's parent or to a relevant ancestor.
- Pre-existing symlinks and unexpected filesystem entries.
- Process interruption during generation or publication.
- Disk-full, permission, and rename failures.
- Linux and Windows behavior differences, including Windows sharing violations and reparse points.

Out of scope unless product requirements expand:
- A malicious administrator/root/kernel.
- Filesystem or storage hardware that violates documented OS guarantees.
- Remote attackers without local filesystem write capability.

Security invariant: a generator must never recursively delete an arbitrary path or a directory tree that it did not create and exclusively control during the current run.

## 3. Candidate architecture

### Preferred direction: immutable generations plus a small publication pointer

1. Create a unique generation directory under a controlled parent using an exclusive primitive (`mkdtemp`); do not reuse an existing output tree.
2. Write all generated files only inside that generation directory.
3. Validate the completed generation (expected names, regular files, required metadata, and domain-specific invariants).
4. Publish by atomically replacing a small manifest/pointer file that names the selected generation. The manifest is written to a unique sibling temporary file, flushed where supported, then renamed over the pointer.
5. Readers resolve the pointer once and read only from that immutable generation.
6. Retain old generations. Garbage collection is a separate operation and must not be part of the critical generation/publication path. GC requires an explicit retention policy and a safe ownership protocol; it must not follow links or delete paths based only on a stale pathname check.

This model avoids recursive deletion of the current published output during normal generation. It also allows rollback by restoring the previous pointer.

### Compatibility constraint

The current application/build may expect fixed paths such as `data/`, `data-us/`, `data-uk/` and `.gsc-export/`. Before implementation, enumerate every reader, build step, CI workflow, script and deployment artifact that consumes those paths.

Do not introduce a symlink as the pointer mechanism without a separate Windows reparse-point and privilege analysis. Do not assume replacing a non-empty directory with `rename` is portable or atomic across Linux and Windows.

If fixed-path compatibility cannot be changed safely, evaluate a staged sibling-directory swap as a separate design. It must specify crash recovery for every intermediate state and prove behavior on both OSes; a two-rename sequence with a gap is not an atomic swap.

## 4. Required investigation before implementation

- Inventory all consumers of the four output locations, including static imports, build scripts, tests, CI and deployment configuration.
- Identify whether consumers can resolve a manifest or whether a compatibility adapter is required.
- Determine the required durability level (process crash vs OS crash/power loss) and whether file/directory fsync is required.
- Verify same-volume rename semantics and replacement behavior on supported Linux and Windows filesystems.
- Define generation naming, manifest schema/versioning, validation rules, rollback behavior and stale-generation policy.
- Determine whether concurrent writers are supported. If so, use a publication lock or compare-and-swap protocol; do not let last-writer-wins silently publish stale output.
- Ensure cleanup on normal exit, signals and failures does not delete a path after losing ownership. Prefer leaving an orphan generation over risking deletion outside the owned tree.


## 5.1 Consumer inventory — initial repository inspection

The fixed-directory compatibility constraint is confirmed, not hypothetical:

- Brazil runtime reader: `indice/src/lib/data.ts` resolves `INDICE_DATA_DIR` or `indice/data`, then opens `meta.json`, `municipios.json`, `subclasses.json`, `lastmod.json` and `stats/*.json`.
- US runtime reader: `indice/src/lib/us.ts` resolves `INDICE_US_DATA_DIR` or `indice/data-us`, then opens `meta.json`, `counties.json` and `stats/*.json`.
- UK runtime reader: `indice/src/lib/uk.ts` is present in the repository tree and is the corresponding fixed-layout consumer for `data-uk`; its complete read path must be included in the implementation-level inventory.
- Generator/validation consumers include `indice/scripts/check-data.mjs`, `indice/scripts/build-static-sitemaps.mjs`, `indice/scripts/export-urls-gsc.mjs` and the BR/US/UK ingestion scripts.
- The frontend has an additional snapshot consumer/generator at `frontend/scripts/sync-indice-snapshot.mjs`; it reads the index data and writes `frontend/src/generated/indice-snapshot.json`.
- Workflow consumers include `.github/workflows/indice-data.yml`, `indice-ci.yml` and the sitemap/indexing workflows. The data workflow uploads artifacts, runs the frontend snapshot synchronizer, and selects fixed paths such as `indice/data`, `indice/data-us` and `indice/data-uk` for its dataset-specific PR flow. A storage-layout migration must preserve those artifact and PR semantics; this research branch does not invoke that workflow or create any PR.

**Architecture consequence:** replacing fixed directories with a manifest pointer is not a local helper change. It requires coordinated changes to runtime readers, build-time scripts, snapshot generation, validation, CI and deployment packaging. The existing environment-variable overrides are useful seams for testing, but do not by themselves provide a versioned-generation protocol.

The initial inventory also confirms that BR/US readers cache loaded data in process memory. A publication switch therefore needs a process/rebuild boundary or explicit cache-generation semantics; changing the pointer alone does not refresh an already populated in-memory cache.

## 5. Adversarial acceptance tests

Run on Linux and Windows, with deterministic synchronization barriers rather than timing-only stress:

1. Replace the old output pathname after validation; prove the generator never deletes the replacement or anything outside its owned generation.
2. Replace nested entries with symlinks/junctions/reparse points during generation and before publication.
3. Kill the process at each state transition (generation creation, file write, validation, pointer temp write, pointer rename, cleanup); prove the last published generation remains readable.
4. Simulate disk-full and permission failures; prove no partial generation becomes current.
5. Run two publishers concurrently; prove the published pointer references one fully validated generation and stale writers cannot overwrite a newer generation without an explicit policy.
6. Corrupt or truncate the manifest; readers fail closed or use a verified prior pointer according to the documented recovery rule.
7. Verify garbage collection cannot traverse links, escape its generation root, or race with readers.
8. Run existing unit, typecheck, build, SEO integration, and output-path suites unchanged.

A test that merely repeats `lstat` immediately before `rm` is not an acceptable SEC-03 closure test.

## 6. Exit criteria

SEC-03 may be closed only when:
- The chosen publication model and compatibility impact are reviewed.
- No normal generation path recursively deletes a previously published, shared output tree.
- Failure/recovery semantics are specified and tested.
- Linux and Windows adversarial suites pass.
- Existing consumers and CI pass.
- Residual threat assumptions are documented precisely.

## 7. Current disposition

No production code is changed in this research step. The existing branch `fix/index-output-path-hardening` remains the implementation candidate with CI passing, but SEC-03 remains open. This document is an architecture proposal, not evidence that the race has been fixed.

**Current verdict:** `PASS_WITH_RESTRICTIONS` for the existing hardening; `DESIGN_REVIEW_REQUIRED` for SEC-03-R1.
