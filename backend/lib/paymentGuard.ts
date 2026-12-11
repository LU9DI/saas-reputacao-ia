/**
 * Guardas compartilhadas de checkout/webhook (C1 PayPal, C2 Mercado Pago, A1).
 *
 * Regras:
 * - Plano/empresa/valor vêm do gateway ou do registro criado pelo servidor,
 *   nunca do body de capture/webhook.
 * - Cada pagamento (capture PayPal / payment MP) ativa no máximo uma vez:
 *   o claim em `payment_activations` é inserido ANTES de ativar; replay,
 *   webhook duplicado ou capture repetido encontram o claim e não reativam.
 * - Checkout com `empresa_id` exige sessão da própria empresa (mesma regra
 *   do Stripe), sem exigir assinatura ativa — empresa expirada precisa
 *   conseguir renovar. Sem `empresa_id`, o checkout público segue aberto.
 */
import type { Database } from 'sqlite';
import { resolvePlano, type PlanoDef } from '../stripeBilling.js';

export async function ensurePaymentGuardTables(db: Database) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS payment_activations (
      gateway TEXT NOT NULL,
      payment_key TEXT NOT NULL,
      empresa_id TEXT,
      plano_key TEXT,
      amount_cents INTEGER,
      currency TEXT,
      activated_at TEXT NOT NULL,
      PRIMARY KEY (gateway, payment_key)
    );
  `);
  await db.exec(`
    CREATE TABLE IF NOT EXISTS checkout_orders (
      gateway TEXT NOT NULL,
      order_id TEXT NOT NULL,
      empresa_id TEXT,
      plano_key TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      currency TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (gateway, order_id)
    );
  `);
}

/** Registra a ordem criada pelo servidor (valor esperado no capture). */
export async function recordCheckoutOrder(
  db: Database,
  opts: { gateway: string; orderId: string; empresaId: string | null; planoKey: string; amountCents: number; currency: string }
) {
  await ensurePaymentGuardTables(db);
  try {
    await db.run(
      `INSERT INTO checkout_orders (gateway, order_id, empresa_id, plano_key, amount_cents, currency, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [opts.gateway, opts.orderId, opts.empresaId, opts.planoKey, opts.amountCents, opts.currency, new Date().toISOString()]
    );
  } catch {
    /* já registrada — mantém o primeiro registro do servidor */
  }
}

export async function getCheckoutOrder(
  db: Database,
  gateway: string,
  orderId: string
): Promise<{ empresa_id: string | null; plano_key: string; amount_cents: number; currency: string } | null> {
  await ensurePaymentGuardTables(db);
  const row = await db.get(
    `SELECT empresa_id, plano_key, amount_cents, currency FROM checkout_orders WHERE gateway = ? AND order_id = ?`,
    [gateway, orderId]
  );
  return row || null;
}

export type ClaimResult = 'claimed' | 'duplicate';

/**
 * Reserva a ativação deste pagamento. Retorna 'duplicate' se já houve
 * ativação (claim existente ou, para pagamentos anteriores a esta tabela,
 * a referência legada gravada em empresas.stripe_subscription_id).
 * Se a ativação falhar depois do claim, chame releasePaymentClaim.
 */
export async function claimPaymentActivation(
  db: Database,
  opts: {
    gateway: string;
    paymentKey: string;
    empresaId: string;
    planoKey: string;
    amountCents: number;
    currency: string;
    legacyRefs?: string[];
  }
): Promise<ClaimResult> {
  await ensurePaymentGuardTables(db);
  const existing = await db.get(
    `SELECT payment_key FROM payment_activations WHERE gateway = ? AND payment_key = ?`,
    [opts.gateway, opts.paymentKey]
  );
  if (existing) return 'duplicate';

  for (const ref of opts.legacyRefs || []) {
    try {
      const legacy = await db.get(`SELECT id FROM empresas WHERE stripe_subscription_id = ?`, [ref]);
      if (legacy) {
        // Pagamento já ativou antes da tabela existir: grava o claim e não reativa.
        await insertClaim(db, opts).catch(() => undefined);
        return 'duplicate';
      }
    } catch {
      /* coluna ausente em bancos antigos — segue para o claim */
    }
  }

  try {
    await insertClaim(db, opts);
    return 'claimed';
  } catch (e) {
    // Corrida entre capture e webhook: quem perdeu o INSERT é duplicado.
    const raced = await db.get(
      `SELECT payment_key FROM payment_activations WHERE gateway = ? AND payment_key = ?`,
      [opts.gateway, opts.paymentKey]
    );
    if (raced) return 'duplicate';
    throw e;
  }
}

async function insertClaim(
  db: Database,
  opts: { gateway: string; paymentKey: string; empresaId: string; planoKey: string; amountCents: number; currency: string }
) {
  await db.run(
    `INSERT INTO payment_activations (gateway, payment_key, empresa_id, plano_key, amount_cents, currency, activated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [opts.gateway, opts.paymentKey, opts.empresaId, opts.planoKey, opts.amountCents, opts.currency, new Date().toISOString()]
  );
}

/** Desfaz o claim quando a ativação falhou, para o retry poder ativar. */
export async function releasePaymentClaim(db: Database, gateway: string, paymentKey: string) {
  try {
    await db.run(`DELETE FROM payment_activations WHERE gateway = ? AND payment_key = ?`, [gateway, paymentKey]);
  } catch {
    /* best-effort */
  }
}

/** Este pagamento já ativou (claim ou referência legada)? Usado no refund. */
export async function paymentWasActivated(
  db: Database,
  gateway: string,
  paymentKey: string,
  legacyRefs: string[] = []
): Promise<boolean> {
  await ensurePaymentGuardTables(db);
  const row = await db.get(
    `SELECT payment_key FROM payment_activations WHERE gateway = ? AND payment_key = ?`,
    [gateway, paymentKey]
  );
  if (row) return true;
  for (const ref of legacyRefs) {
    try {
      const legacy = await db.get(`SELECT id FROM empresas WHERE stripe_subscription_id = ?`, [ref]);
      if (legacy) return true;
    } catch {
      /* ok */
    }
  }
  return false;
}

export function amountToCents(amount: string | number | null | undefined): number | null {
  if (amount == null || amount === '') return null;
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100);
}

export type GatewayPaymentCheck =
  | { ok: true; plano: PlanoDef; amountCents: number }
  | { ok: false; error: string };

/**
 * Confere plano + valor + moeda vindos do gateway contra o esperado.
 * `expectedCents` (registro do servidor na criação) tem precedência sobre o
 * preço atual do plano, para mudança de preço no admin não rejeitar uma
 * ordem já criada/paga pelo valor antigo.
 */
export function checkGatewayPayment(opts: {
  planoKey: string | null | undefined;
  amount: string | number | null | undefined;
  currency?: string | null;
  expectedCents?: number | null;
  expectedCurrency?: string | null;
}): GatewayPaymentCheck {
  const plano = opts.planoKey ? resolvePlano(opts.planoKey) : null;
  if (!plano) return { ok: false, error: 'Plano do pagamento inválido ou ausente.' };
  const currency = String(opts.currency || opts.expectedCurrency || 'BRL').toUpperCase();
  const expectedCurrency = String(opts.expectedCurrency || 'BRL').toUpperCase();
  if (currency !== expectedCurrency) {
    return { ok: false, error: `Moeda do pagamento (${currency}) difere da esperada (${expectedCurrency}).` };
  }
  const amountCents = amountToCents(opts.amount);
  if (amountCents == null) return { ok: false, error: 'Valor do pagamento ausente ou inválido.' };
  const expected = opts.expectedCents != null && opts.expectedCents > 0 ? opts.expectedCents : plano.unitAmount;
  if (Math.abs(amountCents - expected) > 1) {
    return { ok: false, error: 'Valor pago difere do preço do plano.' };
  }
  return { ok: true, plano, amountCents };
}

/**
 * Assinatura do webhook MP: obrigatória em produção (header ausente ou
 * secret ausente = rejeitar) e sempre que o secret estiver configurado.
 * Só em dev sem secret o webhook segue aberto.
 */
export function mpWebhookSignatureRequired(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV === 'production') return true;
  return Boolean(env.MP_WEBHOOK_SECRET?.trim());
}

export type CheckoutAuthError = { status: 401 | 403; error: string } | null;

/**
 * A1: checkout para uma empresa exige sessão dela (ou admin).
 * Sem empresa_id é checkout público (página de planos) e segue aberto.
 * Não exige assinatura ativa: renovação de empresa expirada é legítima.
 */
export function checkoutEmpresaAuthError(
  empresaId: string | null | undefined,
  payload: { empresa_id?: string; role?: string; scope?: string } | null,
  tokenPresent: boolean
): CheckoutAuthError {
  if (!empresaId) return null;
  if (!tokenPresent || !payload) {
    return { status: 401, error: 'Faça login para assinar ou renovar o plano desta empresa.' };
  }
  // Token escopado de renovação (scope='billing'): só checkout da
  // própria empresa. Nunca vale como admin nem para outra empresa.
  if (payload.scope === 'billing') {
    if (payload.empresa_id !== empresaId) {
      return { status: 403, error: 'Sem permissão para assinar em nome desta empresa.' };
    }
    return null;
  }
  if (payload.scope) {
    return { status: 403, error: 'Token sem escopo de checkout.' };
  }
  const isAdmin = payload.empresa_id === 'admin' || payload.role === 'admin';
  if (!isAdmin && payload.empresa_id !== empresaId) {
    return { status: 403, error: 'Sem permissão para assinar em nome desta empresa.' };
  }
  return null;
}

/**
 * A3: IP do cliente via req.ip do Express (trust proxy = 1 resolve o
 * X-Forwarded-For confiável). Nunca a primeira entrada do header cru,
 * que é controlada pelo cliente.
 */
export function resolveClientIp(req: {
  ip?: string;
  socket?: { remoteAddress?: string } | null;
}): string {
  return String(req.ip || req.socket?.remoteAddress || '').trim();
}
