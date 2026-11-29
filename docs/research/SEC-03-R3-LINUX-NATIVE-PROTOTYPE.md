# SEC-03-R3 — Linux native publication prototype

**Status:** ISOLATED RESEARCH PROTOTYPE — LINUX PUBLISHER + PINNED READER CI PASS (23/23); SEPARATE-IDENTITY DAC, WRITABLE-PARENT NEGATIVE CONTROL, AND TMPFS MOUNT-CROSSING TESTS PASS; DEPLOYMENT ACL/SUPERVISOR AND PORTABILITY GATES OPEN  
**Branch:** `research/sec-03-immutable-publication`  
**Production status:** SEC-03 remains OPEN  
**Code:** `indice/native-publication-linux/`

## 1. Scope

A Linux-only Rust crate now prototypes the lowest-level publication operations behind a pinned directory capability. It is not called by Node, the BR/US/UK ingest scripts, GSC export, static sitemap generation, or any workflow that publishes production data.

The crate intentionally has no API that accepts an arbitrary output pathname. The caller must supply an already-open directory FD acquired by a trusted supervisor. `Root::from_trusted_fd` duplicates/pins the directory identity through `openat2(".", ...)`.

## 2. Implemented operations

- `openat2` is used with `RESOLVE_BENEATH | RESOLVE_NO_SYMLINKS | RESOLVE_NO_MAGICLINKS | RESOLVE_NO_XDEV` for the root, generations directory, generation directory, files, lock file, and manifest temp file.
- No fallback to `openat`, `canonicalize`, `std::fs::create_dir_all`, or pathname-based validation exists.
- The publisher and reader validate that `generations` and generation directories are owned by the root owner and are not group/other writable.
- The reader validates manifest ownership, single-link status, and write permissions; generation files must be regular, owned by the root owner, single-link, and not group/other writable.
- `RESOLVE_NO_XDEV` is now included in the shared resolution policy to reject traversal across mount points.
- A persistent `.publish.lock` file uses nonblocking kernel `flock`. The inode is retained rather than unlinked, avoiding a lock-path unlink/recreate race. Kernel lock ownership is released when the process exits; the lock file itself remains.
- Generation directories are created exclusively relative to a pinned generations FD.
- Files are created exclusively relative to the pinned generation FD, with strict single-component ASCII filenames.
- File data is synced, then the generation directory and generations directory are synced before commit.
- The manifest temp file is created exclusively relative to the pinned root FD and synced.
- `renameat` replaces `current.json` atomically relative to the same pinned root FD; there is no unlink-then-rename sequence.
- The root directory is synced after rename. If this final sync fails, the error is labeled `COMMIT_STATE_UNCERTAIN`; the rename may already be visible.
- No cleanup of generations, temp files, or lock file is implemented. No garbage collection or stale-state recovery is attempted.

## 3. Tests authored

Twelve unit tests have passed in Linux CI on commit `2f25fa732bbf94f6a2d1a7b0b0039c5ab7aa7069`. The run [46212667178](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46212667178) passed `cargo fmt --check`, all 12 tests, and Clippy with warnings denied. The suite includes seven original publication/race tests, three lock/root metadata rejection tests, and two deterministic commit-boundary failure tests.

The test cases are:

1. Publishes a generation and checks the manifest and file contents.
2. Rejects empty generations and traversal filenames.
3. Pins the root FD, then renames the root pathname and replaces it with a symlink; publication remains in the original directory object.
4. Rejects a symlinked `generations` directory without touching its external target.
5. Deterministically renames the opened `generations` directory and replaces its old name with a symlink before the publisher creates the generation. The publisher writes through the retained directory FD into the original directory object; the external symlink target remains untouched.
6. Uses two concurrent publishers to verify nonblocking `flock` rejects the contender.
7. Places a symlink at `current.json` and verifies atomic rename replaces the link entry rather than following it to modify the external target.
8. Rejects a hardlinked `.publish.lock`.
9. Rejects a lock writable by group/other.
10. Rejects a publication root writable by group/other.
11. Injects a pre-commit error and verifies the previous manifest remains byte-for-byte unchanged.
12. Injects a post-rename/pre-root-fsync error and verifies `COMMIT_STATE_UNCERTAIN` while the new manifest is visible.

The 12-test baseline run above executed on the exact source commit and runner configuration recorded by GitHub Actions; it is one hosted-runner environment, not broad filesystem or crash-durability validation.

The implementation also syncs the root directory after first creating the `generations` entry. A persistent lock inode is used with `flock`, so a crashed process releases kernel lock ownership without leaving a stale lock state; the lock file itself is intentionally retained.

## 4. Threat-model boundary — non-negotiable

This crate does **not** defend against a process with the same effective identity and direct write permission to the publication tree. Such a process can bypass the crate and mutate files itself.

A deployment claiming resistance to hostile local writers must provision the root and its parent under a trusted OS identity/ACL that denies untrusted principals write, delete, and rename rights. The initial FD must be opened by a trusted supervisor from a protected anchor. A pinned FD protects the helper from re-resolving a replaced name; it does not stop another principal with direct directory permissions from moving or modifying the directory object.

The root-replacement test demonstrates namespace pinning, not containment against an attacker allowed to rename the protected root itself. If an attacker can move the directory object outside its trusted parent, operations through the retained FD follow that object to its new location. The protected-parent ACL is what must prevent that move.

The current prototype does not inspect or prove ACLs, ownership, mount options, filesystem type, or supervisor identity. Those are external deployment preconditions and remain unverified.

## 5. Durability and portability limits

- Linux kernel 5.6+ is required for `openat2`; if unavailable, the open operation fails and there is no pathname fallback.
- The workflow records kernel and filesystem information, but one GitHub-hosted runner filesystem is not broad filesystem validation.
- Successful `fsync` calls are not a universal power-loss proof for all storage stacks, virtualized disks, network filesystems, or mount configurations.
- The crate uses `flock`, which is advisory and filesystem-dependent. It coordinates cooperative publishers only.
- The reader API pins one generation from a single manifest read and exposes descriptor-relative file opens. Both manifest parsing and the convenience file-read method enforce byte limits; no Node FFI/IPC boundary exists.
- Windows is unsupported by this crate. No Windows fallback is provided.

## 6. CI gate

Workflow: `.github/workflows/sec03-linux-native.yml`

It is configured to run on pushes to this research branch when the crate or workflow changes. It checks formatting, runs all Rust tests, runs Clippy with warnings denied, and records `uname` plus the filesystem containing the checkout. The exact push-triggered run and job logs were retrieved for source commit `e916874c69b77da7a59342c17981957a2637441e`. Run [46214561219](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46214561219) completed successfully on Ubuntu 26.04, kernel `7.0.0-1020-azure`, ext4, Rust `1.100.1`: formatting PASS, 23/23 unit tests PASS, separate-identity DAC check PASS, tmpfs mount-crossing test PASS, and Clippy with `-D warnings` PASS. The tmpfs fixture was mounted successfully and the `openat2` operation returned Linux `EXDEV` as required by `RESOLVE_NO_XDEV`. This remains one hosted-runner environment, not broad filesystem, deployment ACL, or crash-durability validation.

## 7. Failure-injection results

Both deterministic failure-injection tests passed in run [46212667178](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46212667178). They exercise application control flow only; they are not power-loss, kernel crash, storage-controller, or filesystem fault simulation.

## 8. Reader and boundary hardening — CI verified on current source

The Rust source now includes `Root::open_current_generation` and `PinnedGeneration`. The reader opens `current.json` once relative to the pinned root FD, requires a bounded regular file, validates a strict schema and canonical UUID, then opens the selected generation relative to a pinned `generations` FD. Subsequent file opens are relative to the pinned generation FD and reject symlinks and non-regular files. Nonblocking opens are used so a FIFO cannot hang the reader before type validation.

The reader opens `current.json` once relative to the pinned root FD, requires a bounded regular file, validates a strict schema and canonical UUID, then opens the selected generation relative to a pinned `generations` FD. Subsequent file opens are relative to the pinned generation FD and reject symlinks, hard links, non-regular files, and group/other-writable files. Nonblocking opens prevent a FIFO from hanging the reader before type validation. `read_file(name, max_bytes)` reads at most the caller-supplied limit plus one byte and returns `InvalidData` if the file exceeds that limit; callers needing streaming access use `open_file`. Manifest reads are capped at 4097 bytes, independently of the initial `fstat` size check.

The current suite contains 23 tests: publisher race/lock/root checks, manifest pinning and schema validation, symlink/FIFO/hard-link rejection, writable-directory rejection, commit-boundary failure injection, bounded manifest/file reads, and a conditional mount-boundary test. In the ordinary unit-test pass, the mount test reports a skip unless the workflow provides a privileged fixture. The dedicated workflow step mounted tmpfs and reran that test against the real mount point; it passed by receiving `EXDEV`. The reader still depends on the explicit no-GC policy: selected generations must not be removed while readers may still hold them.

## 9. OS-boundary checks and remaining gates

Run [46214686126](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46214686126) includes three adversarial environment checks:

- **Separate identity / protected parent:** the workflow creates a root-owned `0700` anchor and publication directory, then runs write, rename, and remove attempts as `nobody`. All attempts are denied and the publication directory remains present. This demonstrates Unix DAC ownership/mode separation and protected-parent behavior in the hosted runner. It is not a test of deployment-specific POSIX ACL entries, service-account provisioning, or the real supervisor.
- **Writable-parent negative control:** the workflow deliberately creates a root-owned `0733` parent containing a root-owned `0700` publication directory. The `nobody` identity successfully renames the child through the writable parent. This is an expected negative control, not a regression: it experimentally demonstrates that protecting the child/root alone is insufficient. The parent must independently deny untrusted write/delete/rename rights.
- **Mount crossing:** the workflow successfully mounts a small tmpfs at `mountpoint` under a temporary root, then opens it through `openat2` using the shared `RESOLVE_NO_XDEV` policy. The operation fails with `EXDEV`, as required. This is a real mount-boundary test on the runner, not broad filesystem coverage.

The exact run passed formatting, 23/23 unit tests, the separate-identity check, the writable-parent negative control, the tmpfs mount test, and Clippy with warnings denied. The current source tested was commit `e916874c69b77da7a59342c17981957a2637441e`; the CI workflow including the negative control was tested from workflow commit `3600a6064c57408ae1919583ffdb7c23e09c2a73`.

Remaining gates:

1. Prove the actual deployment's service identities, parent/root ownership and ACL policy, and trusted-anchor/FD acquisition chain. The current DAC test is a controlled fixture, not deployment proof.
2. Repeat on at least one additional supported filesystem and test parent/root replacement under the separate untrusted identity.
3. Independently review the Linux syscall boundary, lock behavior, crash/durability assumptions, and Node API shape.
4. Only after those gates, design a narrow Node binding and migrate one synthetic publisher. Production consumers remain out of scope until all five destructive publishers and their workflows are covered.

**No production code or data was changed. No PR, merge, deployment, GSC, or IndexNow action was performed. SEC-03 remains OPEN.**

## 10. Additional workflow trust-boundary finding and R4 remediation

The initial audit found that the original `.github/workflows/indice-data.yml` combined checkout, `npm ci`, tests, ingestion, and PR publication in one job with write-capable permissions. Checkout credential persistence was enabled by default. No malicious dependency was identified; the finding was an exposure boundary, not proof of compromise.

The R4 remediation is now implemented on the isolated research branch. Ingest runs with `contents: read` and checkout credential persistence disabled. A separate publisher job is guarded to run only from `refs/heads/main`, receives only the required artifact-read/repository-write/PR-write permissions, downloads the run-specific artifact ZIP without automatic extraction, and invokes the trusted standard-library validator `tools/validate_indice_payload.py`. The validator checks exact allowlisted paths, ZIP metadata, manifest hashes, duplicate JSON keys, and BR/US/UK dataset structures before extraction. The publisher creates a unique branch and PR only; it does not merge or deploy.

Run [46216461780](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46216461780) passed the workflow static audit and all 16 synthetic artifact-validator tests, including the source-token scope, 1 GiB ZIP bound, and archive digest checks. The same run passed the Linux native prototype's 23 tests, formatting, Clippy, separate-identity DAC, writable-parent negative control, and tmpfs mount-boundary test.

This is **branch-level implementation and CI evidence only**. The privileged publisher is deliberately main-only and was not executed from this research branch; no real data artifact, PR, merge, deployment, GSC or IndexNow action was performed. R4 therefore has a validated isolated implementation, but main-branch end-to-end operation remains unverified. SEC-03 remains OPEN pending deployment-specific ACL and trusted-supervisor proof, independent review, and eventual synthetic integration. Full analysis is in `docs/research/SEC-03-R4-WORKFLOW-TRUST-SEPARATION.md`.

## 11. References

- `openat2(2)`: https://man7.org/linux/man-pages/man2/openat2.2.html
- rustix `openat2`: https://docs.rs/rustix/latest/rustix/fs/fn.openat2.html
- rustix `renameat`: https://docs.rs/rustix/latest/rustix/fs/fn.renameat.html
- rustix `fsync`: https://docs.rs/rustix/latest/rustix/fs/fn.fsync.html
- rustix `flock`: https://docs.rs/rustix/latest/rustix/fs/fn.flock.html
