# SEC-03-R3 — Linux native publication prototype

**Status:** ISOLATED RESEARCH PROTOTYPE — LINUX PUBLISHER + PINNED READER CI PASS (22/22); TRUST BOUNDARY, ACL PROOF, MOUNT TESTING, AND PORTABILITY GATES OPEN  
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

It is configured to run on pushes to this research branch when the crate or workflow changes. It checks formatting, runs all Rust tests, runs Clippy with warnings denied, and records `uname` plus the filesystem containing the checkout. The exact push-triggered run and job logs were retrieved for source commit `026d1ead04379acae51c1eea66975e3bc260fd0b`. Run [46214250549](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46214250549) completed successfully on Ubuntu 26.04, kernel `7.0.0-1020-azure`, ext4, Rust `1.100.1`: formatting PASS, 22/22 tests PASS, and Clippy with `-D warnings` PASS. This is one hosted-runner environment, not broad filesystem, ACL, or crash-durability validation.

## 7. Failure-injection results

Both deterministic failure-injection tests passed in run [46212667178](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46212667178). They exercise application control flow only; they are not power-loss, kernel crash, storage-controller, or filesystem fault simulation.

## 8. Reader and boundary hardening — CI verified on current source

The Rust source now includes `Root::open_current_generation` and `PinnedGeneration`. The reader opens `current.json` once relative to the pinned root FD, requires a bounded regular file, validates a strict schema and canonical UUID, then opens the selected generation relative to a pinned `generations` FD. Subsequent file opens are relative to the pinned generation FD and reject symlinks and non-regular files. Nonblocking opens are used so a FIFO cannot hang the reader before type validation.

The reader opens `current.json` once relative to the pinned root FD, requires a bounded regular file, validates a strict schema and canonical UUID, then opens the selected generation relative to a pinned `generations` FD. Subsequent file opens are relative to the pinned generation FD and reject symlinks, hard links, non-regular files, and group/other-writable files. Nonblocking opens prevent a FIFO from hanging the reader before type validation. `read_file(name, max_bytes)` reads at most the caller-supplied limit plus one byte and returns `InvalidData` if the file exceeds that limit; callers needing streaming access use `open_file`. Manifest reads are capped at 4097 bytes, independently of the initial `fstat` size check.

The current suite contains 22 tests: the publisher race/lock/root checks, manifest pinning and schema validation, symlink/FIFO/hard-link rejection, writable-directory rejection, commit-boundary failure injection, the bounded generation-file read regression, and the bounded manifest read regression. Run [46214250549](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46214250549) passed formatting, all 22 tests, and Clippy with warnings denied on source commit `026d1ead04379acae51c1eea66975e3bc260fd0b`. The reader still depends on the explicit no-GC policy: selected generations must not be removed while readers may still hold them.

## 9. Next gates

1. CI for the current Linux publisher/reader prototype is verified: 21/21 tests, formatting, and Clippy pass in run `46214143167`. Keep this scoped to the tested source commit and runner.
2. Add an explicit trusted-root provisioning/ACL proof on the actual GitHub Actions writer model and any future persistent publisher.
3. Expand adversarial tests to root and parent replacement, mount boundaries (including whether `RESOLVE_NO_XDEV` is required), and separate OS identities. Tests under one identity do not prove ACL isolation.
4. Only after the Linux backend and trust boundary pass independent review, design a narrow Node binding and migrate one synthetic publisher. Production consumers remain out of scope until all five destructive publishers and their workflows are covered.

**No production code or data was changed. No PR, merge, deployment, GSC, or IndexNow action was performed. SEC-03 remains OPEN.**

## 10. References

- `openat2(2)`: https://man7.org/linux/man-pages/man2/openat2.2.html
- rustix `openat2`: https://docs.rs/rustix/latest/rustix/fs/fn.openat2.html
- rustix `renameat`: https://docs.rs/rustix/latest/rustix/fs/fn.renameat.html
- rustix `fsync`: https://docs.rs/rustix/latest/rustix/fs/fn.fsync.html
- rustix `flock`: https://docs.rs/rustix/latest/rustix/fs/fn.flock.html
