import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { isJobsSecretAuthorized } from '../lib/jobsAuth.js';
import { verifyPasswordTimingSafe } from '../lib/passwordVerify.js';
import { validarSenhaEmpresa } from '../lib/passwordPolicy.js';
import { sanitizeRequestId } from '../middleware/security.js';

describe('jobs/metrics secret (fail-closed)', () => {
  it('produção sem JOBS_SECRET: ninguém entra (regressão /api/metrics aberto)', () => {
    assert.equal(isJobsSecretAuthorized({ NODE_ENV: 'production' }, ['']), false);
    assert.equal(isJobsSecretAuthorized({ NODE_ENV: 'production' }, [undefined]), false);
    assert.equal(isJobsSecretAuthorized({ NODE_ENV: 'production', JOBS_SECRET: '  ' }, ['x']), false);
  });
  it('produção com secret: só o valor exato', () => {
    const env = { NODE_ENV: 'production', JOBS_SECRET: 'segredo-teste' };
    assert.equal(isJobsSecretAuthorized(env, ['segredo-teste']), true);
    assert.equal(isJobsSecretAuthorized(env, ['', 'segredo-teste']), true);
    assert.equal(isJobsSecretAuthorized(env, ['errado']), false);
    assert.equal(isJobsSecretAuthorized(env, [undefined]), false);
  });
  it('fora de produção sem secret segue aberto (dev local)', () => {
    assert.equal(isJobsSecretAuthorized({ NODE_ENV: 'development' }, [undefined]), true);
  });
});

describe('verifyPasswordTimingSafe', () => {
  it('aceita senha certa, rejeita errada e conta inexistente', async () => {
    const hash = await bcrypt.hash('Senha@123', 4);
    assert.equal(await verifyPasswordTimingSafe('Senha@123', hash), true);
    assert.equal(await verifyPasswordTimingSafe('errada', hash), false);
    assert.equal(await verifyPasswordTimingSafe('Senha@123', null), false);
    assert.equal(await verifyPasswordTimingSafe('Senha@123', undefined), false);
  });
});

describe('validarSenhaEmpresa teto bcrypt', () => {
  it('rejeita acima de 72 bytes, aceita no limite', () => {
    const base = 'A1!' + 'a'.repeat(69); // 72 bytes
    assert.equal(validarSenhaEmpresa(base).ok, true);
    assert.equal(validarSenhaEmpresa(base + 'a').ok, false);
    assert.equal(validarSenhaEmpresa('A1!' + 'á'.repeat(35)).ok, false); // 3 + 70 = 73 bytes
  });
});

describe('sanitizeRequestId', () => {
  it('aceita charset conservador e troca o resto por UUID', () => {
    assert.equal(sanitizeRequestId('req-123_ABC.def'), 'req-123_ABC.def');
    for (const bad of ['', 'com espaco', 'linha\nnova', 'a'.repeat(129), '<script>']) {
      assert.match(sanitizeRequestId(bad), /^[0-9a-f-]{36}$/);
    }
    assert.match(sanitizeRequestId(undefined), /^[0-9a-f-]{36}$/);
  });
});

describe('JWT HS256 + exp obrigatório', () => {
  const prev: Record<string, string | undefined> = {};
  before(() => {
    for (const k of ['JWT_SECRET', 'JWT_SECRET_PREVIOUS', 'JWT_SECRETS']) prev[k] = process.env[k];
    process.env.JWT_SECRET = 'secret-atual-super-longo-teste-123456';
    delete process.env.JWT_SECRET_PREVIOUS;
    delete process.env.JWT_SECRETS;
  });
  after(() => {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  });

  it('token emitido verifica; HS384, alg=none e sem exp são rejeitados', async () => {
    const { signAccessToken, verifyAccessToken } = await import('../lib/jwtKeys.js');
    const secret = process.env.JWT_SECRET!;
    const good = signAccessToken({ id: 'u1', nome_funcionario: 'Teste', empresa_id: 'e1' });
    assert.equal(verifyAccessToken(good).id, 'u1');

    const hs384 = jwt.sign({ id: 'u1', empresa_id: 'e1' }, secret, { algorithm: 'HS384', expiresIn: '1h' });
    assert.throws(() => verifyAccessToken(hs384));

    const enc = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
    const none = `${enc({ alg: 'none', typ: 'JWT' })}.${enc({ id: 'u1', empresa_id: 'e1', exp: 9999999999 })}.`;
    assert.throws(() => verifyAccessToken(none));

    const noExp = jwt.sign({ id: 'u1', empresa_id: 'e1' }, secret, { algorithm: 'HS256' });
    assert.throws(() => verifyAccessToken(noExp), /sem expiração/);

    const expired = jwt.sign({ id: 'u1', empresa_id: 'e1' }, secret, { algorithm: 'HS256', expiresIn: -60 });
    assert.throws(() => verifyAccessToken(expired));
  });
});
