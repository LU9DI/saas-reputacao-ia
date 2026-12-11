/**
 * Cancelamento da recorrência NO GATEWAY (achado alto: cancelar só
 * marcava flag local e o MP/Stripe continuava cobrando).
 *
 * Provedor identificado pelo registro da empresa:
 * - mp_preapproval_id (ou stripe_subscription_id 'mp_preapproval:<id>')
 *   → PUT /preapproval/<id> {status:'cancelled'} no Mercado Pago.
 * - stripe_subscription_id 'sub_...' → Stripe cancel_at_period_end=true
 *   (mantém o período já pago; sem cobrança no ciclo seguinte).
 * - PayPal / Pix avulso / transparente: cobrança única (Orders v2 /
 *   payment), não há recorrência no gateway para cancelar.
 * - Sem provedor identificável: estado pendente explícito para
 *   reconciliação manual — nunca fingir que cancelou.
 *
 * Fail-safe: o cancelamento local (cancel_at_period_end, acesso até
 * expira_em) vale mesmo se o gateway falhar; a falha grava
 * gateway_cancel_pending=1 + erro e enfileira retry 'cancel_gateway'.
 * Acesso pago vigente nunca é apagado por falha de gateway.
 */
import type { Database } from 'sqlite';
import { cancelMpPreapproval, mpConfigured } from './mercadopago.js';
import { cancelarStripeSubscription, stripeConfigured } from '../stripeBilling.js';
import { enqueueRetry, registerRetryHandler } from './retryQueue.js';
import { getDb } from './db.js';

export type GatewayCancelTarget =
  | { provider: 'mercadopago'; kind: 'preapproval'; id: string }
  | { provider: 'stripe'; kind: 'subscription'; id: string }
  | { provider: 'paypal' | 'mercadopago' | 'stripe'; kind: 'one_off'; id: string | null }
  | { provider: 'unknown'; kind: 'unknown'; id: null };

export type EmpresaGatewayFields = {
  payment_gateway?: string | null;
  mp_preapproval_id?: string | null;
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
};

/** Identifica a recorrência cancelável a partir do registro da empresa. */
export function resolveGatewayCancelTarget(emp: EmpresaGatewayFields): GatewayCancelTarget {
  const subRef = String(emp.stripe_subscription_id || '').trim();
  const preapprovalId =
    String(emp.mp_preapproval_id || '').trim() ||
    (subRef.startsWith('mp_preapproval:') ? subRef.slice('mp_preapproval:'.length) : '');
  if (preapprovalId) {
    return { provider: 'mercadopago', kind: 'preapproval', id: preapprovalId };
  }
  if (subRef.startsWith('sub_')) {
    return { provider: 'stripe', kind: 'subscription', id: subRef };
  }
  const gateway = String(emp.payment_gateway || '').trim().toLowerCase();
  if (gateway === 'paypal' || subRef.startsWith('paypal:')) {
    return { provider: 'paypal', kind: 'one_off', id: subRef || null };
  }
  if (gateway === 'mercadopago' || subRef.startsWith('mp_pix:')) {
    // Pix avulso/transparente: pagamento único, sem recorrência.
    return { provider: 'mercadopago', kind: 'one_off', id: subRef || null };
  }
  if (gateway === 'stripe' || emp.stripe_customer_id) {
    // Há customer Stripe mas nenhuma subscription identificável:
    // não dá para cancelar às cegas — reconciliação manual.
    return { provider: 'unknown', kind: 'unknown', id: null };
  }
  return { provider: 'unknown', kind: 'unknown', id: null };
}

export async function ensureGatewayCancelColumns(db: Database) {
  const cols: Array<[string, string]> = [
    ['gateway_cancel_pending', 'INTEGER DEFAULT 0'],
    ['gateway_cancel_error', 'TEXT'],
    ['gateway_cancelled_at', 'TEXT'],
    ['mp_preapproval_id', 'TEXT'],
    ['payment_gateway', 'TEXT'],
  ];
  for (const [name, type] of cols) {
    try {
      await db.exec(`ALTER TABLE empresas ADD COLUMN IF NOT EXISTS ${name} ${type}`);
    } catch {
      try {
        const existing = (await db.all(`PRAGMA table_info(empresas)`)).map((c: any) => c.name);
        if (!existing.includes(name)) {
          await db.exec(`ALTER TABLE empresas ADD COLUMN ${name} ${type}`);
        }
      } catch {
        /* coluna opcional em banco legado; o UPDATE abaixo reporta */
      }
    }
  }
}

export type GatewayCancelDeps = {
  cancelMpPreapproval?: (id: string) => Promise<any>;
  cancelarStripeSubscription?: (id: string) => Promise<any>;
  mpConfigured?: () => boolean;
  stripeConfigured?: () => boolean;
  enqueueRetry?: typeof enqueueRetry;
};

export type GatewayCancelResult = {
  provider: string;
  kind: string;
  /** cancelled | not_applicable | pending | unknown_provider */
  gateway_cancel: 'cancelled' | 'not_applicable' | 'pending' | 'unknown_provider';
  gateway_cancel_pending: boolean;
  error?: string;
};

/**
 * Tenta cancelar no gateway e grava o estado na empresa.
 * Não mexe em status/expira_em/cancel_at_period_end (isso é do fluxo
 * local): falha aqui nunca apaga acesso pago vigente.
 */
export async function cancelGatewayRecurrence(
  db: Database,
  empresaId: string,
  emp: EmpresaGatewayFields,
  deps: GatewayCancelDeps = {}
): Promise<GatewayCancelResult> {
  const target = resolveGatewayCancelTarget(emp);
  await ensureGatewayCancelColumns(db);

  const markPending = async (error: string): Promise<GatewayCancelResult> => {
    try {
      await db.run(
        `UPDATE empresas SET gateway_cancel_pending = 1, gateway_cancel_error = ? WHERE id = ?`,
        [error.slice(0, 500), empresaId]
      );
    } catch {
      /* best-effort: o retry abaixo é a rede de segurança */
    }
    try {
      await (deps.enqueueRetry || enqueueRetry)(
        {
          jobType: 'cancel_gateway',
          dedupeKey: `cancel-gateway:${empresaId}`,
          payload: { empresa_id: empresaId },
          delayMs: 60_000,
        },
        db
      );
    } catch (e: any) {
      console.error('[gateway-cancel] enqueue retry falhou:', e?.message || e);
    }
    return {
      provider: target.provider,
      kind: target.kind,
      gateway_cancel: target.kind === 'unknown' ? 'unknown_provider' : 'pending',
      gateway_cancel_pending: true,
      error,
    };
  };

  if (target.kind === 'one_off') {
    try {
      await db.run(
        `UPDATE empresas SET gateway_cancel_pending = 0, gateway_cancel_error = NULL WHERE id = ?`,
        [empresaId]
      );
    } catch { /* ok */ }
    return {
      provider: target.provider,
      kind: target.kind,
      gateway_cancel: 'not_applicable',
      gateway_cancel_pending: false,
    };
  }

  if (target.kind === 'unknown') {
    return markPending(
      'Provedor de recorrência não identificável no registro da empresa; reconciliação manual necessária.'
    );
  }

  try {
    if (target.provider === 'mercadopago') {
      if (!(deps.mpConfigured || mpConfigured)()) {
        throw new Error('Mercado Pago não configurado para cancelar preapproval.');
      }
      await (deps.cancelMpPreapproval || cancelMpPreapproval)(target.id);
    } else {
      if (!(deps.stripeConfigured || stripeConfigured)()) {
        throw new Error('Stripe não configurado para cancelar subscription.');
      }
      await (deps.cancelarStripeSubscription || cancelarStripeSubscription)(target.id);
    }
  } catch (e: any) {
    return markPending(String(e?.message || e));
  }

  try {
    await db.run(
      `UPDATE empresas SET gateway_cancel_pending = 0, gateway_cancel_error = NULL, gateway_cancelled_at = ? WHERE id = ?`,
      [new Date().toISOString(), empresaId]
    );
  } catch { /* gateway já cancelou; estado local é reconciliável */ }
  return {
    provider: target.provider,
    kind: target.kind,
    gateway_cancel: 'cancelled',
    gateway_cancel_pending: false,
  };
}

/** Retry 'cancel_gateway': relê a empresa e tenta de novo; lança se pendente. */
export function registerGatewayCancelRetryHandler() {
  registerRetryHandler('cancel_gateway', async (payload) => {
    const empresaId = String(payload?.empresa_id || '');
    if (!empresaId) throw new Error('cancel_gateway: empresa_id ausente');
    const db = getDb();
    const emp = await db.get(
      `SELECT id, payment_gateway, mp_preapproval_id, stripe_customer_id, stripe_subscription_id, cancel_at_period_end
       FROM empresas WHERE id = ?`,
      [empresaId]
    );
    if (!emp) throw new Error('cancel_gateway: empresa não encontrada');
    if (Number(emp.cancel_at_period_end) !== 1) {
      // Cancelamento local foi desfeito antes do retry: nada a fazer.
      return;
    }
    const result = await cancelGatewayRecurrence(db, empresaId, emp, {
      // O próprio job é o retry; não enfileirar outro por cima.
      enqueueRetry: (async () => 0) as typeof enqueueRetry,
    });
    if (result.gateway_cancel_pending) {
      throw new Error(`cancel_gateway pendente (${result.gateway_cancel}): ${result.error || ''}`);
    }
  });
}
