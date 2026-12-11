/**
 * Regressões Tema B: CSRF por cookie, mailer sem log de corpo/token.
 * (Pré-hijacking do /api/lead: integration.lead-legal.test.ts.)
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { csrfProtection } from '../middleware/csrf.js';
import { enviarEmail } from '../lib/mailer.js';

const PROD_ENV = {
  NODE_ENV: 'production',
  CORS_ORIGINS: 'https://filtraai.com',
  APP_URL: 'https://filtraai.com',
};

function runCsrf(opts: {
  method?: string;
  path?: string;
  headers?: Record<string, string>;
  cookies?: Record<string, string>;
  env?: typeof PROD_ENV;
}): { status: number | null; nextCalled: boolean; body?: any } {
  const mw = csrfProtection(opts.env ?? PROD_ENV);
  let status: number | null = null;
  let body: any;
  let nextCalled = false;
  const req: any = {
    method: opts.method ?? 'POST',
    path: opts.path ?? '/api/empresa/abc/cancelar',
    url: opts.path ?? '/api/empresa/abc/cancelar',
    headers: opts.headers ?? {},
    cookies: opts.cookies ?? { saas_auth_token: 'cookie-sessao' },
  };
  const res: any = {
    status(code: number) {
      status = code;
      return this;
    },
    json(payload: any) {
      body = payload;
      return this;
    },
  };
  mw(req, res, () => {
    nextCalled = true;
  });
  return { status, nextCalled, body };
}

describe('CSRF — mutação por cookie', () => {
  it('form cross-site (Origin estranha, urlencoded) = 403', () => {
    const r = runCsrf({
      headers: {
        origin: 'https://evil.example',
        'content-type': 'application/x-www-form-urlencoded',
      },
    });
    assert.equal(r.status, 403);
    assert.equal(r.nextCalled, false);
  });

  it('cross-site mesmo com JSON forjado = 403 (Origin fora da allowlist)', () => {
    const r = runCsrf({
      headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
    });
    assert.equal(r.status, 403);
    assert.equal(r.body.code, 'CSRF_ORIGIN');
  });

  it('Referer estranho sem Origin = 403', () => {
    const r = runCsrf({
      headers: { referer: 'https://evil.example/pagina', 'content-type': 'application/json' },
    });
    assert.equal(r.status, 403);
  });

  it('mesma origem da allowlist com JSON passa', () => {
    const r = runCsrf({
      headers: { origin: 'https://filtraai.com', 'content-type': 'application/json' },
    });
    assert.equal(r.nextCalled, true);
  });

  it('POST sem corpo da allowlist com header customizado passa', () => {
    const r = runCsrf({
      headers: { origin: 'https://filtraai.com', 'x-filtra-request': '1' },
    });
    assert.equal(r.nextCalled, true);
  });

  it('POST sem corpo, sem header e sem JSON = 403 mesmo da allowlist', () => {
    const r = runCsrf({ headers: { origin: 'https://filtraai.com' } });
    assert.equal(r.status, 403);
    assert.equal(r.body.code, 'CSRF_HEADER');
  });

  it('sem Origin/Referer: form simples = 403; JSON passa', () => {
    assert.equal(
      runCsrf({ headers: { 'content-type': 'text/plain' } }).status,
      403
    );
    assert.equal(
      runCsrf({ headers: { 'content-type': 'application/json; charset=utf-8' } }).nextCalled,
      true
    );
  });

  it('Bearer (MCP/API) não é bloqueado, mesmo cross-site e com cookie', () => {
    const r = runCsrf({
      path: '/mcp',
      headers: { origin: 'https://evil.example', authorization: 'Bearer token-jwt' },
    });
    assert.equal(r.nextCalled, true);
    const r2 = runCsrf({
      headers: { origin: 'https://evil.example', authorization: 'Bearer token-jwt' },
    });
    assert.equal(r2.nextCalled, true);
  });

  it('webhook e jobs são isentos mesmo com cookie e Origin estranha', () => {
    for (const path of ['/api/webhook/mercadopago', '/api/webhook/stripe', '/api/jobs/expirations', '/api/n8n/acquisition/send']) {
      const r = runCsrf({ path, headers: { origin: 'https://evil.example' } });
      assert.equal(r.nextCalled, true, path);
    }
  });

  it('sem cookie de sessão (público/login/lead) e GET passam', () => {
    assert.equal(
      runCsrf({ cookies: {}, headers: { origin: 'https://evil.example' } }).nextCalled,
      true
    );
    assert.equal(
      runCsrf({ method: 'GET', headers: { origin: 'https://evil.example' } }).nextCalled,
      true
    );
  });

  it('produção sem allowlist: Origin qualquer = 403 (fail-closed)', () => {
    const r = runCsrf({
      env: { NODE_ENV: 'production', CORS_ORIGINS: '', APP_URL: '' },
      headers: { origin: 'https://filtraai.com', 'content-type': 'application/json' },
    });
    assert.equal(r.status, 403);
  });

  it('dev: loopback em outra porta passa com JSON', () => {
    const r = runCsrf({
      env: { NODE_ENV: 'development', CORS_ORIGINS: '', APP_URL: '' },
      headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' },
    });
    assert.equal(r.nextCalled, true);
  });
});

describe('mailer sem provedor — nunca loga corpo/link/token', () => {
  const KEYS = ['RESEND_API_KEY', 'SMTP_HOST', 'SMTP_FROM', 'SMTP_USER', 'SMTP_PASS', 'NODE_ENV'];

  async function captureLogs(fn: () => Promise<unknown>): Promise<string> {
    const lines: string[] = [];
    const orig = { log: console.log, warn: console.warn, error: console.error };
    console.log = (...a: any[]) => lines.push(a.join(' '));
    console.warn = (...a: any[]) => lines.push(a.join(' '));
    console.error = (...a: any[]) => lines.push(a.join(' '));
    try {
      await fn();
    } finally {
      console.log = orig.log;
      console.warn = orig.warn;
      console.error = orig.error;
    }
    return lines.join('\n');
  }

  async function semProvedor(nodeEnv: string) {
    const prev: Record<string, string | undefined> = {};
    for (const k of KEYS) prev[k] = process.env[k];
    for (const k of KEYS) delete process.env[k];
    process.env.NODE_ENV = nodeEnv;
    const secretLink = 'https://filtraai.com/recuperar-senha?token=SEGREDO-RESET-123';
    let result: any;
    const logs = await captureLogs(async () => {
      result = await enviarEmail({
        to: 'vitima@exemplo.com',
        subject: 'Filtra.IA — redefinição de senha',
        text: `Use o link: ${secretLink}`,
      });
    });
    for (const k of KEYS) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
    return { result, logs, secretLink };
  }

  it('produção: fail-closed, sem token/link/corpo/e-mail no log', async () => {
    const { result, logs } = await semProvedor('production');
    assert.equal(result.ok, false);
    assert.ok(!logs.includes('SEGREDO-RESET-123'), logs);
    assert.ok(!logs.includes('recuperar-senha'), logs);
    assert.ok(!logs.includes('vitima@exemplo.com'), logs);
  });

  it('dev: idem, só metadado mascarado', async () => {
    const { result, logs } = await semProvedor('development');
    assert.equal(result.ok, false);
    assert.ok(!logs.includes('SEGREDO-RESET-123'), logs);
    assert.ok(!logs.includes('recuperar-senha'), logs);
    assert.ok(!logs.includes('vitima@exemplo.com'), logs);
  });
});
