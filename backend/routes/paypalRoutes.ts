/**
 * Checkout + Webhook PayPal (ativação automática + retry).
 */
import type { Express, Request, Response } from 'express';
import type { Database } from 'sqlite';
import { getDb } from '../lib/db.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  paypalConfigured,
  paypalWebhookConfigured,
  createPayPalOrder,
  capturePayPalOrder,
  verifyPayPalWebhook,
  parseCustomId,
  parsePlanoFromInvoiceId,
  getPayPalOrderSummary,
  accessToken,
} from '../lib/paypal.js';
import { resolvePlano } from '../stripeBilling.js';
import { blockEmpresa } from '../services/billingService.js';
import { enqueueRetry } from '../lib/retryQueue.js';
import { authorizeEmpresaCheckout } from '../lib/paymentSecurity.js';
import {
  activatePayPalCaptureOnce,
  ensurePaymentIdempotencyTables,
  recordedPayPalOrder,
} from '../lib/paymentActivation.js';

async function ensurePaypalTables(db: Database) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS paypal_webhook_events (
      event_id TEXT PRIMARY KEY,
      event_type TEXT,
      processed_at TEXT NOT NULL,
      action TEXT,
      payload_summary TEXT
    );
  `);
  await ensurePaymentIdempotencyTables(db);
  try {
    await db.exec(`ALTER TABLE empresas ADD COLUMN IF NOT EXISTS payment_gateway TEXT`);
  } catch {
    try {
      const cols = (await db.all(`PRAGMA table_info(empresas)`)).map((c: any) => c.name);
      if (!cols.includes('payment_gateway')) {
        await db.exec(`ALTER TABLE empresas ADD COLUMN payment_gateway TEXT`);
      }
    } catch {
      /* ok */
    }
  }
}

async function alreadyProcessed(db: Database, eventId: string): Promise<boolean> {
  const row = await db.get(`SELECT event_id FROM paypal_webhook_events WHERE event_id = ?`, [
    eventId,
  ]);
  return Boolean(row);
}

async function markProcessed(
  db: Database,
  eventId: string,
  eventType: string,
  action: string,
  summary?: string
) {
  await db.run(
    `INSERT OR IGNORE INTO paypal_webhook_events (event_id, event_type, processed_at, action, payload_summary)
    VALUES (?, ?, datetime('now'), ?, ?)`,
    [eventId, eventType, action, (summary || '').slice(0, 500)]
  );
}

export function mountPayPalRoutes(app: Express) {
  app.get('/api/paypal/status', (_req, res) => {
    const cid = String(process.env.PAYPAL_CLIENT_ID || '').trim().replace(/^['"]|['"]$/g, '');
    res.json({
      configured: paypalConfigured(),
      webhook: paypalWebhookConfigured(),
      mode: (process.env.PAYPAL_MODE || 'sandbox').toLowerCase(),
      webhook_url: 'https://filtra-ia-api.onrender.com/api/webhook/paypal',
      client_id_prefix: cid ? `${cid.slice(0, 8)}…` : null,
      code_version: 'paypal-fix-v3',
    });
  });

  app.get(
    '/api/paypal/debug-oauth',
    asyncHandler(async (_req: Request, res: Response) => {
      if (process.env.NODE_ENV === 'production') {
        return res.status(404).json({ ok: false, error: 'Não encontrado.' });
      }
      if (!paypalConfigured()) {
        return res.status(503).json({ ok: false, error: 'PAYPAL_CLIENT_ID/SECRET ausentes' });
      }
      try {
        const token = await accessToken();
        res.json({
          ok: true,
          mode: process.env.PAYPAL_MODE || 'sandbox',
          token_len: token.length,
          message: 'OAuth PayPal OK',
          code_version: 'paypal-fix-v3',
        });
      } catch (e: any) {
        res.status(502).json({
          ok: false,
          mode: process.env.PAYPAL_MODE || 'sandbox',
          error: e?.message || String(e),
          code_version: 'paypal-fix-v3',
        });
      }
    })
  );

  app.post(
    '/api/paypal/create-order',
    asyncHandler(async (req: Request, res: Response) => {
      if (!paypalConfigured()) {
        return res.status(503).json({
          error: 'PayPal não configurado. Defina PAYPAL_CLIENT_ID e PAYPAL_CLIENT_SECRET.',
        });
      }
      const plano = String(req.body?.plano || '').trim();
      if (!resolvePlano(plano)) {
        return res.status(400).json({ error: 'Plano inválido.' });
      }
      const empresaId = req.body?.empresa_id ? String(req.body.empresa_id) : null;
      const auth = authorizeEmpresaCheckout(req, empresaId);
      if (!auth.ok) return res.status(auth.status).json({ error: auth.error });
      if (empresaId) {
        const emp = await getDb().get(`SELECT id FROM empresas WHERE id = ?`, [empresaId]);
        if (!emp) return res.status(404).json({ error: 'Empresa não encontrada.' });
      }

      try {
        const order = await createPayPalOrder({
          planoKey: plano,
          empresaId,
          email: req.body?.email ? String(req.body.email) : null,
        });

        // Registra empresa/plano/valor da ordem: o capture confia neste
        // registro (e no custom_id), nunca no body do cliente (C1).
        try {
          const db = getDb();
          await ensurePaypalTables(db);
          await db.run(
            `INSERT INTO paypal_orders (order_id, empresa_id, plano_key, amount_cents, currency, created_at)
             VALUES (?, ?, ?, ?, 'BRL', ?) ON CONFLICT DO NOTHING`,
            [
              order.orderId,
              empresaId,
              resolvePlano(plano)?.key || plano,
              resolvePlano(plano)?.unitAmount ?? null,
              new Date().toISOString(),
            ]
          );
        } catch (recErr: any) {
          console.warn('[paypal create-order] registrar ordem:', recErr?.message);
        }

        res.json({
          success: true,
          order_id: order.orderId,
          approve_url: order.approveUrl,
          plano: order.label,
          value_monthly_ref: order.value,
          gateway: 'paypal',
        });
      } catch (e: any) {
        console.error('[paypal create-order]', e?.message || e);
        return res.status(502).json({
          error: e?.message || 'Falha ao criar pedido PayPal',
          gateway: 'paypal',
          mode: process.env.PAYPAL_MODE || 'sandbox',
          code_version: 'paypal-fix-v3',
        });
      }
    })
  );

  app.post(
    '/api/paypal/capture-order',
    asyncHandler(async (req: Request, res: Response) => {
      if (!paypalConfigured()) {
        return res.status(503).json({ error: 'PayPal não configurado.' });
      }
      const orderId = String(req.body?.order_id || req.body?.orderID || '').trim();
      // C1: plano/empresa_id do body são ignorados — valem o registro da
      // ordem criada por nós e o custom_id devolvido pelo PayPal.
      if (!orderId) return res.status(400).json({ error: 'order_id obrigatório.' });

      const db = getDb();
      await ensurePaypalTables(db);

      try {
        const cap = await capturePayPalOrder(orderId);
        const st = String(cap.status).toUpperCase();
        if (st !== 'COMPLETED' && st !== 'APPROVED') {
          await enqueueRetry({
            jobType: 'capture_paypal',
            dedupeKey: `capture:${orderId}`,
            payload: { order_id: orderId },
            delayMs: 15_000,
          });
          return res.status(402).json({
            error: `Pagamento não concluído (${cap.status}). Reagendado para retry.`,
            capture: cap,
            retry: true,
          });
        }

        const recorded = await recordedPayPalOrder(db, orderId);
        const parsed = parseCustomId(cap.customId);
        const empresaId = recorded?.empresa_id || parsed.empresaId;
        const planoKey =
          recorded?.plano_key || parsed.planoKey || parsePlanoFromInvoiceId(cap.invoiceId);

        if (!empresaId || !planoKey) {
          return res.json({
            success: true,
            payment: cap,
            aviso: 'Pagamento capturado; empresa/plano ausentes na ordem — ative no admin ou aguarde webhook.',
          });
        }

        const result = await activatePayPalCaptureOnce(db, {
          empresaId: String(empresaId),
          planoKey: String(planoKey),
          captureId: cap.captureId,
          orderId,
          amount: cap.amount,
          currency: cap.currency,
          expectedCents: recorded?.amount_cents ?? null,
        });
        if (result === 'amount_mismatch') {
          console.error(
            `[paypal capture] valor/moeda divergente order=${orderId} plano=${planoKey}`
          );
          return res.status(409).json({
            error: 'Valor do pagamento não confere com o plano da ordem. Ativação recusada.',
            gateway: 'paypal',
          });
        }
        if (result === 'duplicate') {
          return res.json({
            success: true,
            gateway: 'paypal',
            payment: cap,
            duplicate: true,
            aviso: 'Capture já processado; assinatura não foi estendida de novo.',
          });
        }

        res.json({
          success: true,
          gateway: 'paypal',
          payment: cap,
          ...result,
        });
      } catch (e: any) {
        await enqueueRetry({
          jobType: 'capture_paypal',
          dedupeKey: `capture:${orderId}`,
          payload: { order_id: orderId },
          delayMs: 20_000,
        });
        res.status(502).json({
          error: e?.message || 'Falha no capture — retry enfileirado',
          retry: true,
        });
      }
    })
  );

  app.post(
    '/api/webhook/paypal',
    asyncHandler(async (req: Request, res: Response) => {
      const event = req.body;
      if (!event || typeof event !== 'object') {
        return res.status(400).json({ error: 'Body inválido' });
      }

      try {
        const ok = await verifyPayPalWebhook({
          headers: req.headers as any,
          webhookEvent: event,
        });
        if (!ok) {
          console.error('[paypal webhook] assinatura inválida');
          return res.status(400).json({ error: 'Assinatura inválida' });
        }
      } catch (e: any) {
        console.error('[paypal webhook] verify:', e?.message || e);
        return res.status(400).json({ error: e?.message || 'Falha na verificação' });
      }

      const eventId = String(event.id || '');
      const eventType = String(event.event_type || '');
      const db = getDb();
      await ensurePaypalTables(db);

      if (eventId && (await alreadyProcessed(db, eventId))) {
        return res.json({ ok: true, action: 'duplicate' });
      }

      const resource = event.resource || {};

      try {
        if (eventType === 'PAYMENT.CAPTURE.COMPLETED') {
          let customId =
            resource.custom_id ||
            resource.custom ||
            resource.supplementary_data?.related_ids?.custom_id ||
            null;
          let orderId = resource.supplementary_data?.related_ids?.order_id || null;
          let invoiceId = resource.invoice_id || null;
          const captureId = resource.id || null;

          if (orderId && (!customId || !invoiceId)) {
            try {
              const order = await getPayPalOrderSummary(String(orderId));
              customId = customId || order.customId;
              invoiceId = invoiceId || order.invoiceId;
            } catch (e: any) {
              console.warn('[paypal webhook] get order:', e?.message);
              await enqueueRetry({
                jobType: 'paypal_webhook',
                dedupeKey: eventId ? `pp:${eventId}` : undefined,
                payload: { event_type: eventType, resource, event_id: eventId },
                delayMs: 30_000,
              });
              return res.json({ ok: true, action: 'retry_enqueued' });
            }
          }

          const recorded = await recordedPayPalOrder(db, orderId ? String(orderId) : null);
          const parsed = parseCustomId(customId);
          const planoKey =
            recorded?.plano_key || parsed.planoKey || parsePlanoFromInvoiceId(invoiceId) || null;
          const empresaId = recorded?.empresa_id || parsed.empresaId;

          if (!empresaId) {
            await markProcessed(
              db,
              eventId,
              eventType,
              'no_empresa',
              JSON.stringify({ captureId, orderId, customId })
            );
            return res.json({ ok: true, action: 'no_empresa' });
          }

          const result = await activatePayPalCaptureOnce(db, {
            empresaId: String(empresaId),
            planoKey,
            captureId,
            orderId: orderId ? String(orderId) : null,
            amount: resource.amount?.value,
            currency: resource.amount?.currency_code || null,
            expectedCents: recorded?.amount_cents ?? null,
          });
          if (result === 'amount_mismatch' || result === 'duplicate') {
            await markProcessed(db, eventId, eventType, result, `${empresaId} ${planoKey}`);
            return res.json({ ok: true, action: result });
          }

          await markProcessed(db, eventId, eventType, 'activate', `${empresaId} ${result.plan}`);
          console.log(`[paypal webhook] ativado empresa=${empresaId} plan=${result.plan}`);
          return res.json({ ok: true, action: 'activate', ...result });
        }

        if (
          eventType === 'CHECKOUT.ORDER.APPROVED' ||
          eventType === 'CHECKOUT.ORDER.COMPLETED'
        ) {
          const orderId = resource.id;
          if (orderId) {
            try {
              const cap = await capturePayPalOrder(String(orderId));
              const recorded = await recordedPayPalOrder(db, String(orderId));
              const parsed = parseCustomId(cap.customId);
              const planoKey =
                recorded?.plano_key ||
                parsed.planoKey ||
                parsePlanoFromInvoiceId(cap.invoiceId) ||
                null;
              const empresaId = recorded?.empresa_id || parsed.empresaId;
              if (empresaId) {
                const result = await activatePayPalCaptureOnce(db, {
                  empresaId: String(empresaId),
                  planoKey,
                  captureId: cap.captureId,
                  orderId: String(orderId),
                  amount: cap.amount,
                  currency: cap.currency,
                  expectedCents: recorded?.amount_cents ?? null,
                });
                const action =
                  result === 'duplicate' || result === 'amount_mismatch'
                    ? result
                    : 'capture_and_activate';
                await markProcessed(db, eventId, eventType, action, `${empresaId}`);
                return res.json({
                  ok: true,
                  action,
                  ...(typeof result === 'object' ? result : {}),
                });
              }
            } catch (e: any) {
              console.warn('[paypal webhook] auto-capture:', e?.message || e);
              await enqueueRetry({
                jobType: 'paypal_webhook',
                dedupeKey: eventId ? `pp:${eventId}` : `pp-order:${orderId}`,
                payload: { event_type: eventType, resource, event_id: eventId },
                delayMs: 20_000,
              });
              await markProcessed(db, eventId, eventType, 'capture_failed_retry', e?.message);
              return res.json({ ok: true, action: 'retry_enqueued' });
            }
          }
          await markProcessed(db, eventId, eventType, 'ignore');
          return res.json({ ok: true, action: 'ignore' });
        }

        if (
          eventType === 'PAYMENT.CAPTURE.REFUNDED' ||
          eventType === 'PAYMENT.CAPTURE.REVERSED'
        ) {
          const customId = resource.custom_id || null;
          const parsed = parseCustomId(customId);
          let empresaId = parsed.empresaId;

          if (!empresaId && resource.id) {
            const row = await db.get(
              `SELECT id FROM empresas WHERE stripe_subscription_id = ?`,
              [`paypal:${resource.id}`]
            );
            if (row) empresaId = row.id;
          }

          if (empresaId) {
            await blockEmpresa(db, empresaId, { notify: true, tipo: 'assinatura' });
            await markProcessed(db, eventId, eventType, 'block_refund', empresaId);
            return res.json({ ok: true, action: 'block_refund' });
          }
          await markProcessed(db, eventId, eventType, 'refund_no_empresa');
          return res.json({ ok: true, action: 'refund_no_empresa' });
        }

        await markProcessed(db, eventId || `na-${Date.now()}`, eventType, 'ignore');
        return res.json({ ok: true, action: 'ignore', event_type: eventType });
      } catch (e: any) {
        console.error('[paypal webhook] process:', e?.message || e);
        try {
          await enqueueRetry({
            jobType: 'paypal_webhook',
            dedupeKey: eventId ? `pp:${eventId}` : undefined,
            payload: {
              event_type: eventType,
              resource,
              event_id: eventId,
            },
            delayMs: 30_000,
          });
        } catch (qe: any) {
          console.error('[paypal webhook] enqueue falhou:', qe?.message);
        }
        return res.status(200).json({ ok: false, error: e?.message || 'process error', retry: true });
      }
    })
  );
}
