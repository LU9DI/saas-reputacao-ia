# SEC-03-R3 — Native publication boundary specification

**Status:** RESEARCH SPECIFICATION — NOT IMPLEMENTED  
**Branch:** `research/sec-03-immutable-publication`  
**Production status:** SEC-03 remains OPEN  
**Scope:** Define the security boundary and platform gates before writing native code.

## 1. R3 finding: clarify what the attacker can actually do

R2 correctly rejects pathname-only checks, but a native directory-handle helper is not, by itself, a security boundary against a process that has the same effective filesystem permissions as the publisher.

If an attacker can directly write, unlink, or rename entries in the publication root (or its parent), it can bypass the helper and mutate the data itself. It may also rename an opened directory to another location; a retained descriptor/handle continues to identify the directory object, not guarantee that the object remains at its original pathname. Handle-relative operations prevent re-resolution through a substituted pathname, but do not revoke another process's filesystem permissions.

Therefore the following two statements must not be conflated:

- **Namespace-race resistance:** an untrusted process can influence pathname components or replace names, but cannot directly mutate the protected publication root or its trusted parent.
- **Same-identity hostile writer:** another process has the same effective OS identity and can directly write/rename/delete publication entries.

The second case cannot be secured by a helper that runs with the same identity and permissions. The attacker can use ordinary filesystem APIs without going through the helper. To claim protection against that attacker, the system needs a genuinely separate OS security principal/broker boundary (or an equivalent mandatory access-control boundary), not merely Rust, FFI, directory handles, random names, or locks.

**R3 threat-model decision:** preserve the user's stated hostile-local-process concern, but do not claim that a native helper alone defeats a hostile process with direct write permission to the same tree. The deployable target must make the publication root and its parent inaccessible for mutation by untrusted identities. A hostile process may still race untrusted ancestor paths, but must not possess write/delete/rename rights over the protected root, its parent, or the helper's private state. If deployment cannot provide that separation, SEC-03 remains unresolved for that deployment.

## 2. Trust anchor and authority model

The helper must not accept an arbitrary caller-controlled absolute path and then claim it has securely opened the root.

Required model:

1. A trusted supervisor/service establishes a private publication parent with an OS ACL/ownership policy that excludes untrusted principals.
2. The helper receives or opens a trusted anchor whose own acquisition chain is controlled. The trust anchor and its ancestors must not be replaceable by the attacker.
3. The helper opens the publication root relative to that anchor, rejects links/reparse points, and retains the resulting directory identity for the full operation.
4. All child names are single path components from a strict allowlist/grammar. No caller-supplied separators, dot components, absolute paths, device names, or alternate streams.
5. The helper does not expose arbitrary path operations, raw handles, or ambient filesystem authority to Node.
6. Untrusted runtime/read-only consumers receive read-only access or a pinned generation capability; they do not receive write/delete rights to the publication parent.

The helper's API is capability-oriented and deliberately narrow:

- `open_private_root(trusted_anchor, leaf_name)`
- `begin_generation(root_cap, generation_id)`
- `create_file_exclusive(generation_cap, leaf_name, bytes)`
- `open_generation_readonly(root_cap, generation_id)`
- `read_manifest_once(root_cap)`
- `replace_manifest_atomic(root_cap, temp_leaf, current_leaf)`
- `sync_file(file_cap)` and `sync_directory(dir_cap)` where supported
- `close(cap)`

No API for recursive deletion, arbitrary rename, arbitrary path joining, or automatic garbage collection is included. Failed/abandoned generations and temp entries are retained for a separate, audited maintenance protocol.

## 3. Platform primitive matrix

### Linux

Candidate implementation: Rust with `rustix` Linux filesystem bindings, using kernel `openat2(2)` and file-descriptor-relative operations.

- Require Linux kernel 5.6+ and a successful runtime capability probe for `openat2`; otherwise return an explicit unsupported-platform error. No silent `openat`/canonicalization fallback for the hostile-namespace guarantee.
- Open each path component from a trusted directory FD. For untrusted components use `RESOLVE_BENEATH | RESOLVE_NO_SYMLINKS | RESOLVE_NO_MAGICLINKS`; add `RESOLVE_NO_XDEV` if the deployment contract prohibits mount crossings.
- Retain `OwnedFd` directory capabilities. Create leaf files with exclusive/no-follow semantics and operate on single-component names relative to retained directory FDs.
- Use `mkdirat`, `renameat2`, and `unlinkat` only with retained parent FDs and validated single-component names. Atomic manifest replacement must occur in the same pinned directory.
- Treat directory fsync support and semantics as filesystem-specific. The implementation must define its durability target and test it on each supported filesystem; do not equate successful file fsync with power-loss durability of the directory entry.
- A pinned FD is not an ACL: the trusted parent and publication directory must not be writable/renameable by an untrusted principal. Otherwise an attacker can move directory objects or mutate entries independently of the helper.

`rustix` is a syscall-binding layer, not the policy by itself. `cap-std` is useful as a capability-oriented API and documents Linux `openat2` use, but its cross-platform surface must not be treated as proof of identical hostile-writer guarantees on Windows. R3 should use the narrow Linux primitives directly where exact flags and fail-closed behavior are required.

### Windows

Candidate implementation: a small Rust FFI layer over directory/file handles and documented NT/Win32 operations. This is a separate security implementation, not a compile-time alias for Linux.

- A directory handle can be obtained with `CreateFileW` plus `FILE_FLAG_BACKUP_SEMANTICS`; use `FILE_FLAG_OPEN_REPARSE_POINT` when inspecting an entry itself, then query `FileAttributeTagInfo` and `FileIdInfo` through `GetFileInformationByHandleEx`.
- Microsoft documents `NtCreateFile`'s `OBJECT_ATTRIBUTES.RootDirectory` as a directory handle, with `ObjectName` interpreted relative to it. This is the candidate for one-component handle-relative opens/creates.
- Microsoft documents `OBJ_DONT_REPARSE` on `OBJECT_ATTRIBUTES`, but the user-mode `NtCreateFile` page lists a narrower set of supported `Attributes` values. Do not assume the flag is a stable user-mode contract without a Windows-version/filesystem support matrix and direct tests. `FILE_OPEN_REPARSE_POINT` only controls opening the final reparse-point entry; it does not, by itself, prove that intermediate components were not traversed.
- The root acquisition chain remains a separate hard gate. A handle-relative child operation is only as trustworthy as the initial trusted directory handle.
- Sharing modes matter: omitting `FILE_SHARE_DELETE` can prevent later delete/rename opens while the handle remains open, but this must be validated against the exact access/share combinations and operational requirements. It is not a replacement for a protected parent ACL.
- Test NTFS and ReFS separately, plus junctions, symbolic links, mount-point reparse tags, alternate data streams, case folding, sharing violations, rename behavior, and file-ID stability.
- If the implementation cannot establish a documented, testable no-reparse path from a trusted anchor and stable relative child operations, the Windows backend must return unsupported. Never fall back to `std::fs`, `canonicalize`, `GetFileAttributes` followed by pathname mutation, or a weaker `cap-std` path walk while retaining the same security claim.

The current public documentation establishes useful primitives, but it does not yet establish the complete concurrency and durability contract required by SEC-03. Windows implementation is therefore **NOT APPROVED FOR CODING AS A SECURITY FIX** until a dedicated Windows prototype and independent review resolve the root-acquisition, reparse, and rename/share semantics.

## 4. Cross-platform publication protocol

1. Obtain the trusted root capability from the trusted supervisor/anchor.
2. Acquire a cooperative publisher lock relative to the root capability. The lock is coordination, not the security boundary.
3. Create a unique generation directory exclusively relative to the pinned `generations` capability.
4. Create every data file exclusively relative to the generation capability; reject duplicate names and unexpected entries.
5. Validate content through already-open file handles or a pinned generation capability, not by reopening caller-controlled absolute paths.
6. Sync each file. Sync the generation directory if supported and required by the declared durability target.
7. Create a unique manifest temp file exclusively relative to the pinned root capability; write and sync it.
8. Atomically replace `current.json` relative to the pinned root capability. Never unlink the current manifest first.
9. Sync the root directory where supported. A failure before atomic replacement must leave the previous manifest untouched; a failure after replacement must be reported as commit-state-uncertain unless the platform can prove the durable state.
10. Readers open the manifest once, validate it, then open and retain the referenced generation capability for the complete read. Do not resolve the pointer once per data file.
11. Do not garbage-collect generations or stale locks in R3. Retention/lease/recovery is a later independent protocol.

## 5. Required adversarial and fault-injection tests

### Linux gate

- Race replacement of every untrusted path component between operations; assert no file is created or removed outside the protected root.
- Swap `root`, `generations`, lock, manifest, and temp names with symlinks, magic links, and renamed directories.
- Verify `openat2` resolution flags and explicit failure when unavailable.
- Verify the trusted parent cannot be renamed or mutated by the test attacker identity.
- Run tests on ext4 and at least one additional supported filesystem; record kernel versions and mount options.
- Inject failures at mkdir, open, write, file fsync, directory fsync, and rename. Check old-manifest readability and explicitly classify post-rename durability uncertainty.
- Test process termination at every transition and restart without automatic deletion of ambiguous state.

### Windows gate

- Repeat the same races with symlinks, junctions, mount-point reparse tags, and directory rename attempts.
- Verify the initial root handle and every relative child handle by file ID and reparse attributes.
- Exercise `NtCreateFile` relative opens with the selected flags on every supported Windows build; reject unsupported behavior rather than downgrading.
- Exercise sharing violations, open-handle rename/delete attempts, atomic replacement, and failure injection on NTFS and ReFS.
- Prove that the trusted parent ACL blocks the attacker identity from moving/replacing the root even while the publisher holds handles.

### Security review gate

- Independently review every unsafe FFI block, handle lifetime, access/share mask, NTSTATUS conversion, and panic/error path.
- Test the public Node API to ensure it cannot request arbitrary paths or recover ambient handles.
- Test a separate untrusted OS identity. Same-identity processes with direct write permission are explicitly outside what the helper alone can defend against.

## 6. R3 disposition and next step

**Disposition: DESIGN GATE — PARTIAL; SEC-03 OPEN.**

R3 establishes that the security claim needs both (a) handle-relative operations and (b) an OS-enforced protected root/parent boundary. It rejects the claim that a native helper can defend a directory against another process that has the same direct write permissions.

Next implementation sequence:

1. Prove the service identity/ACL deployment model and trusted-anchor acquisition on the actual deployment targets.
2. Build and adversarially test the Linux backend as an isolated Rust crate with a narrow Node binding; fail closed if `openat2` is unavailable.
3. Build the Windows backend separately only after the documented API/flag compatibility matrix and independent review are complete.
4. Audit every destructive output path, including `build-static-sitemaps.mjs`, before any integration proposal.
5. Integrate only after both platform gates, reader pinning, publisher protocol, workflow/artifact compatibility, and independent audit pass.

No production source, ingest workflow, reader, `main`, PR, deployment, GSC, or IndexNow is changed by this specification.

## 7. Primary references

- Linux `openat2(2)`: https://man7.org/linux/man-pages/man2/openat2.2.html
- Linux `renameat2(2)`: https://man7.org/linux/man-pages/man2/renameat2.2.html
- Rustix filesystem API: https://docs.rs/rustix/latest/rustix/fs/index.html
- cap-std design and platform notes: https://github.com/bytecodealliance/cap-std
- Microsoft `NtCreateFile` and `RootDirectory`: https://learn.microsoft.com/windows/win32/api/winternl/nf-winternl-ntcreatefile
- Microsoft `OBJECT_ATTRIBUTES` and `OBJ_DONT_REPARSE`: https://learn.microsoft.com/windows/win32/api/ntdef/ns-ntdef-_object_attributes
- Microsoft directory handles: https://learn.microsoft.com/windows/win32/fileio/obtaining-a-handle-to-a-directory
- Microsoft `CreateFile` reparse/share flags: https://learn.microsoft.com/windows/win32/api/fileapi/nf-fileapi-createfilew
- Microsoft file identity and attributes by handle: https://learn.microsoft.com/windows/win32/api/winbase/nf-winbase-getfileinformationbyhandleex

**No security-fix claim is made.**
