/**
 * SEC-03-R1 research prototype — immutable generations + manifest pointer.
 *
 * Node 22, built-ins only. Synthetic fixtures only; not integrated into ingestion.
 * Cooperative publisher lock is fail-fast. A stale lock after process death requires
 * manual recovery. No generation garbage collection is implemented.
 */
import { randomUUID } from 'node:crypto';
import {
  mkdir, open, readFile, lstat, readdir, rename, rmdir,
} from 'node:fs/promises';
import path from 'node:path';

const GENERATION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

async function assertRealDirectory(dir, { allowMissing = false } = {}) {
  try {
    const st = await lstat(dir);
    if (!st.isDirectory() || st.isSymbolicLink()) {
      throw new Error(`Expected a real directory, refusing: ${dir}`);
    }
  } catch (error) {
    if (allowMissing && error?.code === 'ENOENT') return false;
    throw error;
  }
  return true;
}

async function readCurrent(root) {
  const manifestPath = path.join(root, 'current.json');
  const st = await lstat(manifestPath);
  if (!st.isFile() || st.isSymbolicLink()) {
    throw new Error('Current manifest is not a regular file');
  }

  const raw = await readFile(manifestPath, 'utf8');
  const manifest = JSON.parse(raw);
  if (
    manifest?.schema !== 1 ||
    typeof manifest.generation !== 'string' ||
    !GENERATION_ID.test(manifest.generation)
  ) {
    throw new Error('Invalid publication manifest');
  }

  const generations = path.join(root, 'generations');
  await assertRealDirectory(generations);
  const generationPath = path.join(generations, manifest.generation);
  await assertRealDirectory(generationPath);
  return { ...manifest, generationPath };
}

export async function publishGeneration({
  root,
  files,
  validate = async () => {},
  beforeCommit = async () => {},
  // Test seam for deterministic replacement-failure injection; research-only API.
  replaceManifest = rename,
  // Deterministic race seam for the research harness; never used by production consumers.
  afterGenerationsCheck = async () => {},
}) {
  if (!root || !files || typeof files !== 'object' || Array.isArray(files)) {
    throw new TypeError('root and a files object are required');
  }

  const absoluteRoot = path.resolve(root);
  await mkdir(absoluteRoot, { recursive: true });
  await assertRealDirectory(absoluteRoot);

  const generations = path.join(absoluteRoot, 'generations');
  await mkdir(generations, { recursive: true });
  await assertRealDirectory(generations);
  await afterGenerationsCheck(generations);

  const lock = path.join(absoluteRoot, '.publish.lock');
  // mkdir is the exclusive, cooperative lock primitive. Never auto-break stale locks.
  await mkdir(lock);

  let generationPath;
  try {
    const generation = randomUUID();
    generationPath = path.join(generations, generation);
    await mkdir(generationPath);

    for (const [name, contents] of Object.entries(files)) {
      if (!FILE_NAME.test(name) || name === '.' || name === '..') {
        throw new Error(`Invalid generation filename: ${name}`);
      }
      if (typeof contents !== 'string' && !Buffer.isBuffer(contents)) {
        throw new TypeError(`File contents must be string or Buffer: ${name}`);
      }
      const target = path.join(generationPath, name);
      const handle = await open(target, 'wx', 0o600);
      try {
        await handle.writeFile(contents);
        await handle.sync();
      } finally {
        await handle.close();
      }
    }

    const entries = await readdir(generationPath);
    if (entries.length !== Object.keys(files).length) {
      throw new Error('Generation contents changed during construction');
    }
    await validate(generationPath);
    await beforeCommit(generationPath);

    const manifest = JSON.stringify({
      schema: 1,
      generation,
      publishedAt: new Date().toISOString(),
    }) + '\n';

    const manifestTemp = path.join(absoluteRoot, `.current.${randomUUID()}.tmp`);
    const handle = await open(manifestTemp, 'wx', 0o600);
    try {
      await handle.writeFile(manifest, 'utf8');
      await handle.sync();
    } finally {
      await handle.close();
    }

    // Same-directory rename: behavior and replacement guarantees must be verified
    // on each supported OS/filesystem. This prototype makes no power-loss claim.
    await replaceManifest(manifestTemp, path.join(absoluteRoot, 'current.json'));
    return await readCurrent(absoluteRoot);
  } finally {
    // Do not delete temporary manifests or failed generations by pathname: leave
    // harmless orphans rather than introduce a cleanup race in this prototype.
    // Cooperative lock release is non-recursive; hostile replacement of the lock
    // path is outside this prototype's guarantees and remains an explicit gap.
    await rmdir(lock).catch(() => {});
  }
}

export async function resolveCurrent(root) {
  const absoluteRoot = path.resolve(root);
  await assertRealDirectory(absoluteRoot);
  return readCurrent(absoluteRoot);
}
