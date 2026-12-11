/**
 * Regressão C1 (PayPal), C2 (Mercado Pago), A1 (checkout auth),
 * A2 (review sem empresa), A3 (req.ip) e M3 (CSV injection).
 * Fixtures sintéticas, DB fake em memória, sem rede.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkGatewayPayment,
  checkoutEmpresaAuthError,
  mpWebhookSignatureRequired,
  resolveClientIp,
  recordCheckoutOrder,
} from '../lib/paymentGuard.js';
import { activatePayPalCapture, activateMpPayment } from '../lib/paymentActivation.js';
import { csvEscapeCell } from '../lib/csvEscape.js';
import { clientIp as reviewClientIp } from '../lib/reviewFraud.js';
import { criarReview, ReviewValidationError } from '../services/reviewService.js';

type Row = Record<string, any>;

/** DB fake mínimo: só as queries usadas por paymentGuard/paymentActivation/billing. */
function fakeDb() {
  const activations = new Map<string, Row>();
  const orders = new Map<string, Row>();
  const pix = new Map<string, Row>();
  const empresas = new Map<string, Row>([
    ['emp-1', { id: 'emp-1', stripe_subscription_id: null, plan: 'trial', status: 'trial' }],
    ['emp-2', { id: 'emp-2', stripe_subscription_id: null, plan: 'trial', status: 'trial' }],
  ]);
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
      if (sql.includes('FROM payment_activations')) {
        return activations.get(`${params[0]}|${params[1]}`) || null;
      }
      if (sql.includes('FROM checkout_orders')) return orders.get(`${params[0]}|${params[1]}`) || null;
      if (sql.includes('FROM pix_payments')) return pix.get(String(params[0])) || null;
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
        activations.set(key, { gateway: params[0], payment_key: params[1], empresa_id: params[2] });
        return {};
      }
      if (sql.includes('DELETE FROM payment_activations')) {
        activations.delete(`${params[0]}|${params[1]}`);
        return {};
      }
      if (sql.includes('INSERT INTO checkout_orders')) {
        const key = `${params[0]}|${params[1]}`;
        if (orders.has(key)) throw new Error('UNIQUE constraint failed');
        orders.set(key, {
          empresa_id: params[2],
          plano_key: params[3],
          amount_cents: params[4],
          currency: params[5],
        });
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
  return { db, empresas, pix, activations, count: () => activationCount };
}

describe('C1 PayPal capture guardado', () => {
  it('pagar Inicial não ativa REI: valor divergente é rejeitado sem ativar', async () => {
    const { db, empresas, count } = fakeDb();
    await recordCheckoutOrder(db, {
      gateway: 'paypal', orderId: 'ord-1', empresaId: 'emp-1',
      planoKey: 'inicial', amountCents: 6990, currency: 'BRL',
    });
    // Mesmo que o chamador peça 'rei', o registro do servidor manda e o
    // valor capturado (69,90) não paga o REI — aqui plano do registro é
    // inicial; para simular divergência, capture com valor de outro plano:
    await assert.rejects(
      activatePayPalCapture(db, {
        empresaId: 'emp-1', planoKey: 'rei', amount: '69.90', currency: 'USD',
        captureId: 'cap-1', orderId: 'ord-1',
      }),
      /Moeda/
    );
    assert.equal(count(), 0);
    assert.equal(empresas.get('emp-1')!.status, 'trial');
  });

  it('sem registro: plano rei com valor do inicial é rejeitado', async () => {
    const { db, count } = fakeDb();
    await assert.rejects(
      activatePayPalCapture(db, {
        empresaId: 'emp-1', planoKey: 'rei', amount: '69.90', currency: 'BRL',
        captureId: 'cap-2', orderId: 'ord-x',
      }),
      /Valor pago difere/
    );
    assert.equal(count(), 0);
  });

  it('replay do mesmo capture não reativa nem estende', async () => {
    const { db, empresas, count } = fakeDb();
    await recordCheckoutOrder(db, {
      gateway: 'paypal', orderId: 'ord-3', empresaId: 'emp-1',
      planoKey: 'pro', amountCents: 10990, currency: 'BRL',
    });
    const first = await activatePayPalCapture(db, {
      empresaId: 'emp-2', planoKey: 'rei', amount: '109.90', currency: 'BRL',
      captureId: 'cap-3', orderId: 'ord-3',
    });
    assert.equal(first.duplicate, false);
    assert.equal(first.plan, 'pro'); // registro do servidor, não o pedido
    assert.equal(empresas.get('emp-1')!.plan, 'pro');
    assert.equal(empresas.get('emp-2')!.status, 'trial');
    const exp = empresas.get('emp-1')!.expira_em;

    const replay = await activatePayPalCapture(db, {
      empresaId: 'emp-1', planoKey: 'pro', amount: '109.90', currency: 'BRL',
      captureId: 'cap-3', orderId: 'ord-3',
    });
    assert.equal(replay.duplicate, true);
    assert.equal(count(), 1);
    assert.equal(empresas.get('emp-1')!.expira_em, exp);
  });

  it('pagamento legado (stripe_subscription_id) não reativa', async () => {
    const { db, empresas, count } = fakeDb();
    empresas.get('emp-1')!.stripe_subscription_id = 'paypal:cap-old';
    const r = await activatePayPalCapture(db, {
      empresaId: 'emp-1', planoKey: 'pro', amount: '109.90', currency: 'BRL',
      captureId: 'cap-old', orderId: 'ord-old',
    });
    assert.equal(r.duplicate, true);
    assert.equal(count(), 0);
  });
});

describe('C2 Mercado Pago guardado', () => {
  it('assinatura obrigatória em produção e com secret; dev sem secret aberto', () => {
    assert.equal(mpWebhookSignatureRequired({ NODE_ENV: 'production' } as any), true);
    assert.equal(
      mpWebhookSignatureRequired({ NODE_ENV: 'production', MP_WEBHOOK_SECRET: 's' } as any),
      true
    );
    assert.equal(mpWebhookSignatureRequired({ NODE_ENV: 'development', MP_WEBHOOK_SECRET: 's' } as any), true);
    assert.equal(mpWebhookSignatureRequired({ NODE_ENV: 'development' } as any), false);
  });

  it('replay do mesmo paymentId não reativa; valor divergente rejeita', async () => {
    const { db, pix, empresas, count } = fakeDb();
    pix.set('pay-1', { empresa_id: 'emp-1', plano_key: 'inicial', amount: 69.9 });
    // Metadata pede 'rei', mas o registro do servidor (inicial/69,90) manda.
    const first = await activateMpPayment(db, {
      empresaId: 'emp-1', planoKey: 'rei', paymentId: 'pay-1',
      amount: 69.9, currency: 'BRL',
    });
    assert.equal(first.duplicate, false);
    assert.equal(first.plan, 'inicial');
    assert.equal(empresas.get('emp-1')!.plan, 'inicial');
    assert.equal(count(), 1);

    const replay = await activateMpPayment(db, {
      empresaId: 'emp-1', planoKey: 'inicial', paymentId: 'pay-1',
      amount: 69.9, currency: 'BRL',
    });
    assert.equal(replay.duplicate, true);
    assert.equal(count(), 1);

    await assert.rejects(
      activateMpPayment(db, {
        empresaId: 'emp-1', planoKey: 'rei', paymentId: 'pay-2',
        amount: 69.9, currency: 'BRL',
      }),
      /Valor pago difere/
    );
    assert.equal(count(), 1);
  });

  it('empresa divergente do registro Pix é rejeitada', async () => {
    const { db, pix, count } = fakeDb();
    pix.set('pay-9', { empresa_id: 'emp-1', plano_key: 'pro', amount: 109.9 });
    await assert.rejects(
      activateMpPayment(db, {
        empresaId: 'emp-2', planoKey: 'pro', paymentId: 'pay-9',
        amount: 109.9, currency: 'BRL',
      }),
      /Empresa do pagamento difere/
    );
    assert.equal(count(), 0);
  });
});

describe('checkGatewayPayment', () => {
  it('plano ausente/inválido e moeda errada rejeitam; anual confere total', () => {
    assert.equal(checkGatewayPayment({ planoKey: null, amount: 109.9 }).ok, false);
    assert.equal(checkGatewayPayment({ planoKey: 'xyz', amount: 109.9 }).ok, false);
    assert.equal(
      checkGatewayPayment({ planoKey: 'pro', amount: 109.9, currency: 'USD' }).ok,
      false
    );
    const anual = checkGatewayPayment({ planoKey: 'pro-anual', amount: 1198.8, currency: 'BRL' });
    assert.equal(anual.ok, true);
  });
});

describe('A1 checkout com empresa_id exige sessão da própria empresa', () => {
  it('público sem empresa segue aberto; com empresa exige dono/admin', () => {
    assert.equal(checkoutEmpresaAuthError(null, null, false), null);
    assert.equal(checkoutEmpresaAuthError('emp-1', null, false)?.status, 401);
    assert.equal(checkoutEmpresaAuthError('emp-1', null, true)?.status, 401);
    assert.equal(
      checkoutEmpresaAuthError('emp-1', { empresa_id: 'emp-2' }, true)?.status,
      403
    );
    assert.equal(checkoutEmpresaAuthError('emp-1', { empresa_id: 'emp-1' }, true), null);
    assert.equal(checkoutEmpresaAuthError('emp-1', { role: 'admin' }, true), null);
  });
});

describe('A2 review sem empresa', () => {
  it('erro de validação antes de qualquer IA/insert', async () => {
    const { db } = fakeDb();
    await assert.rejects(
      criarReview({ rating: 1, comment: 'péssimo', client_whatsapp: '62999999999' }, db),
      (e: any) => e instanceof ReviewValidationError && /Empresa obrigatória/.test(e.message)
    );
    await assert.rejects(
      criarReview({ rating: 5, empresa_ref: '   ' }, db),
      /Empresa obrigatória/
    );
  });
});

describe('A3 IP via req.ip', () => {
  it('ignora X-Forwarded-For forjado', () => {
    const req: any = {
      ip: '203.0.113.10',
      headers: { 'x-forwarded-for': '1.2.3.4, 203.0.113.10' },
      socket: { remoteAddress: '10.0.0.1' },
    };
    assert.equal(resolveClientIp(req), '203.0.113.10');
    assert.equal(reviewClientIp(req), '203.0.113.10');
    assert.equal(resolveClientIp({ socket: { remoteAddress: '10.0.0.2' } }), '10.0.0.2');
  });
});

describe('M3 CSV injection', () => {
  it('neutraliza fórmulas e mantém números/quote', () => {
    assert.equal(csvEscapeCell('=2+2'), "'=2+2");
    assert.equal(csvEscapeCell('+55 62 99999'), "'+55 62 99999");
    assert.equal(csvEscapeCell('-cmd'), "'-cmd");
    assert.equal(csvEscapeCell('@SUM(A1)'), "'@SUM(A1)");
    assert.equal(csvEscapeCell('  =HYPERLINK("x")'), `"'  =HYPERLINK(""x"")"`);
    assert.equal(csvEscapeCell('\t=2+2'), "'\t=2+2");
    assert.equal(csvEscapeCell(42), '42');
    assert.equal(csvEscapeCell(-5), '-5');
    assert.equal(csvEscapeCell('texto, com vírgula'), '"texto, com vírgula"');
    assert.equal(csvEscapeCell(null), '');
    assert.equal(csvEscapeCell('Empresa Normal'), 'Empresa Normal');
  });
});
