/**
 * Ativação de plano idempotente por pagamento (C1/C2 da auditoria 2026-12-11).
 * Usado pelas rotas de checkout/webhook e pelos handlers de retry — todos os
 * caminhos que ativam passam pelo mesmo claim, então capture + webhook +
 * retry do mesmo pagamento ativam uma única vez.
 */
import type { Database } from 'sqlite';
import { resolvePlano } from '../stripeBilling.js';
import { activatePlan } from '../services/billingService.js';
import { claimOnce, paymentAmountMatches, releaseClaim } from './paymentSecurity.js';

export type ActivationResult =
  | { plan?: string; expira_em: string }
  | 'duplicate'
  | 'amount_mismatch';

export async function ensurePaymentIdempotencyTables(db: Database) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS paypal_processed_captures (
      capture_id TEXT PRIMARY KEY,
      order_id TEXT,
      empresa_id TEXT,
      plano_key TEXT,
      processed_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS paypal_orders (
      order_id TEXT PRIMARY KEY,
      empresa_id TEXT,
      plano_key TEXT,
      amount_cents INTEGER,
      currency TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS mp_processed_payments (
      payment_id TEXT PRIMARY KEY,
      empresa_id TEXT,
      plano_key TEXT,
      processed_at TEXT NOT NULL
    );
  `);
}

export async function recordedPayPalOrder(db: Database, orderId: string | null | undefined) {
  if (!orderId) return null;
  try {
    await ensurePaymentIdempotencyTables(db);
    return await db.get(
      `SELECT order_id, empresa_id, plano_key, amount_cents, currency FROM paypal_orders WHERE order_id = ?`,
      [String(orderId)]
    );
  } catch {
    return null;
  }
}

async function activateWithClaim(
  db: Database,
  opts: {
    table: string;
    claimId: string;
    claimColumns: string[];
    claimValues: unknown[];
    empresaId: string;
    planoKey: string | null;
    amount: unknown;
    currency?: string | null;
    expectedCents?: number | null;
    subscriptionRef: string;
    gateway: 'paypal' | 'mercadopago';
    preapprovalId?: string | null;
  }
): Promise<ActivationResult> {
  const plano = resolvePlano(opts.planoKey || '');
  if (!plano || !opts.claimId) return 'amount_mismatch';
  if (
    !paymentAmountMatches({
      plano,
      amount: opts.amount,
      currency: opts.currency,
      expectedCents: opts.expectedCents,
    })
  ) {
    return 'amount_mismatch';
  }
  await ensurePaymentIdempotencyTables(db);
  const claimed = await claimOnce(db, opts.table, opts.claimColumns, opts.claimValues);
  if (!claimed) return 'duplicate';

  const days = plano.interval === 'year' ? 365 : 30;
  const exp = new Date();
  exp.setDate(exp.getDate() + days);
  try {
    await activatePlan(
      db,
      opts.empresaId,
      plano.planDb,
      null,
      opts.subscriptionRef,
      exp.toISOString()
    );
    try {
      await db.run(
        `UPDATE empresas SET payment_gateway = ?, billing_cycle = ? WHERE id = ?`,
        [opts.gateway, plano.interval === 'year' ? 'year' : 'month', opts.empresaId]
      );
    } catch {
      await db.run(`UPDATE empresas SET payment_gateway = ? WHERE id = ?`, [
        opts.gateway,
        opts.empresaId,
      ]);
    }
    if (opts.preapprovalId) {
      try {
        await db.run(`UPDATE empresas SET mp_preapproval_id = ? WHERE id = ?`, [
          opts.preapprovalId,
          opts.empresaId,
        ]);
      } catch {
        /* coluna criada no ensure das rotas Pix */
      }
    }
  } catch (e) {
    await releaseClaim(db, opts.table, opts.claimColumns[0], opts.claimId);
    throw e;
  }
  return { plan: plano.planDb, expira_em: exp.toISOString() };
}

export async function activatePayPalCaptureOnce(
  db: Database,
  opts: {
    empresaId: string;
    planoKey: string | null;
    captureId?: string | null;
    orderId?: string | null;
    amount: unknown;
    currency?: string | null;
    expectedCents?: number | null;
  }
): Promise<ActivationResult> {
  const claimId = String(opts.captureId || opts.orderId || '');
  return activateWithClaim(db, {
    table: 'paypal_processed_captures',
    claimId,
    claimColumns: ['capture_id', 'order_id', 'empresa_id', 'plano_key', 'processed_at'],
    claimValues: [
      claimId,
      opts.orderId || null,
      opts.empresaId,
      resolvePlano(opts.planoKey || '')?.key || opts.planoKey,
      new Date().toISOString(),
    ],
    empresaId: opts.empresaId,
    planoKey: opts.planoKey,
    amount: opts.amount,
    currency: opts.currency,
    expectedCents: opts.expectedCents,
    subscriptionRef: `paypal:${opts.captureId || opts.orderId || 'unknown'}`,
    gateway: 'paypal',
  });
}

export async function activateMpPaymentOnce(
  db: Database,
  opts: {
    empresaId: string;
    planoKey: string | null;
    paymentId?: string | null;
    preapprovalId?: string | null;
    amount: unknown;
    currency?: string | null;
    expectedCents?: number | null;
  }
): Promise<ActivationResult> {
  const claimId = opts.paymentId
    ? String(opts.paymentId)
    : opts.preapprovalId
      ? `preapproval:${opts.preapprovalId}`
      : '';
  return activateWithClaim(db, {
    table: 'mp_processed_payments',
    claimId,
    claimColumns: ['payment_id', 'empresa_id', 'plano_key', 'processed_at'],
    claimValues: [
      claimId,
      opts.empresaId,
      resolvePlano(opts.planoKey || '')?.key || opts.planoKey,
      new Date().toISOString(),
    ],
    empresaId: opts.empresaId,
    planoKey: opts.planoKey,
    amount: opts.amount,
    currency: opts.currency,
    expectedCents: opts.expectedCents,
    subscriptionRef: opts.preapprovalId
      ? `mp_preapproval:${opts.preapprovalId}`
      : `mp_pix:${opts.paymentId || 'unknown'}`,
    gateway: 'mercadopago',
    preapprovalId: opts.preapprovalId,
  });
}
