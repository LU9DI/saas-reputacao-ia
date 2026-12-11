/**
 * Regressão da auditoria 2026-12-11: C1 (PayPal), C2 (Mercado Pago),
 * A1 (checkout auth), A2 (review sem empresa), A3 (IP), M3 (CSV), M4 (jobs).
 * Fixtures sintéticas, sem rede e sem banco real.
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-super-longo-1234567890';

const {
  authorizeEmpresaCheckout,
  csvEscapeCell,
  jobsAuthorized,
  paymentAmountMatches,
  trustedClientIp,
} = await import('../lib/paymentSecurity.js');
const { activateMpPaymentOnce, activatePayPalCaptureOnce } = await import(
  '../lib/paymentActivation.js'
);
const { resolvePlano } = await import('../stripeBilling.js');
const { signAccessToken } = await import('../lib/jwtKeys.js');
const { verifyMpWebhookSignature } = await import('../lib/mercadopago.js');
const { clientIp } = await import('../lib/reviewFraud.js');

/** DB fake: claim INSERT ... ON CONFLICT DO NOTHING + contagem de ativações. */
function fakeDb() {
  const claims = new Set<string>();
  const state = { activations: 0, plans: [] as string[] };
  const db: any = {
    exec: async () => {},
    all: async () => [],
    get: async () => null,
    run: async (sql: string, params: any[] = []) => {
      if (/^INSERT INTO (paypal_processed_captures|mp_processed_payments)/.test(sql)) {
        const key = `${sql.split(' ')[2]}:${params[0]}`;
        if (claims.has(key)) return { changes: 0 };
        claims.add(key);
        return { changes: 1 };
      }
      if (/^DELETE FROM/.test(sql)) {
        for (const k of [...claims]) if (k.endsWith(`:${params[0]}`)) claims.delete(k);
        return { changes: 1 };
      }
      if (/UPDATE empresas SET status = 'ativo'/.test(sql)) {
        state.activations += 1;
        state.plans.push(String(params[0]));
      }
      return { changes: 1 };
    },
  };
  return { db, state };
}

describe('C1 PayPal: valor/moeda e idempotência do capture', () => {
  it('pagar Inicial não ativa REI (valor divergente)', async () => {
    const { db, state } = fakeDb();
    const r = await activatePayPalCaptureOnce(db, {
      empresaId: 'emp1',
      planoKey: 'rei',
      captureId: 'cap-1',
      orderId: 'ord-1',
      amount: '69.90',
      currency: 'BRL',
    });
    assert.equal(r, 'amount_mismatch');
    assert.equal(state.activations, 0);
  });

  it('moeda diferente de BRL não ativa', async () => {
    const { db, state } = fakeDb();
    const r = await activatePayPalCaptureOnce(db, {
      empresaId: 'emp1',
      planoKey: 'inicial',
      captureId: 'cap-2',
      amount: '69.90',
      currency: 'USD',
    });
    assert.equal(r, 'amount_mismatch');
    assert.equal(state.activations, 0);
  });

  it('replay do mesmo capture não estende de novo', async () => {
    const { db, state } = fakeDb();
    const opts = {
      empresaId: 'emp1',
      planoKey: 'inicial',
      captureId: 'cap-3',
      orderId: 'ord-3',
      amount: '69.90',
      currency: 'BRL',
    };
    const first = await activatePayPalCaptureOnce(db, opts);
    const second = await activatePayPalCaptureOnce(db, opts);
    assert.equal(typeof first, 'object');
    assert.equal(second, 'duplicate');
    assert.equal(state.activations, 1);
    assert.deepEqual(state.plans, ['inicial']);
  });

  it('valor registrado na criação prevalece sobre preço atual', () => {
    assert.equal(
      paymentAmountMatches({
        plano: resolvePlano('pro'),
        amount: 99.9,
        currency: 'BRL',
        expectedCents: 9990,
      }),
      true
    );
    assert.equal(
      paymentAmountMatches({ plano: resolvePlano('pro'), amount: 99.9, currency: 'BRL' }),
      false
    );
  });
});

describe('C2 Mercado Pago: idempotência, valor e assinatura', () => {
  it('replay do mesmo paymentId não reativa', async () => {
    const { db, state } = fakeDb();
    const opts = {
      empresaId: 'emp1',
      planoKey: 'pro',
      paymentId: '12345',
      amount: 109.9,
      currency: 'BRL',
    };
    assert.equal(typeof (await activateMpPaymentOnce(db, opts)), 'object');
    assert.equal(await activateMpPaymentOnce(db, opts), 'duplicate');
    assert.equal(state.activations, 1);
  });

  it('valor menor que o plano não ativa', async () => {
    const { db, state } = fakeDb();
    const r = await activateMpPaymentOnce(db, {
      empresaId: 'emp1',
      planoKey: 'rei',
      paymentId: '999',
      amount: 69.9,
      currency: 'BRL',
    });
    assert.equal(r, 'amount_mismatch');
    assert.equal(state.activations, 0);
  });

  describe('assinatura do webhook', () => {
    const prev = { secret: process.env.MP_WEBHOOK_SECRET, env: process.env.NODE_ENV };
    before(() => {
      process.env.MP_WEBHOOK_SECRET = 'mp-test-secret';
      process.env.NODE_ENV = 'production';
    });
    after(() => {
      if (prev.secret === undefined) delete process.env.MP_WEBHOOK_SECRET;
      else process.env.MP_WEBHOOK_SECRET = prev.secret;
      if (prev.env === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prev.env;
    });

    it('sem header x-signature é recusada', () => {
      assert.equal(
        verifyMpWebhookSignature({ xSignature: '', xRequestId: 'r1', dataId: '123' }),
        false
      );
    });

    it('assinatura válida passa; adulterada não', () => {
      const ts = '1700000000';
      const manifest = `id:123;request-id:r1;ts:${ts};`;
      const v1 = crypto
        .createHmac('sha256', 'mp-test-secret')
        .update(manifest)
        .digest('hex');
      assert.equal(
        verifyMpWebhookSignature({
          xSignature: `ts=${ts},v1=${v1}`,
          xRequestId: 'r1',
          dataId: '123',
        }),
        true
      );
      assert.equal(
        verifyMpWebhookSignature({
          xSignature: `ts=${ts},v1=${'0'.repeat(64)}`,
          xRequestId: 'r1',
          dataId: '123',
        }),
        false
      );
    });

    it('sem secret em produção falha fechado', () => {
      delete process.env.MP_WEBHOOK_SECRET;
      assert.equal(
        verifyMpWebhookSignature({ xSignature: 'ts=1,v1=abc', xRequestId: 'r', dataId: '1' }),
        false
      );
      process.env.MP_WEBHOOK_SECRET = 'mp-test-secret';
    });
  });
});

describe('A1 checkout com empresa_id exige sessão da própria empresa', () => {
  const req = (headers: Record<string, string> = {}) =>
    ({ headers, cookies: {} }) as any;

  it('sem empresa_id é público; com empresa_id sem login é 401', () => {
    assert.deepEqual(authorizeEmpresaCheckout(req(), null), { ok: true });
    const r = authorizeEmpresaCheckout(req(), 'emp1');
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.status, 401);
  });

  it('sessão de outra empresa é 403; da própria empresa passa', () => {
    const other = signAccessToken({ id: 'u1', nome_funcionario: 'A', empresa_id: 'emp2' });
    const own = signAccessToken({ id: 'u2', nome_funcionario: 'B', empresa_id: 'emp1' });
    const r = authorizeEmpresaCheckout(req({ authorization: `Bearer ${other}` }), 'emp1');
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.status, 403);
    assert.deepEqual(
      authorizeEmpresaCheckout(req({ authorization: `Bearer ${own}` }), 'emp1'),
      { ok: true }
    );
  });
});

describe('A2 review sem empresa é erro antes da IA', () => {
  it('criarReview sem empresa_id/empresa_ref lança 400', async () => {
    const { criarReview, ReviewValidationError } = await import(
      '../services/reviewService.js'
    );
    const { db } = fakeDb();
    await assert.rejects(
      criarReview(
        { rating: 1, comment: 'péssimo', client_whatsapp: '62999999999' },
        db
      ),
      (e: any) => e instanceof ReviewValidationError && e.status === 400
    );
  });
});

describe('A3 IP não vem do X-Forwarded-For forjável', () => {
  it('clientIp ignora a 1ª entrada do XFF e usa req.ip', () => {
    const ip = clientIp({
      headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' },
      ip: '203.0.113.9',
      socket: { remoteAddress: '10.0.0.1' },
    });
    assert.equal(ip, '203.0.113.9');
    assert.equal(trustedClientIp({ ip: '203.0.113.9' }), '203.0.113.9');
  });
});

describe('M3 CSV injection neutralizada', () => {
  it('prefixa fórmula e mantém escape normal', () => {
    assert.equal(csvEscapeCell('=2+5'), "'=2+5");
    assert.equal(csvEscapeCell('+cmd'), "'+cmd");
    assert.equal(csvEscapeCell('-cmd'), "'-cmd");
    assert.equal(csvEscapeCell('@cmd'), "'@cmd");
    assert.equal(csvEscapeCell('\t=cmd'), "'\t=cmd");
    assert.equal(csvEscapeCell('  =cmd'), "'  =cmd");
    assert.equal(csvEscapeCell('texto, com vírgula'), '"texto, com vírgula"');
    assert.equal(csvEscapeCell('normal'), 'normal');
    assert.equal(csvEscapeCell(null), '');
  });
});

describe('M4 jobs/métricas fail-closed, secret só por header', () => {
  const prev = { secret: process.env.JOBS_SECRET, env: process.env.NODE_ENV };
  after(() => {
    if (prev.secret === undefined) delete process.env.JOBS_SECRET;
    else process.env.JOBS_SECRET = prev.secret;
    if (prev.env === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prev.env;
  });

  it('produção sem JOBS_SECRET recusa tudo', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.JOBS_SECRET;
    assert.equal(jobsAuthorized({ headers: {} }), false);
    assert.equal(jobsAuthorized({ headers: { authorization: 'Bearer x' } }), false);
  });

  it('header correto passa; errado e query não', () => {
    process.env.NODE_ENV = 'production';
    process.env.JOBS_SECRET = 'jobs-test-secret';
    assert.equal(
      jobsAuthorized({ headers: { authorization: 'Bearer jobs-test-secret' } }),
      true
    );
    assert.equal(jobsAuthorized({ headers: { 'x-jobs-secret': 'jobs-test-secret' } }), true);
    assert.equal(jobsAuthorized({ headers: { authorization: 'Bearer errado' } }), false);
    assert.equal(jobsAuthorized({ headers: {} }), false);
  });
});
