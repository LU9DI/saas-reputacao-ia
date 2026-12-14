import express, { type Express, type Request, type Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { extrairToken, verifyAccessToken, isAdminUser, isBillingOnlyPayload } from '../lib/auth.js';
import { findEmpresa, getDb } from '../lib/db.js';
import { empresaTemAcesso } from '../services/billingService.js';
import { resolveDotPlan } from '../lib/plans.js';
import {
  WA_CATEGORIES, isWaCategory, ensureWhatsappSchema, getConnection, publicConnection,
  saveConnection, disconnect, setPausedAll, listPermissions, setPermission,
  exchangeCode, sendWhatsapp, parseWebhook, processInbound, verifyMetaSignature,
  whatsappConfig, hashPin, verifyPinHash, audit,
} from '../services/whatsappOfficial.js';

async function access(req: Request) {
  const token = extrairToken(req);
  if (!token) return { ok: false as const, reason: 'Autenticação necessária.' };
  try {
    const payload: any = verifyAccessToken(token);
    if (isBillingOnlyPayload(payload)) return { ok: false as const, reason: 'Sessão restrita à renovação.' };
    if (isAdminUser({ empresa_id: payload.empresa_id, role: payload.role })) {
      return { ok: false as const, reason: 'Conta admin não opera o WhatsApp de empresa.' };
    }
    const empresa = await findEmpresa(payload.empresa_id);
    if (!empresa || !empresaTemAcesso(empresa)) return { ok: false as const, reason: 'Assinatura/trial inativo.' };
    const decision = resolveDotPlan(empresa.plan);
    if (!decision.allowed) return { ok: false as const, reason: decision.reason || 'Dot não liberado para o plano.' };
    const role = String(payload.role || '').toLowerCase();
    return {
      ok: true as const, empresaId: String(empresa.id), userId: String(payload.id || '') || null,
      isOwner: ['empresa', 'owner', 'empresa_admin', 'admin_empresa'].includes(role),
    };
  } catch {
    return { ok: false as const, reason: 'Token inválido ou expirado.' };
  }
}
type Access = Extract<Awaited<ReturnType<typeof access>>, { ok: true }>;

async function pinRow(empresaId: string) {
  return getDb().get('SELECT pin_hash FROM dot_admin_pin WHERE empresa_id = ?', [empresaId]);
}
async function requirePin(empresaId: string, pin: unknown): Promise<string | null> {
  const row = await pinRow(empresaId);
  if (!row) return 'PIN do Dot ainda não definido.';
  if (typeof pin !== 'string' || !verifyPinHash(pin, String(row.pin_hash))) return 'PIN inválido.';
  return null;
}
function sessionCookieValue(empresaId: string): string {
  const exp = Date.now() + 30 * 60 * 1000;
  const body = `${empresaId}.${exp}`;
  const sig = crypto.createHmac('sha256', process.env.JWT_SECRET || 'dev-only').update(body).digest('base64url');
  return `${body}.${sig}`;
}
function sessionActive(req: Request, empresaId: string): boolean {
  const raw = String((req as any).cookies?.dot_admin_session || '');
  const [id, exp, sig] = raw.split('.');
  if (id !== empresaId || !exp || !sig || Number(exp) < Date.now()) return false;
  const expected = crypto.createHmac('sha256', process.env.JWT_SECRET || 'dev-only').update(`${id}.${exp}`).digest('base64url');
  const a = Buffer.from(expected); const b = Buffer.from(sig);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function mountWhatsappOfficialRoutes(app: Express) {
  /* ---------------- PIN administrativo do Dot (frontend já chamava) ---------------- */
  app.get('/api/dot/admin/state', async (req, res) => {
    const a = await access(req);
    if (!a.ok) return res.status(403).json({ ok: false, error: a.reason });
    const row = await pinRow(a.empresaId);
    res.json({ ok: true, is_owner: a.isOwner, pin_configured: Boolean(row), session_active: sessionActive(req, a.empresaId) });
  });
  app.post('/api/dot/admin/pin', async (req, res) => {
    const a = await access(req);
    if (!a.ok) return res.status(403).json({ ok: false, error: a.reason });
    if (!a.isOwner) return res.status(403).json({ ok: false, error: 'Somente o responsável pode definir o PIN.' });
    const pin = String(req.body?.pin || '');
    if (!/^\d{6}$/.test(pin)) return res.status(400).json({ ok: false, error: 'PIN deve ter 6 dígitos.' });
    if (await pinRow(a.empresaId)) return res.status(409).json({ ok: false, error: 'PIN já definido. Use redefinir com a senha.' });
    await ensureWhatsappSchema();
    await getDb().run('INSERT INTO dot_admin_pin (empresa_id, pin_hash, updated_at) VALUES (?, ?, ?)',
      [a.empresaId, hashPin(pin), new Date().toISOString()]);
    res.json({ ok: true });
  });
  app.post('/api/dot/admin/session', async (req, res) => {
    const a = await access(req);
    if (!a.ok) return res.status(403).json({ ok: false, error: a.reason });
    if (!a.isOwner) return res.status(403).json({ ok: false, error: 'Somente o responsável desbloqueia a administração.' });
    const err = await requirePin(a.empresaId, req.body?.pin);
    if (err) return res.status(403).json({ ok: false, error: err });
    res.cookie('dot_admin_session', sessionCookieValue(a.empresaId),
      { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 30 * 60 * 1000, path: '/api/dot' });
    res.json({ ok: true, session_active: true });
  });
  app.delete('/api/dot/admin/session', async (_req, res) => {
    res.clearCookie('dot_admin_session', { path: '/api/dot' });
    res.json({ ok: true, session_active: false });
  });
  app.post('/api/dot/admin/pin/reset', async (req, res) => {
    const a = await access(req);
    if (!a.ok) return res.status(403).json({ ok: false, error: a.reason });
    if (!a.isOwner || !a.userId) return res.status(403).json({ ok: false, error: 'Somente o responsável redefine o PIN.' });
    const pin = String(req.body?.pin || ''); const senha = String(req.body?.senha || '');
    if (!/^\d{6}$/.test(pin) || senha.length < 4) return res.status(400).json({ ok: false, error: 'PIN/senha inválidos.' });
    const user = await getDb().get('SELECT senha_hash FROM usuarios WHERE id = ? AND empresa_id = ?', [a.userId, a.empresaId]);
    if (!user || !(await bcrypt.compare(senha, String(user.senha_hash)))) {
      return res.status(403).json({ ok: false, error: 'Senha atual incorreta.' });
    }
    await ensureWhatsappSchema();
    const existing = await pinRow(a.empresaId);
    if (existing) await getDb().run('UPDATE dot_admin_pin SET pin_hash=?, updated_at=? WHERE empresa_id=?', [hashPin(pin), new Date().toISOString(), a.empresaId]);
    else await getDb().run('INSERT INTO dot_admin_pin (empresa_id, pin_hash, updated_at) VALUES (?, ?, ?)', [a.empresaId, hashPin(pin), new Date().toISOString()]);
    res.clearCookie('dot_admin_session', { path: '/api/dot' });
    res.json({ ok: true });
  });

  /* ---------------- WhatsApp oficial ---------------- */
  app.get('/api/dot/whatsapp/status', async (req, res) => {
    const a = await access(req);
    if (!a.ok) return res.status(403).json({ ok: false, error: a.reason });
    await ensureWhatsappSchema();
    res.json({
      ok: true, config: whatsappConfig(),
      connection: publicConnection(await getConnection(a.empresaId)),
      permissions: await listPermissions(a.empresaId),
      categories: WA_CATEGORIES,
    });
  });

  app.post('/api/dot/whatsapp/connect/callback', async (req, res) => {
    const a = await access(req);
    if (!a.ok) return res.status(403).json({ ok: false, error: a.reason });
    if (!a.isOwner) return res.status(403).json({ ok: false, error: 'Somente o responsável conecta o WhatsApp.' });
    const { code, waba_id, phone_number_id, phone_number, display_name } = req.body || {};
    if (!code || !waba_id || !phone_number_id) return res.status(400).json({ ok: false, error: 'code, waba_id e phone_number_id são obrigatórios.' });
    try {
      await ensureWhatsappSchema();
      const token = await exchangeCode(String(code));
      const connection = await saveConnection({
        empresaId: a.empresaId, wabaId: String(waba_id), phoneNumberId: String(phone_number_id),
        phoneNumber: phone_number ? String(phone_number) : null,
        displayName: display_name ? String(display_name) : null, token,
      });
      res.json({ ok: true, connection });
    } catch (e: any) {
      res.status(502).json({ ok: false, error: e?.message || 'Falha ao conectar WhatsApp.' });
    }
  });

  app.post('/api/dot/whatsapp/disconnect', async (req, res) => {
    const a = await access(req);
    if (!a.ok) return res.status(403).json({ ok: false, error: a.reason });
    if (!a.isOwner) return res.status(403).json({ ok: false, error: 'Somente o responsável desconecta.' });
    await ensureWhatsappSchema();
    await disconnect(a.empresaId);
    res.json({ ok: true });
  });

  app.put('/api/dot/whatsapp/permissions/:category', async (req, res) => {
    const a = await access(req);
    if (!a.ok) return res.status(403).json({ ok: false, error: a.reason });
    if (!a.isOwner || !a.userId) return res.status(403).json({ ok: false, error: 'Somente o responsável altera níveis.' });
    const category = String(req.params.category || '');
    if (!isWaCategory(category)) return res.status(400).json({ ok: false, error: 'Categoria inválida.', categories: WA_CATEGORIES });
    await ensureWhatsappSchema();
    const pinErr = await requirePin(a.empresaId, req.body?.pin);
    if (pinErr) return res.status(403).json({ ok: false, error: pinErr });
    try {
      const permission = await setPermission(a.empresaId, category, {
        level: Number(req.body?.level),
        maxDiscountPct: req.body?.max_discount_pct ?? null,
        maxRefundCents: req.body?.max_refund_cents ?? null,
        paused: Boolean(req.body?.paused),
      }, a.userId);
      res.json({ ok: true, permission });
    } catch (e: any) {
      res.status(400).json({ ok: false, error: e?.message || 'Permissão inválida.' });
    }
  });

  app.post('/api/dot/whatsapp/pause', async (req, res) => {
    const a = await access(req);
    if (!a.ok) return res.status(403).json({ ok: false, error: a.reason });
    if (!a.isOwner) return res.status(403).json({ ok: false, error: 'Somente o responsável pausa.' });
    await ensureWhatsappSchema();
    const pinErr = await requirePin(a.empresaId, req.body?.pin);
    if (pinErr) return res.status(403).json({ ok: false, error: pinErr });
    await setPausedAll(a.empresaId, Boolean(req.body?.paused));
    res.json({ ok: true, paused_all: Boolean(req.body?.paused) });
  });

  app.post('/api/dot/whatsapp/send', async (req, res) => {
    const a = await access(req);
    if (!a.ok) return res.status(403).json({ ok: false, error: a.reason });
    const { to, category, text, template_name, template_language, action_intent } = req.body || {};
    if (!to || !isWaCategory(category) || (!text && !template_name && !action_intent)) {
      return res.status(400).json({ ok: false, error: 'to, category e text/template/action_intent são obrigatórios.' });
    }
    await ensureWhatsappSchema();
    const result = await sendWhatsapp({
      empresaId: a.empresaId, to: String(to), category,
      text: text ? String(text) : undefined,
      templateName: template_name ? String(template_name) : undefined,
      templateLanguage: template_language ? String(template_language) : undefined,
      actionIntent: action_intent ? String(action_intent) : undefined,
    });
    res.status(result.ok ? 200 : 403).json(result);
  });

  /* ---------------- Webhook oficial ---------------- */
  app.get('/api/webhook/whatsapp', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    if (mode === 'subscribe' && process.env.META_WA_VERIFY_TOKEN && token === process.env.META_WA_VERIFY_TOKEN) {
      return res.status(200).send(String(challenge || ''));
    }
    return res.status(403).send('Forbidden');
  });
  app.post('/api/webhook/whatsapp', express.raw({ type: '*/*', limit: '256kb' }), async (req, res) => {
    const raw: Buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));
    if (!verifyMetaSignature(raw, req.headers['x-hub-signature-256'] as string | undefined, process.env.META_APP_SECRET)) {
      return res.status(401).json({ ok: false, error: 'Assinatura inválida.' });
    }
    let payload: any;
    try { payload = JSON.parse(raw.toString('utf8')); } catch { return res.status(400).json({ ok: false }); }
    await ensureWhatsappSchema();
    const results = [];
    for (const msg of parseWebhook(payload)) results.push(await processInbound(msg));
    res.json({ ok: true, processed: results.length });
  });
}
