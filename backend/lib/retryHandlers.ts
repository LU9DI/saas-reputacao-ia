/**
 * Handlers registrados na fila de retry.
 */
import { registerRetryHandler } from './retryQueue.js';
import { getDb } from './db.js';
import {
  capturePayPalOrder,
  parseCustomId,
  parsePlanoFromInvoiceId,
  getPayPalOrderSummary,
} from './paypal.js';
import {
  getPayment,
  getPreapproval,
  parseExternalRef,
  mpConfigured,
} from './mercadopago.js';
import { blockEmpresa } from '../services/billingService.js';
import { enviarEmail } from './mailer.js';
import { logWebhookEvent } from './opsLog.js';
import {
  activateMpPaymentOnce,
  activatePayPalCaptureOnce,
  recordedPayPalOrder,
} from './paymentActivation.js';

export function registerAllRetryHandlers() {
  registerRetryHandler('paypal_webhook', async (payload) => {
    const eventType = String(payload.event_type || '');
    const resource = payload.resource || {};

    if (eventType === 'PAYMENT.CAPTURE.COMPLETED') {
      let customId = resource.custom_id || null;
      let orderId = resource.supplementary_data?.related_ids?.order_id || null;
      let invoiceId = resource.invoice_id || null;
      const captureId = resource.id || null;

      if (orderId && (!customId || !invoiceId)) {
        const order = await getPayPalOrderSummary(String(orderId));
        customId = customId || order.customId;
        invoiceId = invoiceId || order.invoiceId;
      }

      const recorded = await recordedPayPalOrder(getDb(), orderId ? String(orderId) : null);
      const parsed = parseCustomId(customId);
      const planoKey =
        recorded?.plano_key || parsed.planoKey || parsePlanoFromInvoiceId(invoiceId);
      const empresaId = recorded?.empresa_id || parsed.empresaId;
      if (!empresaId) throw new Error('paypal_webhook: empresa_id ausente no retry');
      const result = await activatePayPalCaptureOnce(getDb(), {
        empresaId: String(empresaId),
        planoKey,
        captureId,
        orderId: orderId ? String(orderId) : null,
        amount: resource.amount?.value,
        currency: resource.amount?.currency_code || null,
        expectedCents: recorded?.amount_cents ?? null,
      });
      if (result === 'amount_mismatch') {
        throw new Error('paypal_webhook: valor/moeda divergente do plano');
      }
      return;
    }

    if (
      eventType === 'CHECKOUT.ORDER.APPROVED' ||
      eventType === 'CHECKOUT.ORDER.COMPLETED'
    ) {
      const orderId = resource.id;
      if (!orderId) throw new Error('order id ausente');
      const cap = await capturePayPalOrder(String(orderId));
      const recorded = await recordedPayPalOrder(getDb(), String(orderId));
      const parsed = parseCustomId(cap.customId);
      const empresaId = recorded?.empresa_id || parsed.empresaId;
      if (!empresaId) throw new Error('empresa ausente após capture');
      const result = await activatePayPalCaptureOnce(getDb(), {
        empresaId: String(empresaId),
        planoKey:
          recorded?.plano_key || parsed.planoKey || parsePlanoFromInvoiceId(cap.invoiceId),
        captureId: cap.captureId,
        orderId: String(orderId),
        amount: cap.amount,
        currency: cap.currency,
        expectedCents: recorded?.amount_cents ?? null,
      });
      if (result === 'amount_mismatch') {
        throw new Error('paypal retry: valor/moeda divergente do plano');
      }
      return;
    }

    if (
      eventType === 'PAYMENT.CAPTURE.REFUNDED' ||
      eventType === 'PAYMENT.CAPTURE.REVERSED'
    ) {
      const parsed = parseCustomId(resource.custom_id);
      let empresaId = parsed.empresaId;
      if (!empresaId && resource.id) {
        const row = await getDb().get(
          `SELECT id FROM empresas WHERE stripe_subscription_id = ?`,
          [`paypal:${resource.id}`]
        );
        empresaId = row?.id || null;
      }
      if (!empresaId) throw new Error('refund sem empresa');
      await blockEmpresa(getDb(), empresaId, { notify: true, tipo: 'assinatura' });
      return;
    }
  });

  registerRetryHandler('capture_paypal', async (payload) => {
    const orderId = String(payload.order_id || '');
    if (!orderId) throw new Error('order_id obrigatório');
    const cap = await capturePayPalOrder(orderId);
    const recorded = await recordedPayPalOrder(getDb(), orderId);
    const parsed = parseCustomId(cap.customId);
    const empresaId = recorded?.empresa_id || parsed.empresaId;
    if (!empresaId) throw new Error('empresa_id ausente');
    const result = await activatePayPalCaptureOnce(getDb(), {
      empresaId: String(empresaId),
      planoKey:
        recorded?.plano_key || parsed.planoKey || parsePlanoFromInvoiceId(cap.invoiceId),
      captureId: cap.captureId,
      orderId,
      amount: cap.amount,
      currency: cap.currency,
      expectedCents: recorded?.amount_cents ?? null,
    });
    if (result === 'amount_mismatch') {
      throw new Error('capture_paypal: valor/moeda divergente do plano');
    }
  });

  /** Reprocessa webhook Mercado Pago (payment / preapproval). */
  registerRetryHandler('mp_webhook', async (payload) => {
    if (!mpConfigured()) throw new Error('MP_ACCESS_TOKEN ausente');
    const body = payload.body || payload;
    const query = payload.query || {};
    const type = String(body.type || body.action || body.topic || query.topic || '');
    const dataId = String(
      body.data?.id || body.id || query.id || body['data.id'] || ''
    ).trim();

    if (type.includes('preapproval') || type.includes('subscription') || String(query.topic || '').includes('subscription')) {
      const preId = dataId || String(query.id || '');
      if (!preId) throw new Error('mp_webhook: preapproval id ausente');
      const remote = await getPreapproval(preId);
      const status = String(remote.status || '');
      const parsed = parseExternalRef(remote.external_reference);
      const empresaId = remote.metadata?.empresa_id || parsed.empresaId;
      const planoKey = remote.metadata?.plano || parsed.planoKey;
      if ((status === 'authorized' || status === 'active') && empresaId) {
        const result = await activateMpPaymentOnce(getDb(), {
          empresaId: String(empresaId),
          planoKey,
          preapprovalId: preId,
          amount: remote.auto_recurring?.transaction_amount,
          currency: remote.auto_recurring?.currency_id || null,
        });
        if (result === 'amount_mismatch') {
          throw new Error('mp_webhook preapproval: valor/moeda divergente do plano');
        }
        await logWebhookEvent(getDb(), {
          source: 'mercadopago',
          event_type: type || 'preapproval_retry',
          status: 'ok',
          detail: `retry activate ${empresaId}`,
        });
        return;
      }
      if ((status === 'cancelled' || status === 'paused') && empresaId) {
        await blockEmpresa(getDb(), String(empresaId), { notify: true, tipo: 'cancelamento' });
        return;
      }
      throw new Error(`mp_webhook preapproval status=${status}`);
    }

    const paymentId = dataId || String(query.id || '');
    if (!paymentId) throw new Error('mp_webhook: payment id ausente');
    const remote = await getPayment(paymentId);
    const status = String(remote.status || '');
    const parsed = parseExternalRef(remote.external_reference);
    const empresaId = remote.metadata?.empresa_id || parsed.empresaId;
    const planoKey = remote.metadata?.plano || parsed.planoKey;

    if (status === 'approved' && empresaId) {
      let recorded: any = null;
      try {
        recorded = await getDb().get(
          `SELECT empresa_id, plano_key, amount FROM pix_payments WHERE id = ?`,
          [paymentId]
        );
      } catch {
        /* sem registro: vale metadata/external_reference + preço do plano */
      }
      const result = await activateMpPaymentOnce(getDb(), {
        empresaId: String(recorded?.empresa_id || empresaId),
        planoKey: recorded?.plano_key || planoKey,
        paymentId,
        amount: remote.transaction_amount,
        currency: remote.currency_id || null,
        expectedCents:
          recorded?.amount != null ? Math.round(Number(recorded.amount) * 100) : null,
      });
      if (result === 'amount_mismatch') {
        throw new Error('mp_webhook: valor/moeda divergente do plano');
      }
      await logWebhookEvent(getDb(), {
        source: 'mercadopago',
        event_type: type || 'payment_retry',
        status: 'ok',
        detail: `retry activate ${empresaId}`,
      });
      return;
    }
    if ((status === 'refunded' || status === 'charged_back') && empresaId) {
      await blockEmpresa(getDb(), String(empresaId), { notify: true, tipo: 'assinatura' });
      return;
    }
    if (status === 'pending' || status === 'in_process') {
      throw new Error(`mp ainda pending (${status})`);
    }
  });

  registerRetryHandler('email', async (payload) => {
    const to = String(payload.to || '');
    const subject = String(payload.subject || '');
    const text = String(payload.text || payload.html || '');
    if (!to || !subject) throw new Error('email inválido');
    const r = await enviarEmail({
      to,
      subject,
      text,
      html: payload.html ? String(payload.html) : undefined,
    });
    if (!r.ok) throw new Error('enviarEmail retornou ok=false');
  });

  registerRetryHandler('generic', async (payload) => {
    if (payload?.throw) throw new Error(String(payload.throw));
  });
}
