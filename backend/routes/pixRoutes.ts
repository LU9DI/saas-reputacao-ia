/**
 * Mercado Pago: Pix avulso/agendado/recorrente + webhook.
 */
import type { Express, Request, Response } from 'express';
import type { Database } from 'sqlite';
import { getDb } from '../lib/db.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  mpConfigured,
  mpPublicKey,
  mpTransparentReady,
  mpTokenMode,
  createTransparentPayment,
  createPixAvulso,
  createPixAgendado,
  createPixRecorrente,
  getAuthorizedPayment,
  getPayment,
  getPreapproval,
  parseExternalRef,
  verifyMpWebhookSignature,
  planoAmountReais,
} from '../lib/mercadopago.js';
import { resolvePlano } from '../stripeBilling.js';
import { mpWebhookProcessableId, mpTransparentePodeAtivar } from '../lib/paymentHighGuards.js';
import { blockEmpresa } from '../services/billingService.js';
import { mpWebhookSignatureRequired, paymentWasActivated } from '../lib/paymentGuard.js';
import {
  activateMpPayment,
  activateMpPreapprovalCycle,
  mpPreapprovalWasActivated,
  recordedMpPreapproval,
  registerMpPreapprovalAuthorized,
} from '../lib/paymentActivation.js';
import { enqueueRetry } from '../lib/retryQueue.js';
import { assertCheckoutEmpresa } from '../lib/checkoutAuth.js';
import { logWebhookEvent } from '../lib/opsLog.js';
import { checkoutLimiter, transparentCheckoutLimiter } from '../lib/rateLimits.js';
import { createPixPollToken, verifyPixPollToken } from '../lib/pixPollToken.js';
import { extrairToken, verifyAccessToken } from '../lib/auth.js';

async function ensurePixTables(db: Database) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS pix_payments (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      empresa_id TEXT,
      plano_key TEXT,
      amount DOUBLE PRECISION,
      status TEXT,
      qr_code TEXT,
      qr_code_base64 TEXT,
      ticket_url TEXT,
      external_reference TEXT,
      expires_at TEXT,
      preapproval_id TEXT,
      init_point TEXT,
      created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL
    )
  `);
  try {
    await db.exec(`CREATE INDEX IF NOT EXISTS idx_pix_empresa ON pix_payments(empresa_id)`);
    await db.exec(`CREATE INDEX IF NOT EXISTS idx_pix_status ON pix_payments(status)`);
  } catch {
    /* ok */
  }
  try {
    const cols = (await db.all(`PRAGMA table_info(empresas)`)).map((c: any) => c.name);
    if (!cols.includes('payment_gateway')) {
      await db.exec(`ALTER TABLE empresas ADD COLUMN payment_gateway TEXT`);
    }
    if (!cols.includes('mp_preapproval_id')) {
      await db.exec(`ALTER TABLE empresas ADD COLUMN mp_preapproval_id TEXT`);
    }
    if (!cols.includes('billing_cycle')) {
      await db.exec(`ALTER TABLE empresas ADD COLUMN billing_cycle TEXT`);
    }
  } catch (e: any) {
    console.warn('[pix] ensure colunas empresas:', e?.message || e);
  }
}

/** INSERT que funciona em SQLite e Postgres (sem INSERT OR REPLACE). */
async function upsertPixPayment(
  db: Database,
  row: {
    id: string;
    kind: string;
    empresa_id: string | null;
    plano_key: string;
    amount: number;
    status: string;
    qr_code?: string | null;
    qr_code_base64?: string | null;
    ticket_url?: string | null;
    external_reference?: string | null;
    expires_at?: string | null;
    preapproval_id?: string | null;
    init_point?: string | null;
  }
) {
  const now = new Date().toISOString();
  try {
    await db.run(
      `INSERT INTO pix_payments
        (id, kind, empresa_id, plano_key, amount, status, qr_code, qr_code_base64, ticket_url,
         external_reference, expires_at, preapproval_id, init_point, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.kind,
        row.empresa_id,
        row.plano_key,
        row.amount,
        row.status,
        row.qr_code || null,
        row.qr_code_base64 || null,
        row.ticket_url || null,
        row.external_reference || null,
        row.expires_at || null,
        row.preapproval_id || null,
        row.init_point || null,
        now,
        now,
      ]
    );
  } catch {
    await db.run(
      `UPDATE pix_payments SET
         status = ?, qr_code = COALESCE(?, qr_code), qr_code_base64 = COALESCE(?, qr_code_base64),
         ticket_url = COALESCE(?, ticket_url), updated_at = ?
       WHERE id = ?`,
      [row.status, row.qr_code || null, row.qr_code_base64 || null, row.ticket_url || null, now, row.id]
    );
  }
}

/** JWT da própria empresa (ou admin) também autoriza o status completo. */
function pixStatusAuthorized(req: Request, empresaId: string | null): boolean {
  const token = extrairToken(req);
  if (!token) return false;
  try {
    const payload: any = verifyAccessToken(token);
    if (payload?.empresa_id === 'admin' || payload?.role === 'admin') return true;
    return Boolean(empresaId && payload?.empresa_id === empresaId);
  } catch {
    return false;
  }
}

export function mountPixRoutes(app: Express) {
  app.get('/api/mp/config', (req, res) => {
    const planoKey = String(req.query.plano || '').trim();
    const plano = planoKey ? resolvePlano(planoKey) : null;
    res.json({
      configured: mpConfigured(),
      transparent_ready: mpTransparentReady(),
      public_key: mpPublicKey() || null,
      token_mode: mpTokenMode(),
      provider: 'mercadopago',
      amount: plano ? planoAmountReais(plano) : null,
      plano_label: plano?.label || null,
      currency: 'BRL',
      modes: ['transparente', 'avulso', 'agendado', 'recorrente'],
    });
  });

  app.get('/api/pix/status', (_req, res) => {
    res.json({
      configured: mpConfigured(),
      transparent_ready: mpTransparentReady(),
      public_key: Boolean(mpPublicKey()),
      token_mode: mpTokenMode(),
      provider: 'mercadopago',
      modes: ['avulso', 'agendado', 'recorrente'],
      endpoints: {
        avulso: 'POST /api/pix/avulso',
        agendado: 'POST /api/pix/agendado',
        recorrente: 'POST /api/pix/recorrente',
        poll: 'GET /api/pix/payment/:id',
        webhook: 'POST /api/webhook/mercadopago',
      },
      dica:
        mpTokenMode() === 'live'
          ? 'Token de PRODUÇÃO ativo.'
          : mpTokenMode() === 'test'
            ? 'Token de TESTE ativo.'
            : 'Defina MP_ACCESS_TOKEN (Access Token, não Public Key).',
    });
  });

  app.post(
    '/api/mp/process-payment',
    transparentCheckoutLimiter,
    asyncHandler(async (req: Request, res: Response) => {
      if (!mpConfigured()) {
        return res.status(503).json({
          error: 'Mercado Pago não configurado. Defina MP_ACCESS_TOKEN no Render.',
        });
      }
      const plano = String(req.body?.plano || '').trim();
      if (!resolvePlano(plano)) return res.status(400).json({ error: 'Plano inválido.' });

      const formData = req.body?.formData || req.body?.form_data || req.body;
      if (!formData || typeof formData !== 'object') {
        return res.status(400).json({ error: 'formData do Brick é obrigatório.' });
      }

      const empresaId = req.body?.empresa_id ? String(req.body.empresa_id) : null;
      if (!assertCheckoutEmpresa(req, res, empresaId)) return;
      if (empresaId) {
        const emp = await getDb().get(`SELECT id FROM empresas WHERE id = ?`, [empresaId]);
        if (!emp) return res.status(404).json({ error: 'Empresa não encontrada.' });
      }

      try {
        const created = await createTransparentPayment({
          planoKey: plano,
          empresaId,
          formData,
        });

        const db = getDb();
        await ensurePixTables(db);
        await upsertPixPayment(db, {
          id: created.paymentId,
          kind: 'transparente',
          empresa_id: empresaId,
          plano_key: plano,
          amount: created.amount,
          status: created.status,
          qr_code: created.qrCode,
          qr_code_base64: created.qrCodeBase64,
          ticket_url: created.ticketUrl,
          external_reference: created.externalReference,
        });

        if (created.status === 'approved' && empresaId) {
          // Não conferir o valor contra nós mesmos (created.amount é o
          // que pedimos e gravamos): busca o pagamento remoto e só
          // ativa se ele estiver approved pelo valor/moeda do plano.
          // 'authorized' é retenção, não pagamento: webhook ativa depois.
          try {
            const remote = await getPayment(created.paymentId);
            const parsedRemote = parseExternalRef(remote.external_reference);
            const remoteEmpresa = remote.metadata?.empresa_id || parsedRemote.empresaId || null;
            const check = mpTransparentePodeAtivar({
              remoteStatus: remote.status,
              remoteAmount: remote.transaction_amount,
              remoteCurrency: remote.currency_id,
              expectedAmountReais: planoAmountReais(resolvePlano(plano)!),
            });
            if (check.ok && (!remoteEmpresa || String(remoteEmpresa) === empresaId)) {
              await activateMpPayment(db, {
                empresaId,
                planoKey: plano,
                paymentId: created.paymentId,
                amount: remote.transaction_amount,
                currency: remote.currency_id || 'BRL',
              });
            } else {
              console.warn('[pix] transparente não ativado no síncrono', {
                payment_id: created.paymentId,
                reason: check.ok ? 'empresa remota divergente' : check.reason,
              });
            }
          } catch (e: any) {
            console.warn('[pix] transparente: conferência remota falhou, webhook decide', e?.message || e);
          }
        }

        res.json({
          success: true,
          kind: 'transparente',
          payment_id: created.paymentId,
          status: created.status,
          status_detail: created.statusDetail,
          amount: created.amount,
          plano: created.planoLabel,
          payment_method_id: created.paymentMethodId,
          qr_code: created.qrCode,
          qr_code_base64: created.qrCodeBase64,
          copia_e_cola: created.qrCode,
          ticket_url: created.ticketUrl,
          approved: created.status === 'approved',
          poll_url: `/api/pix/payment/${created.paymentId}`,
          poll_token: createPixPollToken(created.paymentId),
        });
      } catch (e: any) {
        console.error('[pix] process-payment', e?.message || e, e?.body);
        throw e;
      }
    })
  );

  app.post(
    '/api/pix/avulso',
    checkoutLimiter,
    asyncHandler(async (req: Request, res: Response) => {
      if (!mpConfigured()) {
        return res.status(503).json({
          error: 'Pix não configurado. Defina MP_ACCESS_TOKEN no Render (Access Token).',
        });
      }
      const plano = String(req.body?.plano || '').trim();
      if (!resolvePlano(plano)) return res.status(400).json({ error: 'Plano inválido.' });

      const empresaId = req.body?.empresa_id ? String(req.body.empresa_id) : null;
      if (!assertCheckoutEmpresa(req, res, empresaId)) return;
      if (empresaId) {
        const emp = await getDb().get(`SELECT id FROM empresas WHERE id = ?`, [empresaId]);
        if (!emp) return res.status(404).json({ error: 'Empresa não encontrada.' });
      }

      try {
        const created = await createPixAvulso({
          planoKey: plano,
          empresaId,
          email: req.body?.email ? String(req.body.email) : null,
          nomePagador: req.body?.nome ? String(req.body.nome) : null,
          cpf: req.body?.cpf ? String(req.body.cpf) : null,
        });

        const db = getDb();
        await ensurePixTables(db);
        await upsertPixPayment(db, {
          id: created.paymentId,
          kind: 'avulso',
          empresa_id: empresaId,
          plano_key: plano,
          amount: created.amount,
          status: created.status,
          qr_code: created.qrCode,
          qr_code_base64: created.qrCodeBase64,
          ticket_url: created.ticketUrl,
          external_reference: created.externalReference,
          expires_at: created.expiresAt,
        });

        res.json({
          success: true,
          kind: 'avulso',
          payment_id: created.paymentId,
          status: created.status,
          amount: created.amount,
          plano: created.planoLabel,
          qr_code: created.qrCode,
          qr_code_base64: created.qrCodeBase64,
          copia_e_cola: created.qrCode,
          ticket_url: created.ticketUrl,
          expires_at: created.expiresAt,
          poll_url: `/api/pix/payment/${created.paymentId}`,
          poll_token: createPixPollToken(created.paymentId),
        });
      } catch (e: any) {
        console.error('[pix] avulso falhou:', e?.message || e);
        if (e?.body) console.error('[pix] MP body:', JSON.stringify(e.body).slice(0, 800));
        throw e;
      }
    })
  );

  app.post(
    '/api/pix/agendado',
    checkoutLimiter,
    asyncHandler(async (req: Request, res: Response) => {
      if (!mpConfigured()) {
        return res.status(503).json({ error: 'Pix não configurado (MP_ACCESS_TOKEN).' });
      }
      const plano = String(req.body?.plano || '').trim();
      if (!resolvePlano(plano)) return res.status(400).json({ error: 'Plano inválido.' });
      const venceEm = String(req.body?.vence_em || req.body?.date || '').trim();
      if (!venceEm) {
        return res.status(400).json({
          error: 'Informe vence_em (ISO 8601), ex: 2026-09-20T23:59:00.000-03:00',
        });
      }

      const empresaId = req.body?.empresa_id ? String(req.body.empresa_id) : null;
      if (!assertCheckoutEmpresa(req, res, empresaId)) return;
      if (empresaId) {
        const emp = await getDb().get(`SELECT id FROM empresas WHERE id = ?`, [empresaId]);
        if (!emp) return res.status(404).json({ error: 'Empresa não encontrada.' });
      }
      try {
        const created = await createPixAgendado({
          planoKey: plano,
          empresaId,
          email: req.body?.email ? String(req.body.email) : null,
          nomePagador: req.body?.nome ? String(req.body.nome) : null,
          venceEmIso: venceEm,
        });

        const db = getDb();
        await ensurePixTables(db);
        await upsertPixPayment(db, {
          id: created.paymentId,
          kind: 'agendado',
          empresa_id: empresaId,
          plano_key: plano,
          amount: created.amount,
          status: created.status,
          qr_code: created.qrCode,
          qr_code_base64: created.qrCodeBase64,
          ticket_url: created.ticketUrl,
          external_reference: created.externalReference,
          expires_at: created.expiresAt,
        });

        res.json({
          success: true,
          kind: 'agendado',
          payment_id: created.paymentId,
          status: created.status,
          amount: created.amount,
          plano: created.planoLabel,
          qr_code: created.qrCode,
          qr_code_base64: created.qrCodeBase64,
          copia_e_cola: created.qrCode,
          ticket_url: created.ticketUrl,
          expires_at: created.expiresAt,
          poll_url: `/api/pix/payment/${created.paymentId}`,
          poll_token: createPixPollToken(created.paymentId),
        });
      } catch (e: any) {
        console.error('[pix] agendado falhou:', e?.message || e);
        throw e;
      }
    })
  );

  app.post(
    '/api/pix/recorrente',
    checkoutLimiter,
    asyncHandler(async (req: Request, res: Response) => {
      if (!mpConfigured()) {
        return res.status(503).json({ error: 'Pix não configurado (MP_ACCESS_TOKEN).' });
      }
      const plano = String(req.body?.plano || '').trim();
      if (!resolvePlano(plano)) return res.status(400).json({ error: 'Plano inválido.' });
      const email = req.body?.email ? String(req.body.email).trim() : '';
      if (!email || !email.includes('@')) {
        return res.status(400).json({
          error: 'E-mail do pagador é obrigatório para assinatura recorrente.',
        });
      }

      const empresaId = req.body?.empresa_id ? String(req.body.empresa_id) : null;
      if (!assertCheckoutEmpresa(req, res, empresaId)) return;
      if (empresaId) {
        const emp = await getDb().get(`SELECT id FROM empresas WHERE id = ?`, [empresaId]);
        if (!emp) return res.status(404).json({ error: 'Empresa não encontrada.' });
      }
      try {
        const created = await createPixRecorrente({
          planoKey: plano,
          empresaId,
          email,
        });

        const db = getDb();
        await ensurePixTables(db);
        await upsertPixPayment(db, {
          id: created.preapprovalId,
          kind: 'recorrente',
          empresa_id: empresaId,
          plano_key: plano,
          amount: created.amount,
          status: created.status,
          external_reference: created.externalReference,
          preapproval_id: created.preapprovalId,
          init_point: created.initPoint,
        });

        res.json({
          success: true,
          kind: 'recorrente',
          preapproval_id: created.preapprovalId,
          init_point: created.initPoint,
          status: created.status,
          amount: created.amount,
          plano: created.planoLabel,
          frequency: created.frequency,
          frequency_type: created.frequencyType,
          authorize_url: created.initPoint,
          poll_token: createPixPollToken(created.preapprovalId),
        });
      } catch (e: any) {
        console.error('[pix] recorrente falhou:', e?.message || e);
        throw e;
      }
    })
  );

  app.get(
    '/api/pix/payment/:id',
    asyncHandler(async (req: Request, res: Response) => {
      if (!mpConfigured()) {
        return res.status(503).json({ error: 'Pix não configurado.' });
      }
      const id = String(req.params.id);
      const db = getDb();
      await ensurePixTables(db);

      let remote: any;
      try {
        remote = await getPayment(id);
      } catch {
        try {
          remote = await getPreapproval(id);
          const pollOkPre = verifyPixPollToken(
            id,
            String(req.headers['x-poll-token'] || req.query.poll_token || '')
          );
          if (!pollOkPre && !pixStatusAuthorized(req, null)) {
            return res.json({ id, kind: 'recorrente', status: remote.status, preapproval: true });
          }
          return res.json({
            id,
            kind: 'recorrente',
            status: remote.status,
            preapproval: true,
            init_point: remote.init_point || remote.sandbox_init_point,
          });
        } catch (e: any) {
          return res.status(404).json({ error: e?.message || 'Pagamento não encontrado' });
        }
      }

      const status = String(remote.status || '');
      const parsed = parseExternalRef(remote.external_reference);
      const empresaId = remote.metadata?.empresa_id || parsed.empresaId || null;
      const planoKey = remote.metadata?.plano || parsed.planoKey || null;

      await db.run(`UPDATE pix_payments SET status = ?, updated_at = ? WHERE id = ?`, [
        status,
        new Date().toISOString(),
        id,
      ]);

      // C2: GET de status nunca ativa/reativa — ativação só via webhook
      // assinado ou process-payment, com idempotência por paymentId.

      const poi = remote.point_of_interaction?.transaction_data || {};
      const pollOk = verifyPixPollToken(
        id,
        String(req.headers['x-poll-token'] || req.query.poll_token || '')
      );
      // Sem poll token e sem JWT da própria empresa: só status mínimo,
      // sem empresa/plano/valor/QR (IDs do MP são enumeráveis).
      if (!pollOk && !pixStatusAuthorized(req, empresaId)) {
        return res.json({ id, status, approved: status === 'approved' });
      }
      res.json({
        id,
        status,
        status_detail: remote.status_detail,
        amount: remote.transaction_amount,
        empresa_id: empresaId,
        plano: planoKey,
        qr_code: poi.qr_code || null,
        copia_e_cola: poi.qr_code || null,
        approved: status === 'approved',
      });
    })
  );

  app.post(
    '/api/webhook/mercadopago',
    asyncHandler(async (req: Request, res: Response) => {
      const db = getDb();
      await ensurePixTables(db);

      const body = req.body || {};
      const type = String(body.type || body.action || body.topic || '');
      const dataId = String(
        (req.query as any)['data.id'] || body.data?.id || body.id || (body as any)['data.id'] || ''
      ).trim();

      const xSig = (req.headers['x-signature'] as string) || '';
      const xReq = (req.headers['x-request-id'] as string) || '';

      // C2: em produção a assinatura é obrigatória — omitir o header
      // x-signature (ou faltar MP_WEBHOOK_SECRET) rejeita com 401.
      if (mpWebhookSignatureRequired()) {
        const okSig = verifyMpWebhookSignature({
          xSignature: xSig,
          xRequestId: xReq,
          dataId: dataId || null,
        });
        if (!okSig) {
          await logWebhookEvent(db, {
            source: 'mercadopago',
            event_type: type || 'unknown',
            status: 'error',
            detail: 'assinatura inválida',
          });
          return res.status(401).json({ error: 'Assinatura inválida' });
        }
      }

      const topic = String(req.query.topic || body.topic || type || '');
      // O id processado tem de ser o data.id coberto pela assinatura;
      // query.id divergente é replay com id trocado.
      const processableId = mpWebhookProcessableId({
        signedDataId: dataId || null,
        queryId: req.query.id ? String(req.query.id) : null,
      });
      if (!processableId) {
        await logWebhookEvent(db, {
          source: 'mercadopago',
          event_type: type || topic || 'unknown',
          status: 'error',
          detail: 'query.id diverge do data.id assinado',
        });
        return res.status(401).json({ error: 'ID do webhook diverge do assinado' });
      }
      const qid = processableId;

      try {
        // Cobrança de ciclo MP: subscription_authorized_payment
        // (assinado acima). O data.id é o authorized payment; busca o
        // remoto e só renova com a cobrança approved, claim por ciclo
        // preapproval:<id>:payment:<paymentId> (replay = duplicate).
        if (
          topic.includes('authorized_payment') ||
          type.includes('authorized_payment')
        ) {
          const authorizedPaymentId = qid || dataId;
          if (!authorizedPaymentId) return res.json({ ok: true, action: 'no_id' });

          const remote = await getAuthorizedPayment(authorizedPaymentId);
          const preapprovalId = String(remote.preapproval_id || '').trim();
          const paymentId = remote.payment?.id ? String(remote.payment.id) : '';
          const paymentStatus = String(remote.payment?.status || '');
          if (!preapprovalId || !paymentId) {
            // Cobrança ainda sem payment (ex.: scheduled): nada a ativar.
            await logWebhookEvent(db, {
              source: 'mercadopago',
              event_type: type || topic,
              status: 'ok',
              detail: `authorized_payment sem cobrança status=${remote.status || ''}`,
            });
            return res.json({ ok: true, action: 'status', status: remote.status || null });
          }
          const result = await activateMpPreapprovalCycle(db, {
            preapprovalId,
            paymentId,
            paymentStatus,
            amount: remote.transaction_amount ?? remote.payment?.transaction_amount,
            currency: remote.currency_id || 'BRL',
          });
          await logWebhookEvent(db, {
            source: 'mercadopago',
            event_type: type || topic,
            status: 'ok',
            detail: result.duplicate
              ? `duplicate preapproval=${preapprovalId} payment=${paymentId}`
              : result.skipped
                ? `ciclo não aprovado preapproval=${preapprovalId} payment=${paymentId} status=${paymentStatus}`
                : `activate ciclo preapproval=${preapprovalId} payment=${paymentId} ${result.plan}`,
          });
          return res.json({
            ok: true,
            action: result.duplicate ? 'duplicate' : result.skipped ? 'status' : 'activate',
            ...result,
          });
        }

        // Recorrente MP: subscription_preapproval (assinado acima).
        // Authorized só registra (autorizar não é pagar); ativação só
        // na cobrança de ciclo approved. Metadata não confiável não ativa.
        if (
          topic.includes('preapproval') ||
          topic.includes('subscription') ||
          type.includes('preapproval') ||
          type.includes('subscription')
        ) {
          const preapprovalId = qid || dataId;
          if (!preapprovalId) return res.json({ ok: true, action: 'no_id' });

          const remote = await getPreapproval(preapprovalId);
          const status = String(remote.status || '');
          const parsed = parseExternalRef(remote.external_reference);
          const claimedEmpresaId = remote.metadata?.empresa_id || parsed.empresaId || null;
          const claimedPlanoKey = remote.metadata?.plano || parsed.planoKey || null;

          await db.run(`UPDATE pix_payments SET status = ?, updated_at = ? WHERE id = ? OR preapproval_id = ?`, [
            status,
            new Date().toISOString(),
            preapprovalId,
            preapprovalId,
          ]);

          if (status === 'authorized' || status === 'active') {
            const result = await registerMpPreapprovalAuthorized(db, {
              empresaId: claimedEmpresaId ? String(claimedEmpresaId) : null,
              planoKey: claimedPlanoKey,
              preapprovalId,
              amount: remote.auto_recurring?.transaction_amount,
              currency: remote.auto_recurring?.currency_id || 'BRL',
              status,
            });
            await logWebhookEvent(db, {
              source: 'mercadopago',
              event_type: type || topic,
              status: 'ok',
              detail: `registered preapproval=${preapprovalId} status=${status} (sem ativação até a 1ª cobrança approved)`,
            });
            return res.json({ ok: true, action: 'registered', ...result });
          }

          if (status === 'cancelled' || status === 'paused') {
            // Só bloqueia se este preapproval era o que mantinha o acesso:
            // registro confere e houve ativação por ele.
            const recorded = await recordedMpPreapproval(db, preapprovalId);
            const empresaId = recorded?.empresaId || null;
            const matchesClaim = !claimedEmpresaId || String(claimedEmpresaId) === empresaId;
            if (
              empresaId &&
              matchesClaim &&
              (await mpPreapprovalWasActivated(db, preapprovalId))
            ) {
              await blockEmpresa(db, empresaId, { notify: true, tipo: 'cancelamento' });
              await logWebhookEvent(db, {
                source: 'mercadopago',
                event_type: type || topic,
                status: 'ok',
                detail: `block ${status} preapproval ${empresaId}`,
              });
              return res.json({ ok: true, action: 'block' });
            }
            return res.json({ ok: true, action: 'status', status });
          }

          await logWebhookEvent(db, {
            source: 'mercadopago',
            event_type: type || topic,
            status: 'ok',
            detail: `preapproval status=${status}`,
          });
          return res.json({ ok: true, action: 'status', status });
        }

        if (
          topic.includes('payment') ||
          type.includes('payment') ||
          type === 'payment.updated' ||
          type === 'payment.created'
        ) {
          const paymentId = qid || dataId;
          if (!paymentId) return res.json({ ok: true, action: 'no_id' });

          const remote = await getPayment(paymentId);
          const status = String(remote.status || '');
          const parsed = parseExternalRef(remote.external_reference);
          const empresaId = remote.metadata?.empresa_id || parsed.empresaId || null;
          const planoKey = remote.metadata?.plano || parsed.planoKey || null;

          await db.run(`UPDATE pix_payments SET status = ?, updated_at = ? WHERE id = ?`, [
            status,
            new Date().toISOString(),
            paymentId,
          ]);

          if (status === 'approved' && empresaId) {
            const result = await activateMpPayment(db, {
              empresaId: String(empresaId),
              planoKey,
              paymentId,
              amount: remote.transaction_amount,
              currency: remote.currency_id || 'BRL',
            });
            await logWebhookEvent(db, {
              source: 'mercadopago',
              event_type: type || topic,
              status: 'ok',
              detail: result.duplicate
                ? `duplicate ${empresaId} payment=${paymentId}`
                : `activate ${empresaId} ${result.plan}`,
            });
            return res.json({
              ok: true,
              action: result.duplicate ? 'duplicate' : 'activate',
              ...result,
            });
          }

          if (
            ['refunded', 'charged_back'].includes(status) &&
            empresaId &&
            (await paymentWasActivated(db, 'mercadopago', paymentId, [`mp_pix:${paymentId}`]))
          ) {
            await blockEmpresa(db, String(empresaId), { notify: true, tipo: 'assinatura' });
            await logWebhookEvent(db, {
              source: 'mercadopago',
              event_type: type || topic,
              status: 'ok',
              detail: `block ${status} ${empresaId}`,
            });
            return res.json({ ok: true, action: 'block' });
          }

          await logWebhookEvent(db, {
            source: 'mercadopago',
            event_type: type || topic,
            status: 'ok',
            detail: `status=${status}`,
          });
          return res.json({ ok: true, action: 'status', status });
        }

        await logWebhookEvent(db, {
          source: 'mercadopago',
          event_type: type || topic || 'unknown',
          status: 'ok',
          detail: 'ignored',
        });
        return res.json({ ok: true, action: 'ignored' });
      } catch (e: any) {
        if (e?.status === 400) {
          await logWebhookEvent(db, {
            source: 'mercadopago',
            event_type: type || topic || 'unknown',
            status: 'error',
            detail: `rejected: ${String(e?.message || e).slice(0, 300)}`,
          });
          return res.json({ ok: true, action: 'rejected', error: e.message });
        }
        console.error('[mp webhook]', e?.message || e);
        await logWebhookEvent(db, {
          source: 'mercadopago',
          event_type: type || 'error',
          status: 'error',
          detail: String(e?.message || e).slice(0, 400),
        });
        // Falha transitória (ex.: consulta ao MP): enfileira o handler
        // mp_webhook já existente, com dedupe por tipo+id. A ativação em
        // si continua idempotente pelo claim de payment_activations.
        try {
          const retryId = qid || dataId;
          if (retryId) {
            await enqueueRetry(
              {
                jobType: 'mp_webhook',
                dedupeKey: `mp:${type || topic}:${retryId}`,
                payload: { body, query: { topic, id: retryId } },
                delayMs: 30_000,
              },
              db
            );
          }
        } catch (qe: any) {
          console.error('[mp webhook] enqueue falhou:', qe?.message || qe);
        }
        return res.status(500).json({ error: 'webhook_error' });
      }
    })
  );
}
