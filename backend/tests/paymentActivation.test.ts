/**
 * Regressão ativação de pagamento (auditoria 2026-12-11):
 * claim órfão pós-crash, refund PayPal, renovação antecipada, Stripe sem
 * fallback, frescor MP, empresa inexistente e billing_cycle anual.
 * Fixtures sintéticas, DB fake em memória, sem rede.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import {
  activatePayPalCapture,
  computeRenewalExpiry,
  handlePayPalRefund,
} from '../lib/paymentActivation.js';
import { claimPaymentActivation } from '../lib/paymentGuard.js';
import { captureIdFromPayPalRefundResource } from '../lib/paypal.js';
import { verifyMpWebhookSignature } from '../lib/mercadopago.js';
import { activateStripeEventOnce, resolveStripePlanDb } from '../stripeRoutes.js';
import { activatePlan } from '../services/billingService.js';

type Row = Record<string, any>;

function fakeDb() {
  const activations = new Map<string, Row>();
  const orders = new Map<string, Row>();
  const empresas = new Map<string, Row>([
    ['emp-1', { id: 'emp-1', stripe_subscription_id: null, plan: 'trial', status: 'trial', expira_em: null }],
    ['emp-2', { id: 'emp-2', stripe_subscription_id: null, plan: 'trial', status: 'trial', expira_em: null }],
  ]);
  let activationCount = 0;
  const db: any = {
    async exec() {},
    async all(sql: string) {
      if (sql.includes('PRAGMA table_info(payment_activations)')) {
        return ['gateway', 'payment_key', 'empresa_id', 'plano_key', 'amount_cents', 'currency',
          'activated_at', 'status', 'lease_expires_at', 'intended_expira_em', 'completed_at']
          .map((name) => ({ name }));
      }
      if (sql.includes('PRAGMA table_info(empresas)')) {
        return ['id', 'status', 'plan', 'expira_em', 'payment_gateway', 'billing_cycle',
          'mp_preapproval_id', 'relatorio_dia_assinatura', 'stripe_subscription_id']
          .map((name) => ({ name }));
      }
      return [];
    },
    async get(sql: string, params: any[] = []) {
      if (sql.includes('FROM payment_activations')) {
        return activations.get(`${params[0]}|${params[1]}`) || null;
      }
      if (sql.includes('FROM checkout_orders')) return orders.get(`${params[0]}|${params[1]}`) || null;
      if (sql.includes('FROM pix_payments')) return null;
      if (sql.includes('stripe_subscription_id = ?')) {
        return [...empresas.values()].find((e) => e.stripe_subscription_id === params[0]) || null;
      }
      if (sql.includes('FROM empresas WHERE id = ?')) return empresas.get(String(params[0])) || null;
      if (sql.includes('FROM usuarios')) return null;
      return null;
    },
    async run(sql: string, params: any[] = []) {
      if (sql.includes('INSERT INTO payment_activations')) {
        const key = `${params[0]}|${params[1]}`;
        if (activations.has(key)) throw new Error('UNIQUE constraint failed');
        activations.set(key, {
          gateway: params[0], payment_key: params[1], empresa_id: params[2],
          plano_key: params[3], amount_cents: params[4], currency: params[5],
          activated_at: params[6], status: params[7], lease_expires_at: params[8],
          intended_expira_em: params[9], completed_at: params[10],
        });
        return { changes: 1 };
      }
      if (sql.includes('DELETE FROM payment_activations')) {
        const key = `${params[0]}|${params[1]}`;
        const row = activations.get(key);
        if (row && row.status === 'in_progress') {
          activations.delete(key);
          return { changes: 1 };
        }
        return { changes: 0 };
      }
      if (sql.includes('UPDATE payment_activations') && sql.includes("status = 'completed'")) {
        const row = activations.get(`${params[1]}|${params[2]}`);
        if (!row || row.status !== 'in_progress') return { changes: 0 };
        row.status = 'completed';
        row.completed_at = params[0];
        row.lease_expires_at = null;
        return { changes: 1 };
      }
      if (sql.includes('UPDATE payment_activations') && sql.includes('lease_expires_at = ?')) {
        // CAS de retomada de órfão
        const row = activations.get(`${params[2]}|${params[3]}`);
        if (!row || row.status !== 'in_progress') return { changes: 0 };
        if (row.lease_expires_at && row.lease_expires_at > params[4]) return { changes: 0 };
        row.lease_expires_at = params[0];
        row.intended_expira_em = row.intended_expira_em || params[1];
        return { changes: 1 };
      }
      if (sql.includes("SET status = 'ativo'")) {
        const emp = empresas.get(String(params[3]));
        if (!emp) return { changes: 0 };
        activationCount += 1;
        emp.plan = params[0];
        emp.status = 'ativo';
        emp.expira_em = params[1];
        return { changes: 1 };
      }
      if (sql.includes("SET status = 'bloqueado'")) {
        const emp = empresas.get(String(params[0]));
        if (!emp) return { changes: 0 };
        emp.status = 'bloqueado';
        return { changes: 1 };
      }
      if (sql.includes('SET stripe_subscription_id')) {
        const emp = empresas.get(String(params[1]));
        if (emp) emp.stripe_subscription_id = params[0];
        return { changes: emp ? 1 : 0 };
      }
      if (sql.includes('SET payment_gateway = ?, billing_cycle = ?')) {
        const emp = empresas.get(String(params[2]));
        if (emp) {
          emp.payment_gateway = params[0];
          emp.billing_cycle = params[1];
        }
        return { changes: emp ? 1 : 0 };
      }
      return { changes: 1 };
    },
  };
  return { db, empresas, activations, count: () => activationCount };
}

const DAY = 24 * 60 * 60 * 1000;

describe('claim órfão pós-crash', () => {
  it('lease vencido: retry retoma e ativa uma vez; replay não estende', async () => {
    const { db, empresas, activations, count } = fakeDb();
    // Simula crash após o claim: in_progress com lease vencido e a
    // expiração pretendida gravada, sem ativação commitada.
    const intended = new Date(Date.now() + 30 * DAY).toISOString();
    activations.set('paypal|cap-orfao', {
      gateway: 'paypal', payment_key: 'cap-orfao', empresa_id: 'emp-1',
      plano_key: 'pro', status: 'in_progress',
      lease_expires_at: new Date(Date.now() - 60_000).toISOString(),
      intended_expira_em: intended,
    });
    const r = await activatePayPalCapture(db, {
      empresaId: 'emp-1', planoKey: 'pro', amount: '109.90', currency: 'BRL',
      captureId: 'cap-orfao', orderId: 'ord-orfao',
    });
    assert.equal(r.duplicate, false);
    assert.equal(r.expira_em, intended);
    assert.equal(empresas.get('emp-1')!.expira_em, intended);
    assert.equal(activations.get('paypal|cap-orfao')!.status, 'completed');
    assert.equal(count(), 1);

    const replay = await activatePayPalCapture(db, {
      empresaId: 'emp-1', planoKey: 'pro', amount: '109.90', currency: 'BRL',
      captureId: 'cap-orfao', orderId: 'ord-orfao',
    });
    assert.equal(replay.duplicate, true);
    assert.equal(count(), 1);
    assert.equal(empresas.get('emp-1')!.expira_em, intended);
  });

  it('crash depois do commit: retomada reaplica a mesma expiração, sem estender', async () => {
    const { db, empresas, activations } = fakeDb();
    const intended = new Date(Date.now() + 30 * DAY).toISOString();
    empresas.get('emp-1')!.status = 'ativo';
    empresas.get('emp-1')!.plan = 'pro';
    empresas.get('emp-1')!.expira_em = intended; // ativação já commitada
    activations.set('paypal|cap-commit', {
      gateway: 'paypal', payment_key: 'cap-commit', empresa_id: 'emp-1',
      plano_key: 'pro', status: 'in_progress',
      lease_expires_at: new Date(Date.now() - 60_000).toISOString(),
      intended_expira_em: intended,
    });
    const r = await activatePayPalCapture(db, {
      empresaId: 'emp-1', planoKey: 'pro', amount: '109.90', currency: 'BRL',
      captureId: 'cap-commit', orderId: 'ord-commit',
    });
    assert.equal(r.duplicate, false);
    assert.equal(empresas.get('emp-1')!.expira_em, intended); // não +30d de novo
  });

  it('lease vigente: erro retryável, sem ativar nem tratar como duplicate', async () => {
    const { db, activations, count } = fakeDb();
    activations.set('paypal|cap-lease', {
      gateway: 'paypal', payment_key: 'cap-lease', empresa_id: 'emp-1',
      plano_key: 'pro', status: 'in_progress',
      lease_expires_at: new Date(Date.now() + 60_000).toISOString(),
      intended_expira_em: new Date(Date.now() + 30 * DAY).toISOString(),
    });
    await assert.rejects(
      activatePayPalCapture(db, {
        empresaId: 'emp-1', planoKey: 'pro', amount: '109.90', currency: 'BRL',
        captureId: 'cap-lease', orderId: 'ord-lease',
      }),
      /em andamento/
    );
    assert.equal(count(), 0);
  });

  it('claim legado (status NULL) nunca reativa', async () => {
    const { db, activations, count } = fakeDb();
    activations.set('paypal|cap-legado', {
      gateway: 'paypal', payment_key: 'cap-legado', empresa_id: 'emp-1',
      plano_key: 'pro', status: null, lease_expires_at: null, intended_expira_em: null,
    });
    const claim = await claimPaymentActivation(db, {
      gateway: 'paypal', paymentKey: 'cap-legado', empresaId: 'emp-1',
      planoKey: 'pro', amountCents: 10990, currency: 'BRL',
    });
    assert.equal(claim.state, 'duplicate');
    assert.equal(count(), 0);
  });
});

describe('renovação antecipada preserva dias', () => {
  it('computeRenewalExpiry soma ao saldo vigente ou a agora se expirado', () => {
    const now = new Date('2026-12-11T12:00:00.000Z');
    const vigente = new Date(now.getTime() + 10 * DAY).toISOString();
    assert.equal(
      computeRenewalExpiry(vigente, 30, now),
      new Date(now.getTime() + 40 * DAY).toISOString()
    );
    const expirado = new Date(now.getTime() - 5 * DAY).toISOString();
    assert.equal(
      computeRenewalExpiry(expirado, 30, now),
      new Date(now.getTime() + 30 * DAY).toISOString()
    );
    assert.equal(computeRenewalExpiry(null, 365, now), new Date(now.getTime() + 365 * DAY).toISOString());
  });

  it('ativação com expira_em futuro estende a partir dele; anual grava billing_cycle', async () => {
    const { db, empresas } = fakeDb();
    const vigente = new Date(Date.now() + 10 * DAY).toISOString();
    empresas.get('emp-1')!.status = 'ativo';
    empresas.get('emp-1')!.expira_em = vigente;
    const r = await activatePayPalCapture(db, {
      empresaId: 'emp-1', planoKey: 'pro-anual', amount: '1198.80', currency: 'BRL',
      captureId: 'cap-anual', orderId: 'ord-anual',
    });
    assert.equal(r.duplicate, false);
    assert.equal(
      new Date(r.expira_em!).getTime(),
      new Date(vigente).getTime() + 365 * DAY
    );
    assert.equal(empresas.get('emp-1')!.billing_cycle, 'year');
    assert.equal(empresas.get('emp-1')!.payment_gateway, 'paypal');
  });
});

describe('empresa inexistente não vira claim órfão', () => {
  it('rejeita sem gravar claim; activatePlan também falha', async () => {
    const { db, activations } = fakeDb();
    await assert.rejects(
      activatePayPalCapture(db, {
        empresaId: 'emp-fantasma', planoKey: 'pro', amount: '109.90', currency: 'BRL',
        captureId: 'cap-fantasma', orderId: 'ord-fantasma',
      }),
      /não encontrada/
    );
    assert.equal(activations.size, 0);
    await assert.rejects(
      activatePlan(db, 'emp-fantasma', 'pro', null, 'paypal:x', new Date().toISOString()),
      /não encontrada/
    );
  });
});

describe('refund PayPal resolve o capture original', () => {
  it('links rel up apontam para o capture, não para o refund', () => {
    const resource = {
      id: 'REFUND123',
      links: [
        { rel: 'self', href: 'https://api-m.paypal.com/v2/payments/refunds/REFUND123' },
        { rel: 'up', href: 'https://api-m.paypal.com/v2/payments/captures/CAP456' },
      ],
    };
    assert.equal(captureIdFromPayPalRefundResource(resource), 'CAP456');
    assert.equal(captureIdFromPayPalRefundResource({ id: 'REFUND123', links: [] }), null);
  });

  it('bloqueia só a empresa que o capture ativou', async () => {
    const { db, empresas, activations } = fakeDb();
    empresas.get('emp-1')!.status = 'ativo';
    empresas.get('emp-2')!.status = 'ativo';
    activations.set('paypal|CAP456', {
      gateway: 'paypal', payment_key: 'CAP456', empresa_id: 'emp-1',
      plano_key: 'pro', status: 'completed',
    });
    const r = await handlePayPalRefund(db, {
      id: 'REFUND123',
      links: [{ rel: 'up', href: 'https://api-m.paypal.com/v2/payments/captures/CAP456' }],
    });
    assert.equal(r.action, 'block_refund');
    assert.equal(r.empresaId, 'emp-1');
    assert.equal(empresas.get('emp-1')!.status, 'bloqueado');
    assert.equal(empresas.get('emp-2')!.status, 'ativo');
  });

  it('sem links, consulta a API; capture que não ativou não bloqueia', async () => {
    const { db, empresas } = fakeDb();
    empresas.get('emp-1')!.status = 'ativo';
    const r = await handlePayPalRefund(
      db,
      { id: 'REFUND999', custom_id: 'emp-1:pro' },
      { fetchCaptureId: async () => 'CAP-SEM-ATIVACAO' }
    );
    assert.equal(r.action, 'refund_not_activated');
    assert.equal(r.captureId, 'CAP-SEM-ATIVACAO');
    assert.equal(empresas.get('emp-1')!.status, 'ativo');
  });

  it('claim in_progress (ainda não ativou) não bloqueia', async () => {
    const { db, empresas, activations } = fakeDb();
    empresas.get('emp-1')!.status = 'ativo';
    activations.set('paypal|CAP789', {
      gateway: 'paypal', payment_key: 'CAP789', empresa_id: 'emp-1',
      plano_key: 'pro', status: 'in_progress',
    });
    const r = await handlePayPalRefund(db, {
      id: 'REFUND789',
      links: [{ rel: 'up', href: 'https://api-m.paypal.com/v2/payments/captures/CAP789' }],
    });
    assert.equal(r.action, 'refund_not_activated');
    assert.equal(empresas.get('emp-1')!.status, 'ativo');
  });
});

describe('Stripe sem fallback silencioso para pro', () => {
  it('resolveStripePlanDb só resolve plano conhecido', () => {
    assert.equal(resolveStripePlanDb('ultra'), 'ultra');
    assert.equal(resolveStripePlanDb('ultra-anual'), 'ultra');
    assert.equal(resolveStripePlanDb(null, undefined, ''), null);
    assert.equal(resolveStripePlanDb('gold'), null);
    assert.equal(resolveStripePlanDb(null, 'rei'), 'rei');
  });

  it('activatePlan com plano inválido lança em vez de ativar pro', async () => {
    const { db, empresas } = fakeDb();
    await assert.rejects(
      activatePlan(db, 'emp-1', 'gold', null, null, new Date().toISOString()),
      /Plano inválido/
    );
    assert.equal(empresas.get('emp-1')!.status, 'trial');
  });

  it('idempotência por event.id: replay não reativa', async () => {
    const { db, empresas, count } = fakeDb();
    const periodEnd = new Date(Date.now() + 30 * DAY).toISOString();
    const opts = {
      eventId: 'evt_123', empresaId: 'emp-1', planDb: 'ultra',
      customerId: 'cus_1', subscriptionId: 'sub_1', periodEnd,
    };
    assert.equal(await activateStripeEventOnce(db, opts), 'activate');
    assert.equal(empresas.get('emp-1')!.plan, 'ultra');
    assert.equal(await activateStripeEventOnce(db, opts), 'duplicate');
    assert.equal(count(), 1);
    assert.equal(
      await activateStripeEventOnce(db, { ...opts, eventId: 'evt_124', empresaId: 'emp-fantasma' }),
      'no_empresa'
    );
  });
});

describe('assinatura MP com janela de frescor', () => {
  it('aceita ts fresco e rejeita replay antigo/futuro mesmo assinado', () => {
    const secret = 'segredo-sintetico';
    const prev = process.env.MP_WEBHOOK_SECRET;
    process.env.MP_WEBHOOK_SECRET = secret;
    try {
      const now = Date.now();
      const sign = (ts: number) => {
        const manifest = `id:pay-1;request-id:req-1;ts:${ts};`;
        const v1 = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
        return `ts=${ts},v1=${v1}`;
      };
      const base = { xRequestId: 'req-1', dataId: 'pay-1', nowMs: now };
      assert.equal(verifyMpWebhookSignature({ ...base, xSignature: sign(now) }), true);
      assert.equal(verifyMpWebhookSignature({ ...base, xSignature: sign(now - 4 * 60_000) }), true);
      assert.equal(verifyMpWebhookSignature({ ...base, xSignature: sign(now - 6 * 60_000) }), false);
      assert.equal(verifyMpWebhookSignature({ ...base, xSignature: sign(now + 6 * 60_000) }), false);
      // ts em segundos também é aceito dentro da janela
      assert.equal(
        verifyMpWebhookSignature({ ...base, xSignature: sign(Math.floor(now / 1000)) }),
        true
      );
    } finally {
      if (prev === undefined) delete process.env.MP_WEBHOOK_SECRET;
      else process.env.MP_WEBHOOK_SECRET = prev;
    }
  });
});
