//! SEC-03 Linux-only publication primitive prototype.
//!
//! Security preconditions:
//! - `Root::from_trusted_fd` must receive a directory FD opened by a trusted
//!   supervisor from a trusted anchor.
//! - The root and its parent must be protected by OS ownership/ACLs so untrusted
//!   identities cannot create, rename, unlink, or write entries there.
//! - This module does not defend against a same-identity process with direct
//!   write permission to the tree. Such a process can bypass this API.
//! - No pathname fallback is provided when openat2 is unavailable.
//!
//! Research prototype only. Not wired into Node or production publishers.
//! The GitHub Actions ingest/publish privilege split is a separate security boundary.

#![cfg(target_os = "linux")]

use rustix::fd::OwnedFd;
use rustix::fs::{
    flock, fstat, fsync, mkdirat, openat2, renameat, FileType, FlockOperation, Mode, OFlags,
    ResolveFlags,
};
use rustix::io::Errno;
use serde::Deserialize;
use std::collections::BTreeMap;
use std::fs::File;
use std::io::{self, Read, Write};

const RESOLVE: ResolveFlags = ResolveFlags::from_bits_truncate(
    ResolveFlags::BENEATH.bits()
        | ResolveFlags::NO_SYMLINKS.bits()
        | ResolveFlags::NO_MAGICLINKS.bits()
        | ResolveFlags::NO_XDEV.bits(),
);
const PRIVATE_DIR: Mode = Mode::from_bits_truncate(0o700);
const PRIVATE_FILE: Mode = Mode::from_bits_truncate(0o600);
const LOCK_NAME: &str = ".publish.lock";
const GENERATIONS_NAME: &str = "generations";
const CURRENT_NAME: &str = "current.json";

fn io_error(error: Errno) -> io::Error {
    io::Error::from_raw_os_error(error.raw_os_error())
}

fn open_dir(parent: &OwnedFd, name: &str) -> io::Result<OwnedFd> {
    openat2(
        parent,
        name,
        OFlags::RDONLY | OFlags::DIRECTORY | OFlags::CLOEXEC,
        Mode::empty(),
        RESOLVE,
    )
    .map_err(io_error)
}

fn write_exclusive(parent: &OwnedFd, name: &str, bytes: &[u8]) -> io::Result<()> {
    validate_leaf(name)?;
    let fd = openat2(
        parent,
        name,
        OFlags::WRONLY | OFlags::CREATE | OFlags::EXCL | OFlags::CLOEXEC | OFlags::NOFOLLOW,
        PRIVATE_FILE,
        RESOLVE,
    )
    .map_err(io_error)?;
    let mut file = File::from(fd);
    file.write_all(bytes)?;
    file.sync_all()
}

fn validate_directory(fd: &OwnedFd, expected_uid: u32) -> io::Result<()> {
    let metadata = fstat(fd).map_err(io_error)?;
    if FileType::from_raw_mode(metadata.st_mode) != FileType::Directory
        || metadata.st_uid != expected_uid
        || metadata.st_mode & 0o022 != 0
    {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "publication directory must be owned by the root owner and not writable by group/other",
        ));
    }
    Ok(())
}

fn validate_root_and_lock(root_fd: &OwnedFd, lock_fd: &OwnedFd) -> io::Result<()> {
    let root = fstat(root_fd).map_err(io_error)?;
    let lock = fstat(lock_fd).map_err(io_error)?;

    // The root must not be writable by group/other. Parent ACLs and trusted
    // supervisor provisioning remain external requirements.
    if FileType::from_raw_mode(root.st_mode) != FileType::Directory || root.st_mode & 0o022 != 0 {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "publication root must be a directory not writable by group/other",
        ));
    }

    // O_NOFOLLOW rejects a final symlink, but not hardlinks or special files.
    // Require a single-link regular lock owned by the root owner and not
    // writable by group/other before relying on flock for coordination.
    if FileType::from_raw_mode(lock.st_mode) != FileType::RegularFile
        || lock.st_nlink != 1
        || lock.st_uid != root.st_uid
        || lock.st_mode & 0o022 != 0
    {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "publication lock must be a single-link regular file owned by root owner and not writable by group/other",
        ));
    }
    Ok(())
}

fn validate_leaf(name: &str) -> io::Result<()> {
    let valid = !name.is_empty()
        && name.len() <= 128
        && name != "."
        && name != ".."
        && name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b'-'));
    if valid {
        Ok(())
    } else {
        Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "filename must be one safe ASCII path component",
        ))
    }
}

/// A reader capability pinned to one immutable generation directory.
#[derive(Debug)]
pub struct PinnedGeneration {
    fd: OwnedFd,
    generation: String,
    owner_uid: u32,
}

impl PinnedGeneration {
    pub fn generation(&self) -> &str {
        &self.generation
    }

    /// Opens one regular file relative to the pinned generation directory.
    /// The filename must be a single safe ASCII component; symlinks are rejected.
    pub fn open_file(&self, name: &str) -> io::Result<File> {
        validate_leaf(name)?;
        let fd = openat2(
            &self.fd,
            name,
            OFlags::RDONLY | OFlags::NONBLOCK | OFlags::CLOEXEC | OFlags::NOFOLLOW,
            Mode::empty(),
            RESOLVE,
        )
        .map_err(io_error)?;
        let metadata = fstat(&fd).map_err(io_error)?;
        if FileType::from_raw_mode(metadata.st_mode) != FileType::RegularFile
            || metadata.st_uid != self.owner_uid
            || metadata.st_nlink != 1
            || metadata.st_mode & 0o022 != 0
        {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "generation entry is not a regular file",
            ));
        }
        Ok(File::from(fd))
    }

    /// Reads a file only up to the caller-supplied byte limit.
    ///
    /// The extra byte distinguishes an exact-limit file from an oversized one;
    /// callers needing streaming access should use `open_file` directly.
    pub fn read_file(&self, name: &str, max_bytes: u64) -> io::Result<Vec<u8>> {
        if max_bytes == u64::MAX {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "read limit must be smaller than u64::MAX",
            ));
        }
        let file = self.open_file(name)?;
        let mut limited = file.take(max_bytes + 1);
        let mut contents = Vec::new();
        limited.read_to_end(&mut contents)?;
        if contents.len() as u64 > max_bytes {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "generation file exceeds caller-supplied read limit",
            ));
        }
        Ok(contents)
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Manifest {
    schema: u32,
    generation: String,
}

/// A pinned publication-root capability.
///
/// The caller must acquire the initial FD through a trusted supervisor/anchor.
/// This constructor duplicates the directory identity via openat2(".") and
/// refuses unsupported kernels or resolution behavior.
pub struct Root {
    fd: OwnedFd,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum FailurePoint {
    BeforeManifestRename,
    AfterManifestRenameBeforeRootSync,
}

fn injected_failure(point: FailurePoint) -> io::Error {
    io::Error::other(format!("INJECTED_FAILURE: {point:?}"))
}

impl Root {
    pub fn from_trusted_fd(trusted_fd: OwnedFd) -> io::Result<Self> {
        let fd = openat2(
            &trusted_fd,
            ".",
            OFlags::RDONLY | OFlags::DIRECTORY | OFlags::CLOEXEC,
            Mode::empty(),
            RESOLVE,
        )
        .map_err(io_error)?;
        Ok(Self { fd })
    }

    pub fn open_current_generation(&self) -> io::Result<PinnedGeneration> {
        self.open_current_generation_with_hook(|| {})
    }

    fn open_current_generation_with_hook<F>(
        &self,
        after_manifest_read: F,
    ) -> io::Result<PinnedGeneration>
    where
        F: FnOnce(),
    {
        // Resolve and read the manifest exactly once. The open FD pins the
        // manifest inode even if current.json is atomically replaced later.
        let manifest_fd = openat2(
            &self.fd,
            CURRENT_NAME,
            OFlags::RDONLY | OFlags::NONBLOCK | OFlags::CLOEXEC | OFlags::NOFOLLOW,
            Mode::empty(),
            RESOLVE,
        )
        .map_err(io_error)?;
        let manifest_metadata = fstat(&manifest_fd).map_err(io_error)?;
        let root_uid = fstat(&self.fd).map_err(io_error)?.st_uid;
        validate_directory(&self.fd, root_uid)?;
        if FileType::from_raw_mode(manifest_metadata.st_mode) != FileType::RegularFile
            || manifest_metadata.st_size <= 0
            || manifest_metadata.st_size > 4096
            || manifest_metadata.st_uid != root_uid
            || manifest_metadata.st_nlink != 1
            || manifest_metadata.st_mode & 0o022 != 0
        {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "current manifest must be a non-empty regular file no larger than 4096 bytes",
            ));
        }
        let manifest_file = File::from(manifest_fd);
        let mut limited_manifest = manifest_file.take(4097);
        let mut bytes = Vec::with_capacity(manifest_metadata.st_size as usize);
        limited_manifest.read_to_end(&mut bytes)?;
        if bytes.len() > 4096 {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "current manifest exceeds 4096 bytes",
            ));
        }
        let manifest: Manifest = serde_json::from_slice(&bytes)
            .map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error))?;
        if manifest.schema != 1 {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "unsupported publication manifest schema",
            ));
        }
        let parsed_generation = uuid::Uuid::parse_str(&manifest.generation)
            .map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error))?;
        if parsed_generation.to_string() != manifest.generation {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "manifest generation must be a canonical lowercase UUID",
            ));
        }

        after_manifest_read();

        // The generation is opened relative to a pinned generations FD.
        // No later current.json lookup occurs, and no GC is implemented.
        let generations_fd = open_dir(&self.fd, GENERATIONS_NAME)?;
        validate_directory(&generations_fd, root_uid)?;
        let generation_fd = open_dir(&generations_fd, &manifest.generation)?;
        validate_directory(&generation_fd, root_uid)?;
        Ok(PinnedGeneration {
            fd: generation_fd,
            generation: manifest.generation,
            owner_uid: root_uid,
        })
    }

    pub fn publish(&self, files: &BTreeMap<String, Vec<u8>>) -> io::Result<String> {
        self.publish_with_hook(files, || {})
    }

    // Private deterministic seam used only by the adversarial unit test.
    fn publish_with_hook<F>(
        &self,
        files: &BTreeMap<String, Vec<u8>>,
        after_generations_open: F,
    ) -> io::Result<String>
    where
        F: FnOnce(),
    {
        self.publish_with_failure_hook(files, after_generations_open, None)
    }

    fn publish_with_failure_hook<F>(
        &self,
        files: &BTreeMap<String, Vec<u8>>,
        after_generations_open: F,
        fail_at: Option<FailurePoint>,
    ) -> io::Result<String>
    where
        F: FnOnce(),
    {
        if files.is_empty() {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "generation must contain at least one file",
            ));
        }
        for name in files.keys() {
            validate_leaf(name)?;
        }

        // A persistent lock inode avoids stale pathname locks: flock ownership
        // is released by the kernel when the process exits. The root ACL is
        // still required; flock is cooperative coordination, not authorization.
        let lock_fd = openat2(
            &self.fd,
            LOCK_NAME,
            OFlags::RDWR | OFlags::CREATE | OFlags::CLOEXEC | OFlags::NOFOLLOW,
            PRIVATE_FILE,
            RESOLVE,
        )
        .map_err(io_error)?;
        validate_root_and_lock(&self.fd, &lock_fd)?;
        flock(&lock_fd, FlockOperation::NonBlockingLockExclusive).map_err(io_error)?;

        // Create-if-absent, then reopen relative to the pinned root with
        // openat2 restrictions. No canonicalize/pathname fallback.
        match mkdirat(&self.fd, GENERATIONS_NAME, PRIVATE_DIR) {
            Ok(()) => {}
            Err(Errno::EXIST) => {}
            Err(error) => return Err(io_error(error)),
        }
        let generations_fd = open_dir(&self.fd, GENERATIONS_NAME)?;
        let root_uid = fstat(&self.fd).map_err(io_error)?.st_uid;
        validate_directory(&generations_fd, root_uid)?;
        // Persist creation of the generations entry when it was newly made.
        fsync(&self.fd).map_err(io_error)?;
        after_generations_open();

        let generation = uuid::Uuid::new_v4().to_string();
        mkdirat(&generations_fd, generation.as_str(), PRIVATE_DIR).map_err(io_error)?;
        let generation_fd = open_dir(&generations_fd, generation.as_str())?;
        validate_directory(&generation_fd, root_uid)?;

        for (name, contents) in files {
            write_exclusive(&generation_fd, name, contents)?;
        }

        // Persist file contents and the generation directory entry before
        // making the manifest visible.
        fsync(&generation_fd).map_err(io_error)?;
        fsync(&generations_fd).map_err(io_error)?;

        let manifest_temp = format!(".current.{generation}.tmp");
        let manifest = format!("{{\"schema\":1,\"generation\":\"{generation}\"}}\n");
        write_exclusive(&self.fd, &manifest_temp, manifest.as_bytes())?;

        // Inject a deterministic pre-commit error after all staged data is
        // durable but before the atomic manifest switch.
        if fail_at == Some(FailurePoint::BeforeManifestRename) {
            return Err(injected_failure(FailurePoint::BeforeManifestRename));
        }

        // Both names are single components relative to the same pinned root.
        // renameat atomically replaces current.json; it does not follow a
        // symlink at the destination. No unlink-then-rename gap.
        renameat(&self.fd, manifest_temp.as_str(), &self.fd, CURRENT_NAME).map_err(io_error)?;

        // Simulate the uncertain durability boundary: the new manifest is
        // already visible, but the root directory fsync has not been confirmed.
        if fail_at == Some(FailurePoint::AfterManifestRenameBeforeRootSync) {
            return Err(io::Error::other(
                "COMMIT_STATE_UNCERTAIN: injected failure after manifest rename and before root fsync",
            ));
        }

        // If this fails, the rename may already be visible but durability is
        // uncertain. The caller must not blindly retry as if nothing committed.
        fsync(&self.fd).map_err(|error| {
            io::Error::new(
                error.kind(),
                format!("COMMIT_STATE_UNCERTAIN: manifest rename succeeded but root fsync failed: {error}"),
            )
        })?;

        drop(lock_fd); // kernel releases flock; persistent lock inode remains.
        Ok(generation)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use rustix::fs::{open, OFlags};
    use std::fs;
    use std::os::unix::fs::symlink;
    use tempfile::tempdir;

    fn root_cap(path: &std::path::Path) -> Root {
        let fd = open(
            path,
            OFlags::RDONLY | OFlags::DIRECTORY | OFlags::CLOEXEC,
            Mode::empty(),
        )
        .expect("open trusted test root");
        Root::from_trusted_fd(fd).expect("openat2 trusted root capability")
    }

    fn fixture_files() -> BTreeMap<String, Vec<u8>> {
        BTreeMap::from([
            ("meta.json".to_string(), br#"{"ok":true}"#.to_vec()),
            ("data.txt".to_string(), b"synthetic-data".to_vec()),
        ])
    }

    #[test]
    fn publishes_complete_generation_and_manifest() {
        let temp = tempdir().unwrap();
        let root = root_cap(temp.path());
        let generation = root.publish(&fixture_files()).unwrap();

        let manifest: serde_json::Value =
            serde_json::from_slice(&fs::read(temp.path().join(CURRENT_NAME)).unwrap()).unwrap();
        assert_eq!(manifest["schema"], 1);
        assert_eq!(manifest["generation"], generation);
        assert_eq!(
            fs::read(
                temp.path()
                    .join(GENERATIONS_NAME)
                    .join(generation)
                    .join("data.txt")
            )
            .unwrap(),
            b"synthetic-data"
        );
    }

    #[test]
    fn rejects_path_components_and_empty_generations() {
        let temp = tempdir().unwrap();
        let root = root_cap(temp.path());
        assert_eq!(
            root.publish(&BTreeMap::new()).unwrap_err().kind(),
            io::ErrorKind::InvalidInput
        );
        let bad = BTreeMap::from([("../outside".to_string(), b"no".to_vec())]);
        assert_eq!(
            root.publish(&bad).unwrap_err().kind(),
            io::ErrorKind::InvalidInput
        );
    }

    #[test]
    fn pinned_root_fd_does_not_follow_replaced_root_path() {
        let parent = tempdir().unwrap();
        let external = tempdir().unwrap();
        let root_path = parent.path().join("publication-root");
        let moved_root = parent.path().join("publication-root-pinned-object");
        fs::create_dir(&root_path).unwrap();
        fs::write(external.path().join("sentinel"), b"untouched").unwrap();

        let root = root_cap(&root_path);
        fs::rename(&root_path, &moved_root).unwrap();
        symlink(external.path(), &root_path).unwrap();

        let generation = root.publish(&fixture_files()).unwrap();
        assert!(moved_root
            .join(GENERATIONS_NAME)
            .join(generation)
            .join("data.txt")
            .exists());
        assert_eq!(
            fs::read(external.path().join("sentinel")).unwrap(),
            b"untouched"
        );
        assert_eq!(fs::read_dir(external.path()).unwrap().count(), 1);
    }

    #[test]
    fn openat2_rejects_symlinked_generations_directory() {
        let temp = tempdir().unwrap();
        let external = tempdir().unwrap();
        fs::write(external.path().join("sentinel"), b"untouched").unwrap();
        symlink(external.path(), temp.path().join(GENERATIONS_NAME)).unwrap();

        let root = root_cap(temp.path());
        assert!(root.publish(&fixture_files()).is_err());
        assert_eq!(
            fs::read(external.path().join("sentinel")).unwrap(),
            b"untouched"
        );
        assert_eq!(fs::read_dir(external.path()).unwrap().count(), 1);
    }

    #[test]
    fn pinned_generations_fd_does_not_follow_replaced_path() {
        let temp = tempdir().unwrap();
        let external = tempdir().unwrap();
        fs::write(external.path().join("sentinel"), b"untouched").unwrap();

        let root = root_cap(temp.path());
        let generation = root
            .publish_with_hook(&fixture_files(), || {
                let original = temp.path().join(GENERATIONS_NAME);
                let moved = temp.path().join("generations-pinned-object");
                fs::rename(&original, &moved).unwrap();
                symlink(external.path(), &original).unwrap();
            })
            .unwrap();

        // The open directory FD still identifies the original directory object.
        // The write follows that FD, not the attacker-replaced pathname.
        assert_eq!(
            fs::read(
                temp.path()
                    .join("generations-pinned-object")
                    .join(&generation)
                    .join("data.txt")
            )
            .unwrap(),
            b"synthetic-data"
        );
        assert_eq!(
            fs::read(external.path().join("sentinel")).unwrap(),
            b"untouched"
        );
        assert_eq!(fs::read_dir(external.path()).unwrap().count(), 1);
    }

    #[test]
    fn rejects_hardlinked_publish_lock() {
        let temp = tempdir().unwrap();
        let external = tempdir().unwrap();
        let external_lock = external.path().join("external-lock");
        fs::write(&external_lock, b"not-a-private-lock").unwrap();
        fs::hard_link(&external_lock, temp.path().join(LOCK_NAME)).unwrap();

        let root = root_cap(temp.path());
        let error = root.publish(&fixture_files()).unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::PermissionDenied);
        assert_eq!(fs::read(&external_lock).unwrap(), b"not-a-private-lock");
    }

    #[test]
    fn rejects_group_or_other_writable_publish_lock() {
        use std::os::unix::fs::PermissionsExt;

        let temp = tempdir().unwrap();
        let lock_path = temp.path().join(LOCK_NAME);
        fs::write(&lock_path, b"").unwrap();
        fs::set_permissions(&lock_path, fs::Permissions::from_mode(0o666)).unwrap();

        let root = root_cap(temp.path());
        let error = root.publish(&fixture_files()).unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::PermissionDenied);
        assert!(!temp.path().join(CURRENT_NAME).exists());
    }

    #[test]
    fn rejects_group_or_other_writable_publication_root() {
        use std::os::unix::fs::PermissionsExt;

        let temp = tempdir().unwrap();
        fs::set_permissions(temp.path(), fs::Permissions::from_mode(0o777)).unwrap();

        let root = root_cap(temp.path());
        let error = root.publish(&fixture_files()).unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::PermissionDenied);
        assert!(!temp.path().join(CURRENT_NAME).exists());
    }

    #[test]
    fn resolve_no_xdev_rejects_mountpoint_when_fixture_is_provided() {
        let Some(root_path) = std::env::var_os("SEC03_MOUNT_TEST_ROOT") else {
            eprintln!(
                "SKIP: SEC03_MOUNT_TEST_ROOT is not set; privileged mount fixture unavailable"
            );
            return;
        };
        let root = root_cap(std::path::Path::new(&root_path));
        let error = open_dir(&root.fd, "mountpoint").unwrap_err();
        // Linux EXDEV: RESOLVE_NO_XDEV must reject crossing into the tmpfs mount.
        assert_eq!(error.raw_os_error(), Some(18));
    }

    #[test]
    fn reader_pins_generation_from_one_manifest_read() {
        let temp = tempdir().unwrap();
        let root = root_cap(temp.path());
        let first_generation = root.publish(&fixture_files()).unwrap();

        let reader = root
            .open_current_generation_with_hook(|| {
                // Replace current.json after the reader has opened and parsed
                // the manifest. The reader must continue with the old UUID.
                root.publish(&BTreeMap::from([(
                    "data.txt".to_string(),
                    b"new-generation".to_vec(),
                )]))
                .unwrap();
            })
            .unwrap();

        assert_eq!(reader.generation(), first_generation);
        assert_eq!(
            reader.read_file("data.txt", 1024).unwrap(),
            b"synthetic-data"
        );
        let current: serde_json::Value =
            serde_json::from_slice(&fs::read(temp.path().join(CURRENT_NAME)).unwrap()).unwrap();
        assert_ne!(current["generation"], first_generation);
    }

    #[test]
    fn reader_rejects_group_writable_publication_root() {
        use std::os::unix::fs::PermissionsExt;

        let temp = tempdir().unwrap();
        let root = root_cap(temp.path());
        root.publish(&fixture_files()).unwrap();
        fs::set_permissions(temp.path(), fs::Permissions::from_mode(0o777)).unwrap();

        let error = root.open_current_generation().unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::PermissionDenied);
    }

    #[test]
    fn reader_rejects_generation_file_over_caller_limit() {
        let temp = tempdir().unwrap();
        let root = root_cap(temp.path());
        root.publish(&fixture_files()).unwrap();

        let reader = root.open_current_generation().unwrap();
        let error = reader.read_file("data.txt", 4).unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::InvalidData);
    }

    #[test]
    fn reader_rejects_oversized_manifest() {
        let temp = tempdir().unwrap();
        let root = root_cap(temp.path());
        fs::write(temp.path().join(CURRENT_NAME), vec![b'x'; 4097]).unwrap();

        let error = root.open_current_generation().unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::InvalidData);
    }

    #[test]
    fn reader_rejects_unknown_manifest_fields_and_bad_schema() {
        let temp = tempdir().unwrap();
        let root = root_cap(temp.path());
        let generation = root.publish(&fixture_files()).unwrap();
        let malformed = serde_json::json!({
            "schema": 2,
            "generation": generation,
            "extra": true,
        })
        .to_string();
        fs::write(temp.path().join(CURRENT_NAME), malformed).unwrap();

        let error = root.open_current_generation().unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::InvalidData);
    }

    #[test]
    fn reader_rejects_symlinked_manifest_file() {
        let temp = tempdir().unwrap();
        let external = tempdir().unwrap();
        fs::write(external.path().join("manifest.json"), b"{}").unwrap();
        symlink(
            external.path().join("manifest.json"),
            temp.path().join(CURRENT_NAME),
        )
        .unwrap();

        let root = root_cap(temp.path());
        assert!(root.open_current_generation().is_err());
    }

    #[test]
    fn publisher_rejects_group_writable_preexisting_generations_directory() {
        use std::os::unix::fs::PermissionsExt;

        let temp = tempdir().unwrap();
        fs::create_dir(temp.path().join(GENERATIONS_NAME)).unwrap();
        fs::set_permissions(
            temp.path().join(GENERATIONS_NAME),
            fs::Permissions::from_mode(0o777),
        )
        .unwrap();

        let root = root_cap(temp.path());
        let error = root.publish(&fixture_files()).unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::PermissionDenied);
        assert!(!temp.path().join(CURRENT_NAME).exists());
    }

    #[test]
    fn reader_rejects_hardlinked_generation_file() {
        let temp = tempdir().unwrap();
        let external = tempdir().unwrap();
        let root = root_cap(temp.path());
        let generation = root.publish(&fixture_files()).unwrap();
        let data_path = temp
            .path()
            .join(GENERATIONS_NAME)
            .join(&generation)
            .join("data.txt");
        let outside = external.path().join("outside.txt");
        fs::write(&outside, b"external-content").unwrap();
        fs::remove_file(&data_path).unwrap();
        fs::hard_link(&outside, &data_path).unwrap();

        let reader = root.open_current_generation().unwrap();
        assert!(reader.read_file("data.txt", 1024).is_err());
        assert_eq!(fs::read(&outside).unwrap(), b"external-content");
    }

    #[test]
    fn reader_rejects_symlinked_generation_file() {
        let temp = tempdir().unwrap();
        let external = tempdir().unwrap();
        fs::write(external.path().join("outside.txt"), b"outside").unwrap();

        let root = root_cap(temp.path());
        let generation = root.publish(&fixture_files()).unwrap();
        let data_path = temp
            .path()
            .join(GENERATIONS_NAME)
            .join(&generation)
            .join("data.txt");
        fs::remove_file(&data_path).unwrap();
        symlink(external.path().join("outside.txt"), &data_path).unwrap();

        let reader = root.open_current_generation().unwrap();
        assert!(reader.read_file("data.txt", 1024).is_err());
        assert_eq!(
            fs::read(external.path().join("outside.txt")).unwrap(),
            b"outside"
        );
    }

    #[test]
    fn reader_rejects_fifo_manifest_without_blocking() {
        use rustix::fs::mkfifoat;

        let temp = tempdir().unwrap();
        let root = root_cap(temp.path());
        mkfifoat(&root.fd, CURRENT_NAME, Mode::from_bits_truncate(0o600)).unwrap();

        let error = root.open_current_generation().unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::InvalidData);
    }

    #[test]
    fn pre_commit_failure_preserves_previous_manifest() {
        let temp = tempdir().unwrap();
        let root = root_cap(temp.path());
        let first_generation = root.publish(&fixture_files()).unwrap();
        let previous_manifest = fs::read(temp.path().join(CURRENT_NAME)).unwrap();

        let error = root
            .publish_with_failure_hook(
                &fixture_files(),
                || {},
                Some(FailurePoint::BeforeManifestRename),
            )
            .unwrap_err();

        assert_eq!(error.kind(), io::ErrorKind::Other);
        assert!(error.to_string().contains("INJECTED_FAILURE"));
        assert_eq!(
            fs::read(temp.path().join(CURRENT_NAME)).unwrap(),
            previous_manifest
        );
        let manifest: serde_json::Value = serde_json::from_slice(&previous_manifest).unwrap();
        assert_eq!(manifest["generation"], first_generation);
    }

    #[test]
    fn post_rename_failure_reports_uncertain_commit_and_new_manifest_is_visible() {
        let temp = tempdir().unwrap();
        let root = root_cap(temp.path());

        let error = root
            .publish_with_failure_hook(
                &fixture_files(),
                || {},
                Some(FailurePoint::AfterManifestRenameBeforeRootSync),
            )
            .unwrap_err();

        assert!(error.to_string().contains("COMMIT_STATE_UNCERTAIN"));
        let manifest: serde_json::Value =
            serde_json::from_slice(&fs::read(temp.path().join(CURRENT_NAME)).unwrap()).unwrap();
        let generation = manifest["generation"].as_str().unwrap();
        assert!(temp
            .path()
            .join(GENERATIONS_NAME)
            .join(generation)
            .join("data.txt")
            .exists());
    }

    #[test]
    fn flock_rejects_a_concurrent_cooperative_publisher() {
        use std::sync::{Arc, Barrier};
        use std::thread;

        let temp = tempdir().unwrap();
        let root = Arc::new(root_cap(temp.path()));
        let barrier = Arc::new(Barrier::new(2));
        let worker_root = Arc::clone(&root);
        let worker_barrier = Arc::clone(&barrier);

        let worker = thread::spawn(move || {
            worker_root
                .publish_with_hook(&fixture_files(), || {
                    worker_barrier.wait();
                    worker_barrier.wait();
                })
                .unwrap()
        });

        barrier.wait();
        let contender = root.publish(&fixture_files()).unwrap_err();
        assert_eq!(contender.kind(), io::ErrorKind::WouldBlock);
        barrier.wait();
        assert!(!worker.join().unwrap().is_empty());
    }

    #[test]
    fn atomic_manifest_replace_replaces_symlink_entry_without_following_it() {
        let temp = tempdir().unwrap();
        let external = tempdir().unwrap();
        fs::write(external.path().join("sentinel.json"), b"do-not-touch").unwrap();
        symlink(
            external.path().join("sentinel.json"),
            temp.path().join(CURRENT_NAME),
        )
        .unwrap();

        let root = root_cap(temp.path());
        root.publish(&fixture_files()).unwrap();

        assert_eq!(
            fs::read(external.path().join("sentinel.json")).unwrap(),
            b"do-not-touch"
        );
        assert!(!fs::symlink_metadata(temp.path().join(CURRENT_NAME))
            .unwrap()
            .file_type()
            .is_symlink());
    }
}
