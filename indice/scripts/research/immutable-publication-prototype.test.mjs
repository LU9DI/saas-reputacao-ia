import test from 'node:test';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { lstat, mkdtemp, mkdir, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { publishGeneration, resolveCurrent } from './immutable-publication-prototype.mjs';

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'sec03-prototype-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test('publishes a complete generation and resolves its immutable files', async (t) => {
  const root = await fixture(t);
  const published = await publishGeneration({ root, files: { 'meta.json': '{"ok":true}', 'data.txt': 'v1' } });
  assert.equal(await readFile(path.join(published.generationPath, 'data.txt'), 'utf8'), 'v1');
  assert.equal((await resolveCurrent(root)).generation, published.generation);
});

test('replaces an existing manifest while retaining the prior generation', async (t) => {
  const root = await fixture(t);
  const first = await publishGeneration({ root, files: { 'data.txt': 'old' } });
  const second = await publishGeneration({ root, files: { 'data.txt': 'new' } });
  assert.notEqual(second.generation, first.generation);
  assert.equal((await resolveCurrent(root)).generation, second.generation);
  assert.equal(await readFile(path.join(first.generationPath, 'data.txt'), 'utf8'), 'old');
  assert.equal(await readFile(path.join(second.generationPath, 'data.txt'), 'utf8'), 'new');
});

test('failed validation leaves the previously published generation current', async (t) => {
  const root = await fixture(t);
  const first = await publishGeneration({ root, files: { 'data.txt': 'old' } });
  await assert.rejects(
    publishGeneration({ root, files: { 'data.txt': 'new' }, validate: async () => { throw new Error('synthetic validation failure'); } }),
    /synthetic validation failure/,
  );
  const current = await resolveCurrent(root);
  assert.equal(current.generation, first.generation);
  assert.equal(await readFile(path.join(current.generationPath, 'data.txt'), 'utf8'), 'old');
});

test('rejects a second cooperative publisher while the first holds the lock', async (t) => {
  const root = await fixture(t);
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  let entered;
  const started = new Promise((resolve) => { entered = resolve; });

  const first = publishGeneration({
    root,
    files: { 'data.txt': 'first' },
    beforeCommit: async () => { entered(); await gate; },
  });
  await started;
  await assert.rejects(
    publishGeneration({ root, files: { 'data.txt': 'second' } }),
    (error) => error?.code === 'EEXIST',
  );
  release();
  await first;
});

test('rejects malformed and path-traversal file names', async (t) => {
  const root = await fixture(t);
  await assert.rejects(
    publishGeneration({ root, files: { '../escape.txt': 'nope' } }),
    /Invalid generation filename/,
  );
  await assert.rejects(resolveCurrent(root), /ENOENT/);
});

test('reader rejects a symlinked generations directory', async (t) => {
  const root = await fixture(t);
  const elsewhere = await mkdtemp(path.join(os.tmpdir(), 'sec03-outside-'));
  t.after(() => rm(elsewhere, { recursive: true, force: true }));
  await writeFile(path.join(elsewhere, 'sentinel.txt'), 'keep');
  await symlink(elsewhere, path.join(root, 'generations'), process.platform === 'win32' ? 'junction' : 'dir');
  await writeFile(path.join(root, 'current.json'), JSON.stringify({ schema: 1, generation: '123e4567-e89b-42d3-a456-426614174000' }));
  await assert.rejects(resolveCurrent(root), /Expected a real directory/);
});

test('rejects a symlink as the publication root', async (t) => {
  const parent = await fixture(t);
  const actual = path.join(parent, 'actual');
  const alias = path.join(parent, 'alias');
  await mkdir(actual);
  await symlink(actual, alias, process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(
    publishGeneration({ root: alias, files: { 'data.txt': 'nope' } }),
    /Expected a real directory/,
  );
});

test('reader rejects malformed JSON and invalid manifest schema', async (t) => {
  const root = await fixture(t);
  await writeFile(path.join(root, 'current.json'), '{not-json');
  await assert.rejects(resolveCurrent(root), SyntaxError);

  await writeFile(path.join(root, 'current.json'), JSON.stringify({ schema: 99, generation: '123e4567-e89b-42d3-a456-426614174000' }));
  await assert.rejects(resolveCurrent(root), /Invalid publication manifest/);
});

test('reader rejects a manifest whose generation directory is missing', async (t) => {
  const root = await fixture(t);
  await mkdir(path.join(root, 'generations'));
  await writeFile(path.join(root, 'current.json'), JSON.stringify({ schema: 1, generation: '123e4567-e89b-42d3-a456-426614174000' }));
  await assert.rejects(resolveCurrent(root), /ENOENT/);
});

test('reader rejects a symlinked current manifest', async (t) => {
  const root = await fixture(t);
  const outside = path.join(root, 'outside.json');
  await writeFile(outside, JSON.stringify({ schema: 1, generation: '123e4567-e89b-42d3-a456-426614174000' }));
  await symlink(outside, path.join(root, 'current.json'), 'file');
  await assert.rejects(resolveCurrent(root), /Current manifest is not a regular file/);
});

test('publisher does not automatically break a stale cooperative lock', async (t) => {
  const root = await fixture(t);
  const lock = path.join(root, '.publish.lock');
  await mkdir(lock);
  await assert.rejects(
    publishGeneration({ root, files: { 'data.txt': 'must-not-publish' } }),
    (error) => error?.code === 'EEXIST',
  );
  await assert.doesNotReject(lstat(lock));
});


test('manifest replacement failure preserves the previous current generation', async (t) => {
  const root = await fixture(t);
  const first = await publishGeneration({ root, files: { 'data.txt': 'stable-old' } });

  await assert.rejects(
    publishGeneration({
      root,
      files: { 'data.txt': 'candidate-new' },
      replaceManifest: async () => {
        const error = new Error('synthetic rename failure');
        error.code = 'EIO';
        throw error;
      },
    }),
    /synthetic rename failure/,
  );

  const current = await resolveCurrent(root);
  assert.equal(current.generation, first.generation);
  assert.equal(await readFile(path.join(current.generationPath, 'data.txt'), 'utf8'), 'stable-old');
});

test('killed publisher leaves old manifest readable and stale lock fail-closed', async (t) => {
  const root = await fixture(t);
  const first = await publishGeneration({ root, files: { 'data.txt': 'committed-before-crash' } });
  const moduleUrl = new URL('./immutable-publication-prototype.mjs', import.meta.url).href;
  const childScript = `
    import { publishGeneration } from ${JSON.stringify(moduleUrl)};
    const root = ${JSON.stringify(root)};
    await publishGeneration({
      root,
      files: { 'data.txt': 'uncommitted-candidate' },
      beforeCommit: async () => {
        process.stdout.write('READY\\n');
        await new Promise(() => {});
      },
    });
  `;
  const child = spawn(process.execPath, ['--input-type=module', '-e', childScript], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let output = '';
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('child did not reach pre-commit gate')), 8000);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      output += chunk;
      if (output.includes('READY')) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once('exit', (code, signal) => {
      if (!output.includes('READY')) {
        clearTimeout(timer);
        reject(new Error(`child exited before gate: code=${code}, signal=${signal}`));
      }
    });
  });

  await ready;
  child.kill();
  await new Promise((resolve) => child.once('exit', resolve));

  const current = await resolveCurrent(root);
  assert.equal(current.generation, first.generation);
  assert.equal(await readFile(path.join(current.generationPath, 'data.txt'), 'utf8'), 'committed-before-crash');
  await assert.rejects(
    publishGeneration({ root, files: { 'data.txt': 'must-not-overwrite-stale-lock' } }),
    (error) => error?.code === 'EEXIST',
  );
});


test('reproduces writes escaping generations after a checked directory is replaced', async (t) => {
  const root = await fixture(t);
  const external = await mkdtemp(path.join(os.tmpdir(), 'sec03-external-'));
  t.after(() => rm(external, { recursive: true, force: true }));
  const generations = path.join(root, 'generations');

  await assert.rejects(
    publishGeneration({
      root,
      files: { 'proof.txt': 'write-followed-replaced-parent' },
      afterGenerationsCheck: async (checkedPath) => {
        assert.equal(checkedPath, generations);
        await rm(generations, { recursive: true, force: true });
        await symlink(external, generations, process.platform === 'win32' ? 'junction' : 'dir');
      },
    }),
    /Expected a real directory/,
  );

  const escapedGenerationIds = await readdir(external);
  assert.equal(escapedGenerationIds.length, 1);
  assert.match(escapedGenerationIds[0], /^[0-9a-f-]{36}$/i);
  assert.equal(
    await readFile(path.join(external, escapedGenerationIds[0], 'proof.txt'), 'utf8'),
    'write-followed-replaced-parent',
  );
});
