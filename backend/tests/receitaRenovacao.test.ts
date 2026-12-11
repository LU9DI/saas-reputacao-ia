/**
 * Regressão RECEITA (auditoria 2026-12-11, Alto 1 e 3):
 * 1) Cliente expirado renova: login com credencial válida emite token
 *    escopado scope='billing' (só checkout da própria empresa, nunca
 *    painel/produto, outra empresa continua 403).
 * 2) Recorrente MP (preapproval): authorized só registra (sem ativar
 *    antes da 1ª cobrança); ciclo só renova com cobrança approved, claim
 *    por preapproval:<id>:payment:<paymentId> (mês 2 estende, replay do
 *    mesmo payment não); registro do servidor conferido, metadata não
 *    confiável não ativa.
 * Fixtures sintéticas, DB fake em memória, sem rede.
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';

const prevSecret = process.env.JWT_SECRET;
before(() => {
  process.env.JWT_SECRET = 'segredo-sintetico-receita-teste-0123456789abcdef';
});
after(() => {
  if (prevSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = prevSecret;
});

type Row = Record<string, any>;

function fakeDb(opts: { empresaStatus?: string; expiraEm?: string | null } = {}) {
  const activations = new Map<string, Row>();
  const pix = new Map<string, Row>();
  const empresas = new Map<string, Row>([
    [
      'emp-1',
      {
        id: 'emp-1',
        stripe_subscription_id: null,
        plan: 'pro',
        status: opts.empresaStatus ?? 'bloqueado',
        expira_em: opts.expiraEm ?? '2020-01-01T00:00:00.000Z',
      },
    ],
    ['emp-2', { id: 'emp-2', stripe_subscription_id: null, plan: 'trial', status: 'trial', expira_em: null }],
  ]);
  const senhaHash = bcrypt.hashSync('senha-sintetica-123', 4);
  let activationCount = 0;
  const db: any = {
    async exec() {},
    async all(sql: string) {
      if (sql.includes('PRAGMA table_info')) {
        return ['payment_gateway', 'billing_cycle', 'mp_preapproval_id', 'relatorio_dia_assinatura'].map(
          (name) => ({ name })
        );
      }
      return [];
    },
    async get(sql: string, params: any[] = []) {
      if (sql.includes('FROM usuarios')) {
        return {
          id: 'user-1',
          nome_funcionario: 'Sintético',
          empresa_id: 'emp-1',
          email: 'expirado@example.test',
          senha_hash: senhaHash,
          role: 'empresa',
        };
      }
      if (sql.includes('FROM payment_activations')) {
        return activations.get(`${params[0]}|${params[1]}`) || null;
      }
      if (sql.includes('FROM pix_payments')) return pix.get(String(params[0])) || null;
      if (sql.includes('stripe_subscription_id = ?')) {
        return [...empresas.values()].find((e) => e.stripe_subscription_id === params[0]) || null;
      }
      if (sql.includes('FROM empresas WHERE id = ?')) return empresas.get(String(params[0])) || null;
      return null;
    },
    async run(sql: string, params: any[] = []) {
      if (sql.includes('INSERT INTO payment_activations')) {
        const key = `${params[0]}|${params[1]}`;
        if (activations.has(key)) throw new Error('UNIQUE constraint failed');
        activations.set(key, { gateway: params[0], payment_key: params[1], empresa_id: params[2] });
        return {};
      }
      if (sql.includes('DELETE FROM payment_activations')) {
        activations.delete(`${params[0]}|${params[1]}`);
        return {};
      }
      if (sql.includes("SET status = 'ativo'")) {
        activationCount += 1;
        const emp = empresas.get(String(params[3]));
        if (emp) {
          emp.plan = params[0];
          emp.status = 'ativo';
          emp.expira_em = params[1];
        }
        return {};
      }
      if (sql.includes('SET stripe_subscription_id')) {
        const emp = empresas.get(String(params[1]));
        if (emp) emp.stripe_subscription_id = params[0];
        return {};
      }
      return {};
    },
  };
  return { db, empresas, pix, count: () => activationCount };
}

function fakeRes() {
  const cookies: Array<{ name: string; maxAge?: number }> = [];
  const res: any = {
    statusCode: 0,
    body: null as any,
    cookie(name: string, _v: string, opts: any) {
      cookies.push({ name, maxAge: opts?.maxAge });
      return res;
    },
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(body: any) {
      res.body = body;
      return res;
    },
  };
  return { res, cookies };
}

describe('Alto 1 — expirado renova com token escopado billing', () => {
  it('login expirado emite billing_only; checkout próprio ok, outra empresa 403, painel 403', async () => {
    const { loginEmpresa } = await import('../services/authService.js');
    const { verifyAccessToken, autenticarToken } = await import('../lib/auth.js');
    const { checkoutEmpresaAuthError } = await import('../lib/paymentGuard.js');
    const { db } = fakeDb();
    const { res, cookies } = fakeRes();

    const result = await loginEmpresa(
      { email: 'expirado@example.test', senha: 'senha-sintetica-123' },
      res,
      db
    );
    assert.equal(result.success, true);
    assert.equal(result.billing_only, true);
    assert.equal(result.scope, 'billing');
    assert.equal(result.tokenPayload.empresa_id, 'emp-1');
    assert.ok(cookies.length > 0 && cookies[0].maxAge === 2 * 60 * 60 * 1000);

    const payload: any = verifyAccessToken(result.token);
    assert.equal(payload.scope, 'billing');
    assert.ok(payload.exp - payload.iat <= 2 * 60 * 60, 'token billing deve ser curto (<=2h)');

    // Checkout da própria empresa (PayPal/MP/Stripe via checkoutAuth): ok.
    assert.equal(checkoutEmpresaAuthError('emp-1', payload, true), null);
    // Checkout de outra empresa: continua 403, mesmo alegando admin.
    assert.equal(checkoutEmpresaAuthError('emp-2', payload, true)?.status, 403);
    assert.equal(
      checkoutEmpresaAuthError('emp-2', { ...payload, role: 'admin' }, true)?.status,
      403
    );
    // Escopo desconhecido não faz checkout.
    assert.equal(
      checkoutEmpresaAuthError('emp-1', { empresa_id: 'emp-1', scope: 'outro' }, true)?.status,
      403
    );

    // Rota normal (autenticarToken): rejeita antes de qualquer acesso.
    const req: any = { cookies: {}, headers: { authorization: `Bearer ${result.token}` } };
    const { res: res2 } = fakeRes();
    let nextCalled = false;
    await autenticarToken(req, res2, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(res2.statusCode, 403);
    assert.equal(res2.body.code, 'BILLING_ONLY');
  });

  it('login ativo segue sessão normal sem scope; senha errada de expirado não emite token', async () => {
    const { loginEmpresa, AuthUnauthorizedError } = await import('../services/authService.js');
    const { verifyAccessToken } = await import('../lib/auth.js');

    const ativo = fakeDb({ empresaStatus: 'ativo', expiraEm: '2999-01-01T00:00:00.000Z' });
    const { res } = fakeRes();
    const result = await loginEmpresa(
      { email: 'expirado@example.test', senha: 'senha-sintetica-123' },
      res,
      ativo.db
    );
    assert.equal(result.billing_only, undefined);
    assert.equal((verifyAccessToken(result.token) as any).scope, undefined);

    const expirado = fakeDb();
    const { res: res2, cookies } = fakeRes();
    await assert.rejects(
      loginEmpresa({ email: 'expirado@example.test', senha: 'errada' }, res2, expirado.db),
      (e: any) => e instanceof AuthUnauthorizedError
    );
    assert.equal(cookies.length, 0);
  });
});

describe('Alto 3 — preapproval MP: authorized registra, ciclo approved ativa', () => {
  it('authorized sem cobrança: só registra, não ativa nem estende', async () => {
    const { registerMpPreapprovalAuthorized } = await import('../lib/paymentActivation.js');
    const { db, pix, empresas, count } = fakeDb();
    pix.set('pre-1', { empresa_id: 'emp-1', plano_key: 'pro', amount: 109.9 });
    const expiraAntes = empresas.get('emp-1')!.expira_em;

    const r = await registerMpPreapprovalAuthorized(db, {
      empresaId: null,
      planoKey: null,
      preapprovalId: 'pre-1',
      amount: 109.9,
      currency: 'BRL',
      status: 'authorized',
    });
    assert.equal(r.registered, true);
    assert.equal(empresas.get('emp-1')!.status, 'bloqueado');
    assert.equal(empresas.get('emp-1')!.expira_em, expiraAntes);
    assert.equal(count(), 0);
  });

  it('mês 1 approved ativa, replay duplicate sem estender, mês 2 estende de novo', async () => {
    const { activateMpPreapprovalCycle } = await import('../lib/paymentActivation.js');
    const { db, pix, empresas, count } = fakeDb();
    pix.set('pre-1', { empresa_id: 'emp-1', plano_key: 'pro', amount: 109.9 });
    const ciclo = (paymentId: string, paymentStatus = 'approved') =>
      activateMpPreapprovalCycle(db, {
        preapprovalId: 'pre-1',
        paymentId,
        paymentStatus,
        amount: 109.9,
        currency: 'BRL',
      });

    const mes1 = await ciclo('111');
    assert.equal(mes1.duplicate, false);
    assert.equal(mes1.plan, 'pro');
    assert.equal(empresas.get('emp-1')!.status, 'ativo');
    assert.equal(count(), 1);
    const expiraMes1 = empresas.get('emp-1')!.expira_em;

    const replay = await ciclo('111');
    assert.equal(replay.duplicate, true);
    assert.equal(count(), 1);
    assert.equal(empresas.get('emp-1')!.expira_em, expiraMes1);

    const mes2 = await ciclo('222');
    assert.equal(mes2.duplicate, false);
    assert.equal(count(), 2);
    const ganhoDias =
      (new Date(empresas.get('emp-1')!.expira_em).getTime() - new Date(expiraMes1).getTime()) /
      (24 * 60 * 60 * 1000);
    assert.equal(Math.round(ganhoDias), 30);

    const replayMes2 = await ciclo('222');
    assert.equal(replayMes2.duplicate, true);
    assert.equal(count(), 2);
  });

  it('cobrança não approved não ativa nem consome o claim do payment', async () => {
    const { activateMpPreapprovalCycle } = await import('../lib/paymentActivation.js');
    const { db, pix, empresas, count } = fakeDb();
    pix.set('pre-1', { empresa_id: 'emp-1', plano_key: 'pro', amount: 109.9 });
    const base = { preapprovalId: 'pre-1', paymentId: '333', amount: 109.9, currency: 'BRL' };

    const pendente = await activateMpPreapprovalCycle(db, { ...base, paymentStatus: 'pending' });
    assert.equal(pendente.skipped, true);
    assert.equal(count(), 0);
    assert.equal(empresas.get('emp-1')!.status, 'bloqueado');

    const aprovado = await activateMpPreapprovalCycle(db, { ...base, paymentStatus: 'approved' });
    assert.equal(aprovado.duplicate, false);
    assert.equal(count(), 1);
    assert.equal(empresas.get('emp-1')!.status, 'ativo');
  });

  it('sem registro: metadata alegando empresa/plano não registra nem ativa', async () => {
    const { registerMpPreapprovalAuthorized, activateMpPreapprovalCycle } = await import(
      '../lib/paymentActivation.js'
    );
    const { db, empresas, count } = fakeDb();
    await assert.rejects(
      registerMpPreapprovalAuthorized(db, {
        empresaId: 'emp-1',
        planoKey: 'rei',
        preapprovalId: 'pre-sem-registro',
        amount: 999.9,
        currency: 'BRL',
        status: 'authorized',
      }),
      /sem registro/
    );
    await assert.rejects(
      activateMpPreapprovalCycle(db, {
        empresaId: 'emp-1',
        planoKey: 'rei',
        preapprovalId: 'pre-sem-registro',
        paymentId: '444',
        paymentStatus: 'approved',
        amount: 999.9,
        currency: 'BRL',
      }),
      /sem registro/
    );
    assert.equal(count(), 0);
    assert.equal(empresas.get('emp-1')!.status, 'bloqueado');
  });

  it('empresa/plano/valor divergentes do registro rejeitam sem ativar', async () => {
    const { activateMpPreapprovalCycle } = await import('../lib/paymentActivation.js');
    const { db, pix, count } = fakeDb();
    pix.set('pre-2', { empresa_id: 'emp-1', plano_key: 'pro', amount: 109.9 });
    const base = { preapprovalId: 'pre-2', paymentId: '555', paymentStatus: 'approved', currency: 'BRL' };

    await assert.rejects(
      activateMpPreapprovalCycle(db, { ...base, empresaId: 'emp-2', planoKey: 'pro', amount: 109.9 }),
      /Empresa do preapproval difere/
    );
    await assert.rejects(
      activateMpPreapprovalCycle(db, { ...base, empresaId: 'emp-1', planoKey: 'rei', amount: 109.9 }),
      /Plano do preapproval difere/
    );
    await assert.rejects(
      activateMpPreapprovalCycle(db, { ...base, empresaId: 'emp-1', planoKey: 'pro', amount: 69.9 }),
      /Valor pago difere/
    );
    assert.equal(count(), 0);
  });

  it('registro sem empresa (checkout público) não ativa ninguém', async () => {
    const { activateMpPreapprovalCycle } = await import('../lib/paymentActivation.js');
    const { db, pix, count } = fakeDb();
    pix.set('pre-3', { empresa_id: null, plano_key: 'pro', amount: 109.9 });
    await assert.rejects(
      activateMpPreapprovalCycle(db, {
        empresaId: 'emp-1',
        planoKey: 'pro',
        preapprovalId: 'pre-3',
        paymentId: '666',
        paymentStatus: 'approved',
        amount: 109.9,
        currency: 'BRL',
      }),
      /sem empresa/
    );
    assert.equal(count(), 0);
  });
});
