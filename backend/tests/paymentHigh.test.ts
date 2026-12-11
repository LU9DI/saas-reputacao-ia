/**
 * Regressão — achados ALTOS de pagamento (auditoria 2026-12-11, 2ª passada):
 * 1. Capture PayPal PENDING mascarado pelo status da ordem.
 * 2. Stripe ativando sem pagamento/valor; evento fora de ordem.
 * 3. Cancelamento sem cancelar recorrência no gateway.
 * 4. Checkout público órfão (sem empresa_id).
 * Extras: webhook MP qid ≠ data.id assinado; transparente authorized.
 * Fixtures sintéticas, sem rede.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  summarizePayPalCapture,
  stripeActivationDecision,
  checkoutEmpresaRequiredError,
  mpWebhookProcessableId,
  mpTransparentePodeAtivar,
} from '../lib/paymentHighGuards.js';
import {
  resolveGatewayCancelTarget,
  cancelGatewayRecurrence,
} from '../lib/gatewayCancel.js';

const FUTURO_UNIX = Math.floor(Date.now() / 1000) + 30 * 24 * 3600;
const FUTURO = new Date(FUTURO_UNIX * 1000).toISOString();

describe('1. PayPal capture PENDING mascarado', () => {
  it('ordem COMPLETED + capture PENDING = pendente, não ativa', () => {
    const cap = summarizePayPalCapture(
      {
        id: 'ord-1',
        status: 'COMPLETED',
        purchase_units: [
          {
            custom_id: 'emp-1|pro',
            payments: {
              captures: [
                { id: 'cap-1', status: 'PENDING', amount: { value: '109.90', currency_code: 'BRL' } },
              ],
            },
          },
        ],
      },
      'ord-1'
    );
    assert.equal(cap.status, 'PENDING');
    assert.equal(cap.orderStatus, 'COMPLETED');
    assert.equal(cap.captureStatus, 'PENDING');
    assert.equal(cap.pending, true);
  });

  it('capture COMPLETED liquida mesmo se ordem vier APPROVED', () => {
    const cap = summarizePayPalCapture(
      {
        id: 'ord-2',
        status: 'APPROVED',
        purchase_units: [
          { payments: { captures: [{ id: 'cap-2', status: 'COMPLETED', amount: { value: '69.90', currency_code: 'BRL' } }] } },
        ],
      },
      'ord-2'
    );
    assert.equal(cap.status, 'COMPLETED');
    assert.equal(cap.pending, false);
  });

  it('sem capture não há ativação (PENDING)', () => {
    const cap = summarizePayPalCapture({ id: 'ord-3', status: 'COMPLETED', purchase_units: [{}] }, 'ord-3');
    assert.equal(cap.status, 'PENDING');
    assert.equal(cap.pending, true);
    assert.equal(cap.captureId, undefined);
  });
});

describe('2. Stripe só ativa com pagamento e valor conferidos', () => {
  const sub = (over: any = {}) => ({
    object: 'subscription',
    status: 'active',
    current_period_end: FUTURO_UNIX,
    metadata: { empresa_id: 'emp-1', plano: 'pro', plan_db: 'pro' },
    items: { data: [{ quantity: 1, price: { unit_amount: 10990, currency: 'brl' } }] },
    ...over,
  });

  it('subscription.created incomplete/past_due/unpaid não ativa', () => {
    for (const status of ['incomplete', 'incomplete_expired', 'past_due', 'unpaid', 'canceled', 'trialing']) {
      const d = stripeActivationDecision({
        type: 'customer.subscription.created',
        obj: sub({ status }),
        empresaId: 'emp-1',
      });
      assert.equal(d.action, 'ignore', status);
    }
  });

  it('subscription.created active com valor do plano ativa', () => {
    const d = stripeActivationDecision({
      type: 'customer.subscription.created',
      obj: sub(),
      empresaId: 'emp-1',
    });
    assert.deepEqual(d, { action: 'activate', planDb: 'pro', planoKey: 'pro', periodEnd: FUTURO });
  });

  it('subscription com preço de outro plano/moeda não ativa', () => {
    const barato = sub({ items: { data: [{ quantity: 1, price: { unit_amount: 6990, currency: 'brl' } }] } });
    assert.equal(
      stripeActivationDecision({ type: 'customer.subscription.updated', obj: barato, empresaId: 'emp-1' }).action,
      'ignore'
    );
    const usd = sub({ items: { data: [{ quantity: 1, price: { unit_amount: 10990, currency: 'usd' } }] } });
    assert.equal(
      stripeActivationDecision({ type: 'customer.subscription.updated', obj: usd, empresaId: 'emp-1' }).action,
      'ignore'
    );
  });

  const invoice = (over: any = {}) => ({
    object: 'invoice',
    status: 'paid',
    amount_paid: 10990,
    currency: 'brl',
    subscription_details: { metadata: { empresa_id: 'emp-1', plano: 'pro' } },
    lines: { data: [{ period: { end: FUTURO_UNIX } }] },
    ...over,
  });

  it('invoice.paid confere amount/currency/status e usa lines.period.end', () => {
    const d = stripeActivationDecision({ type: 'invoice.paid', obj: invoice(), empresaId: 'emp-1' });
    assert.equal(d.action, 'activate');
    if (d.action === 'activate') assert.equal(d.periodEnd, FUTURO);
    for (const over of [
      { status: 'open' },
      { amount_paid: 100 },
      { amount_paid: 6990 },
      { currency: 'usd' },
    ]) {
      assert.equal(
        stripeActivationDecision({ type: 'invoice.paid', obj: invoice(over), empresaId: 'emp-1' }).action,
        'ignore',
        JSON.stringify(over)
      );
    }
  });

  it('sem plano nos metadados não ativa (sem fallback pro)', () => {
    const d = stripeActivationDecision({
      type: 'invoice.paid',
      obj: invoice({ subscription_details: { metadata: { empresa_id: 'emp-1' } } }),
      empresaId: 'emp-1',
    });
    assert.equal(d.action, 'ignore');
  });

  it('empresa divergente dos metadados não ativa', () => {
    const d = stripeActivationDecision({ type: 'invoice.paid', obj: invoice(), empresaId: 'emp-2' });
    assert.equal(d.action, 'ignore');
  });

  it('checkout.session.completed unpaid ou valor divergente não ativa', () => {
    const base = {
      object: 'checkout.session',
      payment_status: 'paid',
      amount_total: 10990,
      currency: 'brl',
      metadata: { empresa_id: 'emp-1', plano: 'pro' },
    };
    assert.equal(
      stripeActivationDecision({ type: 'checkout.session.completed', obj: base, empresaId: 'emp-1' }).action,
      'activate'
    );
    assert.equal(
      stripeActivationDecision({
        type: 'checkout.session.completed',
        obj: { ...base, payment_status: 'unpaid' },
        empresaId: 'emp-1',
      }).action,
      'ignore'
    );
    assert.equal(
      stripeActivationDecision({
        type: 'checkout.session.completed',
        obj: { ...base, amount_total: 6990 },
        empresaId: 'emp-1',
      }).action,
      'ignore'
    );
  });

  it('evento fora de ordem não ressuscita cancelado/bloqueado no mesmo ciclo', () => {
    for (const atual of [
      { status: 'ativo', expira_em: FUTURO, cancel_at_period_end: 1 },
      { status: 'bloqueado', expira_em: FUTURO, cancel_at_period_end: 0 },
    ]) {
      const d = stripeActivationDecision({
        type: 'invoice.paid',
        obj: invoice(),
        empresaId: 'emp-1',
        empresaAtual: atual,
      });
      assert.equal(d.action, 'ignore', JSON.stringify(atual));
    }
    // Ciclo novo pago (período posterior ao expira_em) ativa normalmente.
    const novoFim = Math.floor(Date.now() / 1000) + 60 * 24 * 3600;
    const d = stripeActivationDecision({
      type: 'invoice.paid',
      obj: invoice({ lines: { data: [{ period: { end: novoFim } }] } }),
      empresaId: 'emp-1',
      empresaAtual: { status: 'ativo', expira_em: FUTURO, cancel_at_period_end: 1 },
    });
    assert.equal(d.action, 'activate');
  });

  it('período já expirado não ativa', () => {
    const passado = Math.floor(Date.now() / 1000) - 3600;
    const d = stripeActivationDecision({
      type: 'customer.subscription.updated',
      obj: sub({ current_period_end: passado }),
      empresaId: 'emp-1',
    });
    assert.equal(d.action, 'ignore');
  });
});

describe('4. Checkout órfão fail-closed', () => {
  it('sem empresa_id é recusado; com empresa segue para auth', () => {
    assert.equal(checkoutEmpresaRequiredError(null)?.code, 'EMPRESA_ID_REQUIRED');
    assert.equal(checkoutEmpresaRequiredError('')?.status, 401);
    assert.equal(checkoutEmpresaRequiredError('  ')?.status, 401);
    assert.equal(checkoutEmpresaRequiredError('emp-1'), null);
  });
});

describe('3. Cancelamento no gateway', () => {
  it('resolve provedor pelo registro', () => {
    assert.deepEqual(resolveGatewayCancelTarget({ mp_preapproval_id: 'pre-1' }), {
      provider: 'mercadopago', kind: 'preapproval', id: 'pre-1',
    });
    assert.deepEqual(resolveGatewayCancelTarget({ stripe_subscription_id: 'mp_preapproval:pre-2' }), {
      provider: 'mercadopago', kind: 'preapproval', id: 'pre-2',
    });
    assert.deepEqual(resolveGatewayCancelTarget({ stripe_subscription_id: 'sub_123' }), {
      provider: 'stripe', kind: 'subscription', id: 'sub_123',
    });
    assert.equal(resolveGatewayCancelTarget({ payment_gateway: 'paypal', stripe_subscription_id: 'paypal:cap-1' }).kind, 'one_off');
    assert.equal(resolveGatewayCancelTarget({ payment_gateway: 'mercadopago', stripe_subscription_id: 'mp_pix:9' }).kind, 'one_off');
    assert.equal(resolveGatewayCancelTarget({ stripe_customer_id: 'cus_1' }).kind, 'unknown');
    assert.equal(resolveGatewayCancelTarget({}).kind, 'unknown');
  });

  function fakeDb() {
    const runs: Array<{ sql: string; params: any[] }> = [];
    const db: any = {
      async exec() {},
      async all() { return []; },
      async get() { return null; },
      async run(sql: string, params: any[] = []) { runs.push({ sql, params }); return {}; },
    };
    return { db, runs };
  }

  it('MP preapproval: chama cancelamento e grava gateway_cancelled_at', async () => {
    const { db, runs } = fakeDb();
    const chamados: string[] = [];
    const r = await cancelGatewayRecurrence(db, 'emp-1', { mp_preapproval_id: 'pre-1' }, {
      mpConfigured: () => true,
      cancelMpPreapproval: async (id) => { chamados.push(id); return { status: 'cancelled' }; },
    });
    assert.deepEqual(chamados, ['pre-1']);
    assert.equal(r.gateway_cancel, 'cancelled');
    assert.equal(r.gateway_cancel_pending, false);
    assert.ok(runs.some((x) => x.sql.includes('gateway_cancelled_at')));
  });

  it('Stripe subscription: cancela ao fim do período', async () => {
    const { db } = fakeDb();
    const chamados: string[] = [];
    const r = await cancelGatewayRecurrence(db, 'emp-1', { stripe_subscription_id: 'sub_123' }, {
      stripeConfigured: () => true,
      cancelarStripeSubscription: async (id) => { chamados.push(id); return {}; },
    });
    assert.deepEqual(chamados, ['sub_123']);
    assert.equal(r.gateway_cancel, 'cancelled');
  });

  it('falha no gateway: pendente + retry, sem tocar acesso/expira_em', async () => {
    const { db, runs } = fakeDb();
    let retries = 0;
    const r = await cancelGatewayRecurrence(db, 'emp-1', { mp_preapproval_id: 'pre-1' }, {
      mpConfigured: () => true,
      cancelMpPreapproval: async () => { throw new Error('MP 500'); },
      enqueueRetry: (async () => { retries += 1; return 1; }) as any,
    });
    assert.equal(r.gateway_cancel, 'pending');
    assert.equal(r.gateway_cancel_pending, true);
    assert.equal(retries, 1);
    assert.ok(runs.some((x) => x.sql.includes('gateway_cancel_pending = 1')));
    assert.ok(!runs.some((x) => /expira_em|status\s*=/.test(x.sql)), 'não apaga acesso pago');
  });

  it('provedor desconhecido: pendente explícito, não finge cancelamento', async () => {
    const { db } = fakeDb();
    const r = await cancelGatewayRecurrence(db, 'emp-1', {}, {
      enqueueRetry: (async () => 1) as any,
    });
    assert.equal(r.gateway_cancel, 'unknown_provider');
    assert.equal(r.gateway_cancel_pending, true);
  });

  it('cobrança única (PayPal/Pix): nada a cancelar no gateway', async () => {
    const { db } = fakeDb();
    const r = await cancelGatewayRecurrence(db, 'emp-1', {
      payment_gateway: 'paypal', stripe_subscription_id: 'paypal:cap-1',
    });
    assert.equal(r.gateway_cancel, 'not_applicable');
    assert.equal(r.gateway_cancel_pending, false);
  });
});

describe('extras MP', () => {
  it('qid divergente do data.id assinado é rejeitado', () => {
    assert.equal(mpWebhookProcessableId({ signedDataId: '123', queryId: '456' }), null);
    assert.equal(mpWebhookProcessableId({ signedDataId: '123', queryId: '123' }), '123');
    assert.equal(mpWebhookProcessableId({ signedDataId: '123', queryId: null }), '123');
  });

  it('transparente authorized não ativa; approved com valor remoto ativa', () => {
    assert.equal(
      mpTransparentePodeAtivar({ remoteStatus: 'authorized', remoteAmount: 109.9, expectedAmountReais: 109.9 }).ok,
      false
    );
    assert.equal(
      mpTransparentePodeAtivar({ remoteStatus: 'approved', remoteAmount: 69.9, expectedAmountReais: 109.9 }).ok,
      false
    );
    assert.equal(
      mpTransparentePodeAtivar({ remoteStatus: 'approved', remoteAmount: 109.9, remoteCurrency: 'BRL', expectedAmountReais: 109.9 }).ok,
      true
    );
  });
});
