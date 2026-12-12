import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, chmodSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extrairToken } from '../lib/auth.js';

const scripts = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'backup');

test('JWT fase 1: cookie httpOnly tem prioridade, Bearer segue aceito', () => {
  assert.equal(
    extrairToken({ cookies: { saas_auth_token: 'cookie-tok' }, headers: { authorization: 'Bearer bearer-tok' } } as any),
    'cookie-tok'
  );
  assert.equal(
    extrairToken({ cookies: {}, headers: { authorization: 'Bearer bearer-tok' } } as any),
    'bearer-tok'
  );
  assert.equal(extrairToken({ cookies: {}, headers: {} } as any), null);
});

test('backup.sh: dump criptografado, sem dump puro, .last-success', () => {
  const dir = mkdtempSync(join(tmpdir(), 'filtra-backup-test-'));
  const bin = join(dir, 'bin');
  execFileSync('mkdir', ['-p', bin]);
  const stub = (name: string, body: string) => {
    const p = join(bin, name);
    writeFileSync(p, `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(p, 0o755);
  };
  stub('pg_dump', 'for a in "$@"; do case "$a" in --file=*) echo dump > "${a#--file=}";; esac; done');
  stub('pg_restore', 'exit 0');
  const pass = join(dir, 'pass.txt');
  writeFileSync(pass, 'senha-de-teste\n', { mode: 0o600 });
  const out = join(dir, 'out');
  execFileSync('bash', [join(scripts, 'backup.sh')], {
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      DATABASE_URL: 'postgres://u:p@localhost:5432/teste',
      BACKUP_DIR: out,
      BACKUP_PASSPHRASE_FILE: pass,
    },
  });
  const files = readdirSync(out);
  assert.ok(files.some((f) => f.endsWith('.dump.gpg')), files.join(','));
  assert.ok(!files.some((f) => f.endsWith('.dump')), 'dump puro não pode restar');
  assert.ok(existsSync(join(out, '.last-success')));
});

test('restore-drill.sh recusa destino igual à produção', () => {
  const dir = mkdtempSync(join(tmpdir(), 'filtra-drill-test-'));
  const dump = join(dir, 'x.dump');
  writeFileSync(dump, 'x');
  assert.throws(() =>
    execFileSync('bash', [join(scripts, 'restore-drill.sh'), dump], {
      env: {
        ...process.env,
        DATABASE_URL: 'postgres://u:p@host/db',
        DRILL_DATABASE_URL: 'postgres://u:p@host/db',
      },
      stdio: 'pipe',
    })
  );
});
