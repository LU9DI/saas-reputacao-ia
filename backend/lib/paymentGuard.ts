/**
 * Guardas compartilhadas de checkout/webhook (C1 PayPal, C2 Mercado Pago, A1).
 *
 * Regras:
 * - Plano/empresa/valor vêm do gateway ou do registro criado pelo servidor,
 *   nunca do body de capture/webhook.
 * - Cada pagamento (capture PayPal / payment MP) ativa no máximo uma vez:
 *   o claim em `payment_activations` nasce `in_progress` com lease e com a
 *   expiração pretendida gravada ANTES de ativar; só vira `completed` após
 *   a ativação. Replay de claim concluído não reativa nem estende. Crash
 *   na janela claim→commit deixa claim órfão `in_progress`: vencido o
 *   lease, o retry retoma o MESMO claim (CAS) e reaplica a MESMA
 *   expiração pretendida — ativa uma vez, sem estender duas. Claims
 *   legados (status NULL, anteriores a esta coluna) são tratados como
 *   concluídos: sem prova do contrário, nunca reativam.
 * - Checkout com `empresa_id` exige sessão da própria empresa (mesma regra
 *   do Stripe), sem exigir assinatura ativa — empresa expirada precisa
 *   conseguir renovar. Sem `empresa_id`, o checkout público segue aberto.
 */
import type { Database } from 'sqlite';
import { resolvePlano, type PlanoDef } from '../stripeBilling.js';

export const PAYMENT_CLAIM_LEASE_MS = 5 * 60 * 1000;

async function ensureColumns(db: Database, table: string, columns: Record<string, string>) {
  let cols: string[] = [];
  try {
    cols = (await db.all(`PRAGMA table_info(${table})`)).map((c: any) => c.name);
  } catch {
    return;
  }
  if (!cols.length) return; // tabela ainda não existe neste banco
  for (const [name, def] of Object.entries(columns)) {
    if (!cols.includes(name)) {
      try {
        await db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${def}`);
      } catch {
        /* corrida de migração: outra instância já adicionou */
      }
    }
  }
}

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
      status TEXT,
      lease_expires_at TEXT,
      intended_expira_em TEXT,
      completed_at TEXT,
      PRIMARY KEY (gateway, payment_key)
    );
  `);
  await ensureColumns(db, 'payment_activations', {
    status: 'TEXT',
    lease_expires_at: 'TEXT',
    intended_expira_em: 'TEXT',
    completed_at: 'TEXT',
  });
  // billing_cycle/payment_gateway precisam existir também em banco novo,
  // senão a ativação anual é reportada como mensal (só reporting).
  await ensureColumns(db, 'empresas', {
    payment_gateway: 'TEXT',
    billing_cycle: 'TEXT',
    mp_preapproval_id: 'TEXT',
  });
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

export type ClaimResult = {
  state: 'claimed' | 'duplicate' | 'in_progress';
  /** Expiração a aplicar (a gravada no claim, em retomada de órfão). */
  intendedExpiraEm: string | null;
  reclaimed: boolean;
};

type ClaimOpts = {
  gateway: string;
  paymentKey: string;
  empresaId: string;
  planoKey: string;
  amountCents: number;
  currency: string;
  intendedExpiraEm?: string | null;
  legacyRefs?: string[];
  now?: Date;
};

async function getClaimRow(db: Database, gateway: string, paymentKey: string) {
  return db.get(
    `SELECT gateway, payment_key, empresa_id, plano_key, status, lease_expires_at, intended_expira_em
       FROM payment_activations WHERE gateway = ? AND payment_key = ?`,
    [gateway, paymentKey]
  );
}

/** Linha do claim (empresa/plano/status), ou null. Usado no refund. */
export async function getPaymentActivation(db: Database, gateway: string, paymentKey: string) {
  await ensurePaymentGuardTables(db);
  return (await getClaimRow(db, gateway, paymentKey)) || null;
}

async function evaluateExistingClaim(
  db: Database,
  existing: any,
  opts: ClaimOpts,
  now: Date
): Promise<ClaimResult> {
  const intended = existing.intended_expira_em || opts.intendedExpiraEm || null;
  // Claim de outra empresa/plano para o mesmo pagamento: nunca ativar a
  // empresa errada a partir de um retry divergente.
  if (
    (existing.empresa_id && existing.empresa_id !== opts.empresaId) ||
    (existing.plano_key && existing.plano_key !== opts.planoKey)
  ) {
    return { state: 'duplicate', intendedExpiraEm: intended, reclaimed: false };
  }
  if (existing.status !== 'in_progress') {
    // 'completed' ou legado (NULL): já ativou — replay não estende.
    return { state: 'duplicate', intendedExpiraEm: intended, reclaimed: false };
  }
  const lease = existing.lease_expires_at ? new Date(existing.lease_expires_at).getTime() : NaN;
  if (Number.isFinite(lease) && lease > now.getTime()) {
    return { state: 'in_progress', intendedExpiraEm: intended, reclaimed: false };
  }
  // Órfão pós-crash (lease vencido/ausente): retoma via CAS para dois
  // retries simultâneos não ativarem em paralelo. A expiração pretendida
  // original é preservada (COALESCE), logo reaplicar não estende de novo
  // mesmo se o crash foi depois do commit da ativação.
  const newLease = new Date(now.getTime() + PAYMENT_CLAIM_LEASE_MS).toISOString();
  const r: any = await db.run(
    `UPDATE payment_activations
        SET lease_expires_at = ?, intended_expira_em = COALESCE(intended_expira_em, ?)
      WHERE gateway = ? AND payment_key = ? AND status = 'in_progress'
        AND (lease_expires_at IS NULL OR lease_expires_at <= ?)`,
    [newLease, opts.intendedExpiraEm || null, opts.gateway, opts.paymentKey, now.toISOString()]
  );
  if (r?.changes === 1) {
    return { state: 'claimed', intendedExpiraEm: intended, reclaimed: true };
  }
  if (r?.changes === 0) {
    return { state: 'in_progress', intendedExpiraEm: intended, reclaimed: false };
  }
  // Adapter sem rowcount (fakes antigos): assume retomada.
  return { state: 'claimed', intendedExpiraEm: intended, reclaimed: true };
}

/**
 * Reserva a ativação deste pagamento como `in_progress` com lease.
 * 'duplicate' = já ativou (claim concluído/legado ou referência legada).
 * 'in_progress' = outra tentativa detém o lease; o chamador deve falhar
 * de forma retryável, nunca tratar como concluído.
 * Após ativar, chame completePaymentClaim; se a ativação falhar antes de
 * qualquer commit, releasePaymentClaim libera para o retry.
 */
export async function claimPaymentActivation(db: Database, opts: ClaimOpts): Promise<ClaimResult> {
  await ensurePaymentGuardTables(db);
  const now = opts.now || new Date();
  const existing = await getClaimRow(db, opts.gateway, opts.paymentKey);
  if (existing) return evaluateExistingClaim(db, existing, opts, now);

  for (const ref of opts.legacyRefs || []) {
    try {
      const legacy = await db.get(`SELECT id FROM empresas WHERE stripe_subscription_id = ?`, [ref]);
      if (legacy) {
        // Pagamento já ativou antes da tabela existir: grava concluído.
        await insertClaim(db, opts, 'completed', now).catch(() => undefined);
        return { state: 'duplicate', intendedExpiraEm: opts.intendedExpiraEm || null, reclaimed: false };
      }
    } catch {
      /* coluna ausente em bancos antigos — segue para o claim */
    }
  }

  try {
    await insertClaim(db, opts, 'in_progress', now);
    return { state: 'claimed', intendedExpiraEm: opts.intendedExpiraEm || null, reclaimed: false };
  } catch (e) {
    // Corrida entre capture e webhook: quem perdeu o INSERT avalia a linha.
    const raced = await getClaimRow(db, opts.gateway, opts.paymentKey);
    if (raced) return evaluateExistingClaim(db, raced, opts, now);
    throw e;
  }
}

async function insertClaim(db: Database, opts: ClaimOpts, status: 'in_progress' | 'completed', now: Date) {
  await db.run(
    `INSERT INTO payment_activations
       (gateway, payment_key, empresa_id, plano_key, amount_cents, currency, activated_at,
        status, lease_expires_at, intended_expira_em, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      opts.gateway,
      opts.paymentKey,
      opts.empresaId,
      opts.planoKey,
      opts.amountCents,
      opts.currency,
      now.toISOString(),
      status,
      status === 'in_progress' ? new Date(now.getTime() + PAYMENT_CLAIM_LEASE_MS).toISOString() : null,
      opts.intendedExpiraEm || null,
      status === 'completed' ? now.toISOString() : null,
    ]
  );
}

/** Marca o claim como concluído após a ativação commitada. */
export async function completePaymentClaim(db: Database, gateway: string, paymentKey: string) {
  const r: any = await db.run(
    `UPDATE payment_activations
        SET status = 'completed', completed_at = ?, lease_expires_at = NULL
      WHERE gateway = ? AND payment_key = ? AND status = 'in_progress'`,
    [new Date().toISOString(), gateway, paymentKey]
  );
  if (r?.changes === 0) {
    throw new Error(`claim de ativação não encontrado para concluir (${gateway})`);
  }
}

/**
 * Desfaz o claim quando a ativação falhou ANTES de commitar. Nunca chamar
 * depois de ativar: apagar o claim permitiria estender de novo; nesse
 * caso o lease vence e o retry reaplica a mesma expiração pretendida.
 */
export async function releasePaymentClaim(db: Database, gateway: string, paymentKey: string) {
  try {
    await db.run(
      `DELETE FROM payment_activations WHERE gateway = ? AND payment_key = ? AND status = 'in_progress'`,
      [gateway, paymentKey]
    );
  } catch {
    /* best-effort */
  }
}

/**
 * Este pagamento já ativou de fato (claim concluído/legado ou referência
 * legada)? Claim `in_progress` ainda não ativou — usado no refund para só
 * bloquear quem foi ativado por aquele pagamento.
 */
export async function paymentWasActivated(
  db: Database,
  gateway: string,
  paymentKey: string,
  legacyRefs: string[] = []
): Promise<boolean> {
  await ensurePaymentGuardTables(db);
  const row = await getClaimRow(db, gateway, paymentKey);
  if (row) return row.status !== 'in_progress';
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
