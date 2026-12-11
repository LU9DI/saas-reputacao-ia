/**
 * Guardas dos achados ALTOS de pagamento (auditoria 2026-12-11, 2ª passada):
 * capture PayPal PENDING mascarado, Stripe ativando sem pagamento/valor,
 * checkout público órfão e webhook MP com id divergente do assinado.
 *
 * Funções puras (sem rede/DB) para teste de regressão direto. As rotas
 * aplicam a decisão; nenhum caminho aqui ativa plano por si só.
 */
import { resolvePlano } from '../stripeBilling.js';

/* ------------------------------------------------------------------ */
/* 1. PayPal: quem manda é o status do CAPTURE, não o da ordem.        */
/* ------------------------------------------------------------------ */

export type PayPalCaptureSummary = {
  /** Status efetivo para ativação: o do capture (PENDING se não há capture). */
  status: string;
  orderStatus: string | null;
  captureStatus: string | null;
  captureId?: string;
  amount?: string;
  currency?: string | null;
  customId?: string | null;
  invoiceId?: string | null;
  orderId: string;
  /** true quando ainda não liquidou: não ativar, não gravar claim. */
  pending: boolean;
};

/**
 * Resume a resposta de capture/GET order do PayPal.
 * A ordem pode estar COMPLETED com o capture PENDING (liquidação
 * pendente/eCheck): ativar pelo status da ordem libera plano antes do
 * dinheiro cair. Sem capture, também não há o que ativar.
 */
export function summarizePayPalCapture(data: any, fallbackOrderId: string): PayPalCaptureSummary {
  const unit = data?.purchase_units?.[0];
  const cap = unit?.payments?.captures?.[0];
  const captureStatus = cap?.status ? String(cap.status).toUpperCase() : null;
  const orderStatus = data?.status ? String(data.status).toUpperCase() : null;
  const status = captureStatus || 'PENDING';
  return {
    status,
    orderStatus,
    captureStatus,
    captureId: cap?.id,
    amount: cap?.amount?.value,
    currency: cap?.amount?.currency_code || unit?.amount?.currency_code || null,
    customId: unit?.custom_id || null,
    invoiceId: unit?.invoice_id || null,
    orderId: data?.id || fallbackOrderId,
    pending: status !== 'COMPLETED',
  };
}

/* ------------------------------------------------------------------ */
/* 4. Checkout órfão: sem empresa_id não cria cobrança que ativa plano */
/* ------------------------------------------------------------------ */

export type CheckoutEmpresaRequiredError = { status: 401; error: string; code: string } | null;

/**
 * Fail-closed: checkout que ativa plano exige empresa_id (e, pelo
 * checkoutEmpresaAuthError, sessão da própria empresa/admin ou token
 * billing de renovação). Sem empresa, o pagamento era capturado sem
 * ativar ninguém e sem vínculo pagamento→conta. Planos públicos
 * informativos (GET /api/planos) não são afetados.
 */
export function checkoutEmpresaRequiredError(
  empresaId: string | null | undefined
): CheckoutEmpresaRequiredError {
  if (empresaId && String(empresaId).trim()) return null;
  return {
    status: 401,
    code: 'EMPRESA_ID_REQUIRED',
    error:
      'Faça login ou crie sua conta (trial) antes de assinar: o checkout precisa estar vinculado à sua empresa para ativar o plano.',
  };
}

/* ------------------------------------------------------------------ */
/* Extra: webhook MP — id processado tem de ser o id assinado.         */
/* ------------------------------------------------------------------ */

/**
 * A assinatura MP cobre `data.id`. Se a query trouxer outro `id`
 * (qid), processar o qid é replay com id trocado: rejeitar.
 * Retorna o id a processar (sempre o assinado) ou null se divergir.
 */
export function mpWebhookProcessableId(opts: {
  signedDataId: string | null | undefined;
  queryId: string | null | undefined;
}): string | null {
  const signed = String(opts.signedDataId || '').trim();
  const qid = String(opts.queryId || '').trim();
  if (signed && qid && signed !== qid) return null;
  return signed || qid || null;
}

/* ------------------------------------------------------------------ */
/* Extra: transparente MP — `authorized` não é `approved`, e o valor   */
/* conferido é o do pagamento remoto, não o que nós mesmos gravamos.   */
/* ------------------------------------------------------------------ */

export function mpTransparentePodeAtivar(opts: {
  remoteStatus: string | null | undefined;
  remoteAmount: string | number | null | undefined;
  remoteCurrency?: string | null;
  expectedAmountReais: number;
}): { ok: true } | { ok: false; reason: string } {
  if (String(opts.remoteStatus || '') !== 'approved') {
    return { ok: false, reason: `status=${opts.remoteStatus || 'ausente'} (authorized/pending não ativa)` };
  }
  const amount = Number(opts.remoteAmount);
  if (!Number.isFinite(amount) || Math.abs(Math.round(amount * 100) - Math.round(opts.expectedAmountReais * 100)) > 1) {
    return { ok: false, reason: 'valor remoto difere do preço do plano' };
  }
  if (String(opts.remoteCurrency || 'BRL').toUpperCase() !== 'BRL') {
    return { ok: false, reason: 'moeda remota difere de BRL' };
  }
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* 2. Stripe: só ativa com pagamento confirmado, valor/moeda/plano/    */
/*    empresa conferidos e sem ressuscitar cancelamento.               */
/* ------------------------------------------------------------------ */

export type StripeEmpresaAtual = {
  status?: string | null;
  expira_em?: string | null;
  cancel_at_period_end?: number | boolean | null;
} | null;

export type StripeActivationDecision =
  | { action: 'activate'; planDb: string; planoKey: string; periodEnd: string | null }
  | { action: 'ignore'; reason: string };

function fromUnix(sec: unknown): string | null {
  const n = Number(sec);
  return Number.isFinite(n) && n > 0 ? new Date(n * 1000).toISOString() : null;
}

function metaCandidates(obj: any): { empresaIds: string[]; planoKeys: string[] } {
  const metas = [
    obj?.metadata,
    obj?.subscription_details?.metadata,
    obj?.lines?.data?.[0]?.metadata,
    obj?.items?.data?.[0]?.metadata,
  ].filter(Boolean);
  const empresaIds = metas.map((m: any) => m?.empresa_id).filter(Boolean).map(String);
  if (obj?.client_reference_id) empresaIds.push(String(obj.client_reference_id));
  const planoKeys = metas
    .flatMap((m: any) => [m?.plano, m?.plan_db])
    .filter(Boolean)
    .map(String);
  return { empresaIds, planoKeys };
}

/** Fim do período pago, por tipo de objeto (invoice usa lines.period). */
export function stripePeriodEnd(obj: any): string | null {
  return (
    fromUnix(obj?.current_period_end) ||
    fromUnix(obj?.items?.data?.[0]?.current_period_end) ||
    fromUnix(obj?.lines?.data?.[0]?.period?.end) ||
    fromUnix(obj?.period_end) ||
    null
  );
}

/**
 * Decide se um evento Stripe pode ativar plano.
 *
 * - customer.subscription.created/updated: só `status=active` (incomplete,
 *   past_due, unpaid, canceled etc. não ativam) e preço do item confere
 *   com o plano (unit_amount/currency/quantity).
 * - invoice.paid: `status=paid`, amount_paid e currency conferem com o
 *   plano; período vem de lines.period.end.
 * - checkout.session.completed: payment_status paid (ou
 *   no_payment_required, ex. cupom 100%) e amount_total confere.
 * - Sem plano resolvível nos metadados: não ativa (sem fallback 'pro';
 *   o #284 trata o mesmo ponto via claim/idempotência — aqui é a
 *   conferência de pagamento/valor, complementar).
 * - Empresa alegada nos metadados divergente da resolvida: não ativa.
 * - Fora de ordem: se a empresa já cancelou (cancel_at_period_end) ou
 *   está bloqueada e o período do evento não passa do expira_em atual,
 *   é o mesmo ciclo já encerrado — não ressuscita. Ciclo novo pago
 *   (periodEnd posterior) ativa normalmente.
 * - periodEnd no passado: evento velho, não ativa.
 *
 * Impacto conhecido: desconto/cupom parcial faz amount < preço do plano
 * e a ativação é recusada (fail-closed); cupom de 100% passa por
 * no_payment_required/amount_paid=0 apenas no checkout. Revisar se
 * promoções parciais forem ligadas no Stripe.
 */
export function stripeActivationDecision(opts: {
  type: string;
  obj: any;
  empresaId: string | null;
  empresaAtual?: StripeEmpresaAtual;
  nowMs?: number;
}): StripeActivationDecision {
  const { type, obj } = opts;
  const now = opts.nowMs ?? Date.now();
  if (!opts.empresaId) return { action: 'ignore', reason: 'no_empresa' };

  const { empresaIds, planoKeys } = metaCandidates(obj);
  if (empresaIds.length && !empresaIds.includes(opts.empresaId)) {
    return { action: 'ignore', reason: 'empresa_divergente' };
  }

  let plano = null as ReturnType<typeof resolvePlano>;
  for (const key of planoKeys) {
    plano = resolvePlano(key);
    if (plano) break;
  }
  if (!plano) return { action: 'ignore', reason: 'no_plan' };

  const periodEnd = stripePeriodEnd(obj);

  if (type === 'customer.subscription.created' || type === 'customer.subscription.updated') {
    if (String(obj?.status || '') !== 'active') {
      return { action: 'ignore', reason: `subscription_status=${obj?.status || 'ausente'}` };
    }
    const item = obj?.items?.data?.[0];
    const price = item?.price;
    if (!price || price.unit_amount == null) {
      return { action: 'ignore', reason: 'subscription_sem_preco' };
    }
    if (Number(price.unit_amount) !== plano.unitAmount) {
      return { action: 'ignore', reason: 'subscription_valor_divergente' };
    }
    if (String(price.currency || '').toLowerCase() !== 'brl') {
      return { action: 'ignore', reason: 'subscription_moeda_divergente' };
    }
    if (item?.quantity != null && Number(item.quantity) !== 1) {
      return { action: 'ignore', reason: 'subscription_quantidade_divergente' };
    }
  } else if (type === 'invoice.paid') {
    if (String(obj?.status || '') !== 'paid') {
      return { action: 'ignore', reason: `invoice_status=${obj?.status || 'ausente'}` };
    }
    if (Number(obj?.amount_paid) !== plano.unitAmount) {
      return { action: 'ignore', reason: 'invoice_valor_divergente' };
    }
    if (String(obj?.currency || '').toLowerCase() !== 'brl') {
      return { action: 'ignore', reason: 'invoice_moeda_divergente' };
    }
  } else if (type === 'checkout.session.completed') {
    const paymentStatus = String(obj?.payment_status || '');
    if (paymentStatus !== 'paid' && paymentStatus !== 'no_payment_required') {
      return { action: 'ignore', reason: `checkout_payment_status=${paymentStatus || 'ausente'}` };
    }
    if (String(obj?.currency || 'brl').toLowerCase() !== 'brl') {
      return { action: 'ignore', reason: 'checkout_moeda_divergente' };
    }
    if (paymentStatus === 'paid' && Number(obj?.amount_total) !== plano.unitAmount) {
      return { action: 'ignore', reason: 'checkout_valor_divergente' };
    }
  } else {
    return { action: 'ignore', reason: 'tipo_sem_ativacao' };
  }

  if (periodEnd && new Date(periodEnd).getTime() <= now) {
    return { action: 'ignore', reason: 'periodo_expirado' };
  }

  const atual = opts.empresaAtual;
  if (atual && periodEnd) {
    const cancelado =
      Number(atual.cancel_at_period_end) === 1 || String(atual.status || '') === 'bloqueado';
    const expiraAtual = atual.expira_em ? new Date(atual.expira_em).getTime() : null;
    if (cancelado && expiraAtual != null && !Number.isNaN(expiraAtual)) {
      // Mesmo ciclo (tolerância de 1 dia p/ fuso/renovação no limite):
      // evento fora de ordem não desfaz cancelamento/bloqueio.
      if (new Date(periodEnd).getTime() <= expiraAtual + 24 * 60 * 60 * 1000) {
        return { action: 'ignore', reason: 'ciclo_cancelado_fora_de_ordem' };
      }
    }
  }

  // checkout.session não traz período: deriva do intervalo do plano
  // (anual não pode virar 30 dias).
  const effectivePeriodEnd =
    periodEnd ||
    new Date(now + (plano.interval === 'year' ? 365 : 30) * 24 * 60 * 60 * 1000).toISOString();
  return { action: 'activate', planDb: plano.planDb, planoKey: plano.key, periodEnd: effectivePeriodEnd };
}
