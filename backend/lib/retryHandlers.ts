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
  getAuthorizedPayment,
  getPayment,
  getPreapproval,
  parseExternalRef,
  mpConfigured,
} from './mercadopago.js';
import { blockEmpresa } from '../services/billingService.js';
import { activatePayPalCapture, activateMpPayment, activateMpPreapproval, handlePayPalRefund } from './paymentActivation.js';
import { paymentWasActivated, getCheckoutOrder } from './paymentGuard.js';
import { enviarEmail } from './mailer.js';
import { logWebhookEvent } from './opsLog.js';
import {
  activateMpPreapprovalCycle,
  mpPreapprovalWasActivated,
  recordedMpPreapproval,
  registerMpPreapprovalAuthorized,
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

      const parsed = parseCustomId(customId);
      const recorded = orderId ? await getCheckoutOrder(getDb(), 'paypal', String(orderId)) : null;
      const planoKey = recorded?.plano_key || parsed.planoKey || parsePlanoFromInvoiceId(invoiceId);
      const empresaId = recorded?.empresa_id || parsed.empresaId;
      if (!empresaId) throw new Error('paypal_webhook: empresa_id ausente no retry');
      await activatePayPalCapture(getDb(), {
        empresaId,
        planoKey,
        amount: resource.amount?.value ?? null,
        currency: resource.amount?.currency_code ?? null,
        captureId,
        orderId: orderId ? String(orderId) : null,
      });
      return;
    }

    if (
      eventType === 'CHECKOUT.ORDER.APPROVED' ||
      eventType === 'CHECKOUT.ORDER.COMPLETED'
    ) {
      const orderId = resource.id;
      if (!orderId) throw new Error('order id ausente');
      const cap = await capturePayPalOrder(String(orderId));
      if (String(cap.status).toUpperCase() !== 'COMPLETED') {
        throw new Error(`paypal capture não concluído (${cap.status})`);
      }
      const parsed = parseCustomId(cap.customId);
      const recorded = await getCheckoutOrder(getDb(), 'paypal', String(orderId));
      const empresaId = recorded?.empresa_id || parsed.empresaId;
      if (!empresaId) throw new Error('empresa ausente após capture');
      await activatePayPalCapture(getDb(), {
        empresaId,
        planoKey: recorded?.plano_key || parsed.planoKey || parsePlanoFromInvoiceId(cap.invoiceId),
        amount: cap.amount,
        currency: cap.currency,
        captureId: cap.captureId,
        orderId: String(orderId),
      });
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
      const activated = resource.id
        ? await paymentWasActivated(getDb(), 'paypal', String(resource.id), [`paypal:${resource.id}`])
        : false;
      if (activated) {
        await blockEmpresa(getDb(), empresaId, { notify: true, tipo: 'assinatura' });
      }
      return;
    }
  });

  registerRetryHandler('capture_paypal', async (payload) => {
    const orderId = String(payload.order_id || '');
    if (!orderId) throw new Error('order_id obrigatório');
    const cap = await capturePayPalOrder(orderId);
    if (String(cap.status).toUpperCase() !== 'COMPLETED') {
      throw new Error(`paypal capture não concluído (${cap.status})`);
    }
    const parsed = parseCustomId(cap.customId);
    const recorded = await getCheckoutOrder(getDb(), 'paypal', orderId);
    const empresaId = recorded?.empresa_id || parsed.empresaId;
    if (!empresaId) throw new Error('empresa_id ausente');
    await activatePayPalCapture(getDb(), {
      empresaId: String(empresaId),
      planoKey: recorded?.plano_key || parsed.planoKey || parsePlanoFromInvoiceId(cap.invoiceId),
      amount: cap.amount,
      currency: cap.currency,
      captureId: cap.captureId,
      orderId,
    });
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

    // Cobrança de ciclo: mesmo caminho do webhook (busca o authorized
    // payment remoto, só renova approved, claim por ciclo/payment).
    if (type.includes('authorized_payment') || String(query.topic || '').includes('authorized_payment')) {
      const authorizedPaymentId = dataId || String(query.id || '');
      if (!authorizedPaymentId) throw new Error('mp_webhook: authorized_payment id ausente');
      const remote = await getAuthorizedPayment(authorizedPaymentId);
      const preapprovalId = String(remote.preapproval_id || '').trim();
      const paymentId = remote.payment?.id ? String(remote.payment.id) : '';
      const paymentStatus = String(remote.payment?.status || '');
      if (!preapprovalId || !paymentId) return; // scheduled, sem cobrança ainda
      try {
        const result = await activateMpPreapprovalCycle(getDb(), {
          preapprovalId,
          paymentId,
          paymentStatus,
          amount: remote.transaction_amount ?? remote.payment?.transaction_amount,
          currency: remote.currency_id || 'BRL',
        });
        await logWebhookEvent(getDb(), {
          source: 'mercadopago',
          event_type: type || 'authorized_payment_retry',
          status: 'ok',
          detail: result.duplicate
            ? `retry duplicate preapproval=${preapprovalId} payment=${paymentId}`
            : result.skipped
              ? `retry ciclo não aprovado status=${paymentStatus}`
              : `retry activate ciclo preapproval=${preapprovalId} payment=${paymentId}`,
        });
      } catch (e: any) {
        if (e?.status === 400) {
          await logWebhookEvent(getDb(), {
            source: 'mercadopago',
            event_type: type || 'authorized_payment_retry',
            status: 'error',
            detail: `rejected: ${String(e?.message || e).slice(0, 300)}`,
          });
          return;
        }
        throw e;
      }
      return;
    }

    if (type.includes('preapproval') || type.includes('subscription') || String(query.topic || '').includes('subscription')) {
      const preId = dataId || String(query.id || '');
      if (!preId) throw new Error('mp_webhook: preapproval id ausente');
      const remote = await getPreapproval(preId);
      const status = String(remote.status || '');
      const parsed = parseExternalRef(remote.external_reference);
      // Metadata/external_reference são só alegação: quem manda é o
      // registro do servidor (registerMpPreapprovalAuthorized confere e
      // rejeita divergência/sem registro, sem ativar por metadata).
      const claimedEmpresaId = remote.metadata?.empresa_id || parsed.empresaId || null;
      const claimedPlanoKey = remote.metadata?.plano || parsed.planoKey || null;
      if (status === 'authorized' || status === 'active') {
        try {
          // Authorized só registra; ativação só na cobrança approved.
          await registerMpPreapprovalAuthorized(getDb(), {
            empresaId: claimedEmpresaId ? String(claimedEmpresaId) : null,
            planoKey: claimedPlanoKey,
            preapprovalId: preId,
            amount: remote.auto_recurring?.transaction_amount,
            currency: remote.auto_recurring?.currency_id || 'BRL',
            status,
          });
          await logWebhookEvent(getDb(), {
            source: 'mercadopago',
            event_type: type || 'preapproval_retry',
            status: 'ok',
            detail: `retry registered preapproval=${preId} (sem ativação)`,
          });
        } catch (e: any) {
          // Validação (sem registro/divergência/valor): retry não resolve.
          if (e?.status === 400) {
            await logWebhookEvent(getDb(), {
              source: 'mercadopago',
              event_type: type || 'preapproval_retry',
              status: 'error',
              detail: `rejected: ${String(e?.message || e).slice(0, 300)}`,
            });
            return;
          }
          throw e;
        }
        return;
      }
      if (status === 'cancelled' || status === 'paused') {
        const recorded = await recordedMpPreapproval(getDb(), preId);
        const empresaId = recorded?.empresaId || null;
        const matchesClaim = !claimedEmpresaId || String(claimedEmpresaId) === empresaId;
        if (
          empresaId &&
          matchesClaim &&
          (await mpPreapprovalWasActivated(getDb(), preId))
        ) {
          await blockEmpresa(getDb(), empresaId, { notify: true, tipo: 'cancelamento' });
        }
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
      await activateMpPayment(getDb(), {
        empresaId: String(empresaId),
        planoKey,
        paymentId,
        amount: remote.transaction_amount,
        currency: remote.currency_id || 'BRL',
      });
      await logWebhookEvent(getDb(), {
        source: 'mercadopago',
        event_type: type || 'payment_retry',
        status: 'ok',
        detail: `retry activate ${empresaId}`,
      });
      return;
    }
    if (
      (status === 'refunded' || status === 'charged_back') &&
      empresaId &&
      (await paymentWasActivated(getDb(), 'mercadopago', paymentId, [`mp_pix:${paymentId}`]))
    ) {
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
