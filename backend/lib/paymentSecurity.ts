/**
 * Guardas compartilhadas de checkout/webhook (auditoria 2026-12-11: C1, C2, A1, A3, M3, M4).
 *
 * Regras:
 * - Checkout com empresa_id exige sessão da própria empresa (mesma regra do Stripe),
 *   sem exigir assinatura ativa — empresa expirada precisa conseguir renovar.
 * - Valor/moeda vindos do gateway são conferidos em centavos contra o plano
 *   (ou contra o valor registrado na criação do pagamento).
 * - Ativação é idempotente: claim atômico por capture/payment antes de ativar;
 *   se a ativação falhar, o claim é desfeito para o retry poder concluir.
 */
import crypto from 'crypto';
import type { Request } from 'express';
import type { Database } from 'sqlite';
import { extrairToken, isAdminUser, verifyAccessToken } from './auth.js';
import type { PlanoDef } from '../stripeBilling.js';

export type CheckoutAuthResult =
  | { ok: true }
  | { ok: false; status: 401 | 403; error: string };

/** Sem empresa_id = checkout público (sem ativação). Com empresa_id = só o dono/admin. */
export function authorizeEmpresaCheckout(
  req: Request,
  empresaId: string | null | undefined
): CheckoutAuthResult {
  if (!empresaId) return { ok: true };
  const token = extrairToken(req);
  if (!token) {
    return { ok: false, status: 401, error: 'Faça login para alterar a assinatura desta empresa.' };
  }
  let payload: { empresa_id?: string; role?: string };
  try {
    payload = verifyAccessToken(token);
  } catch {
    return { ok: false, status: 401, error: 'Sessão inválida.' };
  }
  if (payload.empresa_id !== empresaId && !isAdminUser(payload)) {
    return { ok: false, status: 403, error: 'Sem permissão.' };
  }
  return { ok: true };
}

export function toCents(amount: unknown): number | null {
  const n = typeof amount === 'string' ? Number(amount.replace(',', '.')) : Number(amount);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100);
}

/**
 * Confere valor (centavos, exato) e moeda BRL.
 * `expectedCents` permite usar o valor registrado na criação (preço da época),
 * em vez do preço atual do plano.
 */
export function paymentAmountMatches(opts: {
  plano: PlanoDef | null;
  amount: unknown;
  currency?: string | null;
  expectedCents?: number | null;
}): boolean {
  const expected = opts.expectedCents ?? opts.plano?.unitAmount ?? null;
  if (!expected || expected <= 0) return false;
  if (opts.currency != null && String(opts.currency).trim() !== '') {
    if (String(opts.currency).trim().toUpperCase() !== 'BRL') return false;
  }
  const got = toCents(opts.amount);
  return got !== null && got === Math.round(expected);
}

/**
 * Claim atômico de idempotência. Retorna true só para quem inseriu a linha;
 * replay/concorrência retorna false. A tabela precisa ter a PK na 1ª coluna.
 */
export async function claimOnce(
  db: Database,
  table: string,
  columns: string[],
  values: unknown[]
): Promise<boolean> {
  const placeholders = columns.map(() => '?').join(', ');
  const result: any = await db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`,
    values as any[]
  );
  return Number(result?.changes || 0) === 1;
}

export async function releaseClaim(
  db: Database,
  table: string,
  pkColumn: string,
  pkValue: string
): Promise<void> {
  try {
    await db.run(`DELETE FROM ${table} WHERE ${pkColumn} = ?`, [pkValue]);
  } catch {
    /* claim órfão é preferível a mascarar o erro original */
  }
}

/**
 * IP do cliente via req.ip (Express resolve com `trust proxy: 1`).
 * Nunca ler a 1ª entrada do X-Forwarded-For: ela é controlada pelo cliente.
 */
export function trustedClientIp(req: {
  ip?: string;
  socket?: { remoteAddress?: string };
}): string {
  return String(req.ip || req.socket?.remoteAddress || '').trim();
}

const CSV_FORMULA_START = /^[=+\-@\t\r]/;

/** Escapa célula CSV e neutraliza formula injection (=, +, -, @, tab, CR no início). */
export function csvEscapeCell(v: unknown): string {
  let s = v == null ? '' : String(v);
  // Espaços à esquerda também são ignorados por planilhas antes da fórmula.
  if (CSV_FORMULA_START.test(s.replace(/^\s+/, ''))) s = `'${s}`;
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/**
 * Jobs/métricas internos: secret só por header (Bearer ou x-jobs-secret),
 * comparação em tempo constante e fail-closed em produção sem JOBS_SECRET.
 * Query string (?secret=) não é aceita — vaza em logs.
 */
export function jobsAuthorized(req: { headers: Record<string, unknown> }): boolean {
  const secret = process.env.JOBS_SECRET?.trim();
  if (!secret) return process.env.NODE_ENV !== 'production';
  const header = String(req.headers.authorization || '');
  const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const supplied = String(req.headers['x-jobs-secret'] || '');
  return (
    (bearer !== '' && timingSafeEqualStr(bearer, secret)) ||
    (supplied !== '' && timingSafeEqualStr(supplied, secret))
  );
}
