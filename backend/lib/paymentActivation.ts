/**
 * Ativação guardada de plano a partir de pagamento confirmado no gateway.
 * Único caminho de ativação PayPal/MP: valida valor/moeda/plano (C1/C2),
 * claim de idempotência por pagamento e só então ativa. Usado pelas rotas
 * de capture/webhook/process-payment e pelos retry handlers.
 */
import type { Database } from 'sqlite';
import { activatePlan, blockEmpresa } from '../services/billingService.js';
import {
  checkGatewayPayment,
  claimPaymentActivation,
  completePaymentClaim,
  releasePaymentClaim,
  getCheckoutOrder,
  getPaymentActivation,
  paymentWasActivated,
} from './paymentGuard.js';
import {
  captureIdFromPayPalRefundResource,
  getPayPalRefundCaptureId,
  parseCustomId,
  paypalConfigured,
} from './paypal.js';

export type GuardedActivation = { duplicate: boolean; plan?: string; expira_em?: string };

function validationError(message: string): Error & { status: number } {
  const err = new Error(message) as Error & { status: number };
  err.status = 400;
  return err;
}

/**
 * Expiração de uma renovação paga: soma os dias do plano ao saldo vigente.
 * Renovar antecipado não perde os dias restantes (base = max(agora,
 * expira_em atual)); empresa expirada renova a partir de agora.
 */
export function computeRenewalExpiry(
  currentExpiraEm: string | null | undefined,
  days: number,
  now: Date = new Date()
): string {
  const current = currentExpiraEm ? new Date(currentExpiraEm).getTime() : NaN;
  const base = Number.isFinite(current) ? Math.max(now.getTime(), current) : now.getTime();
  return new Date(base + days * 24 * 60 * 60 * 1000).toISOString();
}

async function activateGuarded(
  db: Database,
  opts: {
    gateway: string;
    paymentKey: string;
    empresaId: string;
    planoKey: string | null;
    amount?: string | number | null;
    currency?: string | null;
    expectedCents?: number | null;
    expectedCurrency?: string | null;
    legacyRefs: string[];
    subscriptionRef: string;
    paymentGatewayDb: string;
    mpPreapprovalId?: string | null;
  }
): Promise<GuardedActivation> {
  const check = checkGatewayPayment({
    planoKey: opts.planoKey,
    amount: opts.amount,
    currency: opts.currency,
    expectedCents: opts.expectedCents ?? null,
    expectedCurrency: opts.expectedCurrency ?? 'BRL',
  });
  if (!check.ok) throw validationError(check.error);
  if (!opts.paymentKey) throw validationError('Pagamento sem identificador.');

  // Empresa precisa existir ANTES do claim: ativar para empresa
  // inexistente não pode virar claim órfão que bloqueia o retry.
  const empresa = await db.get(`SELECT id, expira_em FROM empresas WHERE id = ?`, [opts.empresaId]);
  if (!empresa) {
    if (await paymentWasActivated(db, opts.gateway, opts.paymentKey, opts.legacyRefs)) {
      return { duplicate: true };
    }
    throw validationError('Empresa do pagamento não encontrada.');
  }

  const days = check.plano.interval === 'year' ? 365 : 30;
  const intendedExpiraEm = computeRenewalExpiry(empresa.expira_em, days);
  const claim = await claimPaymentActivation(db, {
    gateway: opts.gateway,
    paymentKey: opts.paymentKey,
    empresaId: opts.empresaId,
    planoKey: check.plano.key,
    amountCents: check.amountCents,
    currency: String(opts.currency || opts.expectedCurrency || 'BRL').toUpperCase(),
    intendedExpiraEm,
    legacyRefs: opts.legacyRefs,
  });
  if (claim.state === 'duplicate') return { duplicate: true };
  if (claim.state === 'in_progress') {
    // Outra tentativa detém o lease (ou crash recente): erro retryável,
    // sem status 400, para webhook/capture enfileirarem retry. Vencido o
    // lease, o retry retoma o claim órfão e ativa.
    throw new Error('Ativação deste pagamento já está em andamento; retry necessário.');
  }
  // Em retomada de órfão vale a expiração gravada no claim original:
  // reaplicar o mesmo valor nunca estende duas vezes.
  const expiraEm = claim.intendedExpiraEm || intendedExpiraEm;

  try {
    await activatePlan(db, opts.empresaId, check.plano.planDb, null, opts.subscriptionRef, expiraEm);
    try {
      await db.run(`UPDATE empresas SET payment_gateway = ?, billing_cycle = ? WHERE id = ?`, [
        opts.paymentGatewayDb,
        check.plano.interval === 'year' ? 'year' : 'month',
        opts.empresaId,
      ]);
    } catch {
      try {
        await db.run(`UPDATE empresas SET payment_gateway = ? WHERE id = ?`, [
          opts.paymentGatewayDb,
          opts.empresaId,
        ]);
      } catch {
        /* colunas opcionais */
      }
    }
    if (opts.mpPreapprovalId) {
      try {
        await db.run(`UPDATE empresas SET mp_preapproval_id = ? WHERE id = ?`, [
          opts.mpPreapprovalId,
          opts.empresaId,
        ]);
      } catch {
        /* ok */
      }
    }
  } catch (e) {
    // Se a ativação commitou parcialmente (expira_em pretendido já gravado)
    // e algo posterior falhou, liberar o claim faria o retry estender de
    // novo: nesse caso conclui o claim e reporta sucesso.
    try {
      const after = await db.get(`SELECT status, expira_em FROM empresas WHERE id = ?`, [
        opts.empresaId,
      ]);
      const applied =
        after?.status === 'ativo' &&
        after?.expira_em &&
        new Date(after.expira_em).getTime() === new Date(expiraEm).getTime();
      if (applied) {
        await completePaymentClaim(db, opts.gateway, opts.paymentKey);
        return { duplicate: false, plan: check.plano.planDb, expira_em: expiraEm };
      }
    } catch {
      /* segue para liberar */
    }
    await releasePaymentClaim(db, opts.gateway, opts.paymentKey);
    throw e;
  }

  // Ativação commitada: concluir o claim. Se isto falhar, NÃO liberar —
  // o lease vence e o retry reaplica a mesma expiração pretendida.
  await completePaymentClaim(db, opts.gateway, opts.paymentKey);
  return { duplicate: false, plan: check.plano.planDb, expira_em: expiraEm };
}

export type PayPalRefundResult = {
  action: 'block_refund' | 'refund_not_activated' | 'refund_no_empresa';
  empresaId: string | null;
  captureId: string | null;
};

/**
 * Refund/reversal PayPal: `resource.id` é o id do REFUND, não do capture
 * que ativou. Resolve o capture original pelos links (rel `up`) e, se
 * preciso, consultando o refund na API; só bloqueia a empresa que aquele
 * capture ativou de fato (claim concluído/legado).
 */
export async function handlePayPalRefund(
  db: Database,
  resource: any,
  opts: { fetchCaptureId?: (refundId: string) => Promise<string | null> } = {}
): Promise<PayPalRefundResult> {
  let captureId = captureIdFromPayPalRefundResource(resource);
  if (!captureId && resource?.id) {
    const fetchCaptureId =
      opts.fetchCaptureId || (paypalConfigured() ? getPayPalRefundCaptureId : null);
    if (fetchCaptureId) {
      try {
        captureId = await fetchCaptureId(String(resource.id));
      } catch (e: any) {
        console.warn('[paypal refund] consulta do refund falhou:', e?.message || e);
      }
    }
  }
  // PAYMENT.CAPTURE.REVERSED pode trazer o próprio capture como resource:
  // só aceita resource.id como capture se ele casa com uma ativação real.
  if (
    !captureId &&
    resource?.id &&
    (await paymentWasActivated(db, 'paypal', String(resource.id), [`paypal:${resource.id}`]))
  ) {
    captureId = String(resource.id);
  }

  const parsed = parseCustomId(resource?.custom_id || null);
  let empresaId: string | null = parsed.empresaId;
  let activated = false;
  if (captureId) {
    const claim = await getPaymentActivation(db, 'paypal', captureId);
    activated = await paymentWasActivated(db, 'paypal', captureId, [`paypal:${captureId}`]);
    if (claim?.empresa_id) {
      // A empresa do claim é quem o capture ativou; custom_id divergente
      // não bloqueia outra empresa.
      empresaId = claim.empresa_id;
    } else if (!empresaId) {
      const row = await db.get(`SELECT id FROM empresas WHERE stripe_subscription_id = ?`, [
        `paypal:${captureId}`,
      ]);
      if (row) empresaId = row.id;
    }
  }

  if (empresaId && captureId && activated) {
    await blockEmpresa(db, empresaId, { notify: true, tipo: 'assinatura' });
    return { action: 'block_refund', empresaId, captureId };
  }
  if (empresaId) return { action: 'refund_not_activated', empresaId, captureId };
  return { action: 'refund_no_empresa', empresaId: null, captureId };
}

/** C1: capture PayPal (capture-order, webhook ou retry). */
export async function activatePayPalCapture(
  db: Database,
  opts: {
    empresaId: string;
    planoKey: string | null;
    amount?: string | null;
    currency?: string | null;
    captureId?: string | null;
    orderId?: string | null;
  }
): Promise<GuardedActivation> {
  const recorded = opts.orderId ? await getCheckoutOrder(db, 'paypal', opts.orderId) : null;
  const paymentKey = String(opts.captureId || opts.orderId || '');
  return activateGuarded(db, {
    gateway: 'paypal',
    paymentKey,
    empresaId: recorded?.empresa_id || opts.empresaId,
    planoKey: recorded?.plano_key || opts.planoKey,
    amount: opts.amount,
    currency: opts.currency,
    expectedCents: recorded?.amount_cents ?? null,
    expectedCurrency: recorded?.currency ?? 'BRL',
    legacyRefs: [
      ...(paymentKey ? [`paypal:${paymentKey}`] : []),
      ...(opts.orderId ? [`paypal:${opts.orderId}`] : []),
    ],
    subscriptionRef: `paypal:${paymentKey}`,
    paymentGatewayDb: 'paypal',
  });
}

/** Valor esperado registrado pelo servidor na criação do Pix (se houver). */
async function pixExpected(
  db: Database,
  paymentId: string
): Promise<{ amountCents: number | null; empresaId: string | null; planoKey: string | null }> {
  try {
    const row = await db.get(
      `SELECT empresa_id, plano_key, amount FROM pix_payments WHERE id = ?`,
      [paymentId]
    );
    if (!row) return { amountCents: null, empresaId: null, planoKey: null };
    const amount = Number(row.amount);
    return {
      amountCents: Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) : null,
      empresaId: row.empresa_id || null,
      planoKey: row.plano_key || null,
    };
  } catch {
    return { amountCents: null, empresaId: null, planoKey: null };
  }
}

/** C2: pagamento MP aprovado (webhook, process-payment ou retry). */
export async function activateMpPayment(
  db: Database,
  opts: {
    empresaId: string;
    planoKey: string | null;
    paymentId: string;
    amount?: string | number | null;
    currency?: string | null;
  }
): Promise<GuardedActivation> {
  const recorded = await pixExpected(db, opts.paymentId);
  // Registro do servidor na criação manda sobre metadata do gateway.
  if (recorded.empresaId && recorded.empresaId !== opts.empresaId) {
    throw validationError('Empresa do pagamento difere da registrada na criação.');
  }
  return activateGuarded(db, {
    gateway: 'mercadopago',
    paymentKey: String(opts.paymentId),
    empresaId: recorded.empresaId || opts.empresaId,
    planoKey: recorded.planoKey || opts.planoKey,
    amount: opts.amount,
    currency: opts.currency || 'BRL',
    expectedCents: recorded.amountCents,
    expectedCurrency: 'BRL',
    legacyRefs: [`mp_pix:${opts.paymentId}`],
    subscriptionRef: `mp_pix:${opts.paymentId}`,
    paymentGatewayDb: 'mercadopago',
  });
}

/** Assinatura recorrente MP autorizada (retry de preapproval): uma vez só. */
export async function activateMpPreapproval(
  db: Database,
  opts: {
    empresaId: string;
    planoKey: string | null;
    preapprovalId: string;
    amount?: string | number | null;
    currency?: string | null;
  }
): Promise<GuardedActivation> {
  return activateGuarded(db, {
    gateway: 'mercadopago',
    paymentKey: `preapproval:${opts.preapprovalId}`,
    empresaId: opts.empresaId,
    planoKey: opts.planoKey,
    amount: opts.amount,
    currency: opts.currency || 'BRL',
    expectedCurrency: 'BRL',
    legacyRefs: [`mp_preapproval:${opts.preapprovalId}`],
    subscriptionRef: `mp_preapproval:${opts.preapprovalId}`,
    paymentGatewayDb: 'mercadopago',
    mpPreapprovalId: opts.preapprovalId,
  });
}
