/**
 * Compliance ponta a ponta (HOF-20261215-14-REVIEW-01), banco temporário
 * isolado, sem mensagem real (send fake):
 * nota baixa -> pendência WhatsApp aberta -> convite Google neutro idêntico
 * independente de nota/resolução/mudança de nota; nota alta idem convite;
 * proativo só com consentimento explícito + 24h sem contato + gate ligado.
 * Complementa reviewGating* (convite por nota/copy) e dotProactiveOutreach
 * (unidade com fakeDb): aqui a cadeia roda sobre criarReview real.
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'path';
import fs from 'fs';
import os from 'os';

const tmpDb = path.join(os.tmpdir(), `filtra-compliance-${Date.now()}.sqlite`);
const GOOGLE_URL = 'https://g.page/r/teste/review';
const H24 = 24 * 3600e3;

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-compliance-chain-32chars!';
process.env.SQLITE_DB_PATH = tmpDb;
process.env.APP_URL = 'http://localhost:3000';
process.env.FILTRA_DOT_PROACTIVE_ENABLED = '1';
process.env.WHATSAPP_PROACTIVE_TEMPLATE = 'filtra_retorno_utility';
delete process.env.DATABASE_URL;
delete process.env.N8N_WEBHOOK_URL;

let criarReview: any;
let processDue: any;
let db: any;
let seq = 0;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn: () => Promise<any>, timeoutMs = 3000): Promise<any> {
  const t0 = Date.now();
  for (;;) {
    const v = await fn().catch(() => undefined);
    if (v) return v;
    if (Date.now() - t0 > timeoutMs) return undefined;
    await sleep(50);
  }
}
const outreachOf = (reviewId: any) =>
  db.get('SELECT * FROM whatsapp_proactive_outreach WHERE review_id = ?', [String(reviewId)]).catch(() => undefined);
const reviewRow = (id: any) => db.get('SELECT * FROM reviews WHERE id = ?', [id]);

/** Review única por chamada (anti-fraude: ip/telefone/comentário distintos). */
function input(rating: number, over: any = {}) {
  seq += 1;
  return {
    name: `Cliente Cadeia ${seq}`,
    rating,
    comment: rating <= 3 ? `problema cadeia ${seq} ${Date.now()}` : undefined,
    empresa_id: 'emp-compliance',
    client_whatsapp: rating <= 3 ? `119777700${String(seq).padStart(2, '0')}` : undefined,
    ip: `10.1.0.${seq}`,
    ...over,
  };
}

before(async () => {
  const { initDB, getDb } = await import('../lib/db.js');
  await initDB();
  db = getDb();
  // Mesmo ensure do boot do server (server.ts): treated_at existe em produção.
  const { ensureReviewTreatmentColumns } = await import('../lib/lgpd.js');
  await ensureReviewTreatmentColumns(db);
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO empresas (id, cnpj, nome_empresa, slug, status, plan, criado_em, expira_em, google_review_url, whatsapp_suporte)
     VALUES (?, ?, ?, ?, 'trial', 'trial', ?, ?, ?, ?)`,
    ['emp-compliance', '00000000000101', 'Empresa Cadeia', 'empresa-cadeia', now, now, GOOGLE_URL, '5511999998888'],
  );
  ({ criarReview } = await import('../services/reviewService.js'));
  ({ processDueProactiveOutreach: processDue } = await import('../services/dotProactiveOutreach.js'));
});

after(() => {
  try { fs.unlinkSync(tmpDb); } catch { /* ok */ }
});

describe('compliance ponta a ponta: nota -> pendência -> convite -> proativo', () => {
  it('nota baixa + consentimento: pendência WhatsApp aberta, convite idêntico, proativo só após 24h sem contato', async () => {
    const res = await criarReview(input(2, { proactive_consent: true }));
    // Convite Google presente já com a pendência aberta (não espera resolução).
    assert.equal(res.google_review_url, GOOGLE_URL);
    assert.ok(res.whatsapp_empresa_url, 'pendência WhatsApp: link p/ empresa presente');
    const row = await reviewRow(res.id);
    assert.ok(row.client_whatsapp, 'whatsapp do cliente gravado p/ retorno');
    assert.equal(Number(row.proactive_consent), 1);
    assert.equal(row.treated_at ?? null, null, 'pendência aberta (não tratada)');

    // Agendamento proativo (fire-and-forget no criarReview) com due >= +24h.
    const out = await waitFor(() => outreachOf(res.id));
    assert.ok(out, 'outreach agendado com consentimento + gate ligado');
    assert.equal(out.status, 'pending');
    assert.ok(Date.parse(out.due_at) - Date.parse(out.review_created_at) >= H24, 'due_at >= review + 24h');

    const sends: any[] = [];
    const sendFake = async (i: any) => { sends.push(i); return { ok: true, waMessageId: 'wamid.fake' }; };
    // Antes de 24h: nada dispara.
    const early = await processDue(Date.parse(out.review_created_at) + 23 * 3600e3, db, process.env, sendFake);
    assert.equal(early.filter((r: any) => String(r.review_id) === String(res.id)).length, 0);
    assert.equal(sends.length, 0);
    // Após o due, sem contato do cliente: dispara 1x, template utility, copy neutra.
    const due = await processDue(Date.parse(out.due_at) + 60e3, db, process.env, sendFake);
    const mine = due.filter((r: any) => String(r.review_id) === String(res.id));
    assert.equal(mine[0]?.status, 'sent');
    assert.equal(sends.length, 1);
    assert.equal(sends[0].templateName, 'filtra_retorno_utility');
    assert.doesNotMatch(sends[0].text, /nota|Google|avalia/i);
  });

  it('nota baixa sem consentimento: mesmo convite, nenhum proativo agendado', async () => {
    const res = await criarReview(input(1, { proactive_consent: false }));
    assert.equal(res.google_review_url, GOOGLE_URL);
    assert.ok(res.whatsapp_empresa_url);
    assert.equal(Number((await reviewRow(res.id)).proactive_consent), 0);
    await sleep(400);
    assert.equal(await outreachOf(res.id), undefined);
  });

  it('nota alta: convite idêntico ao da nota baixa, sem pendência nem proativo', async () => {
    const res = await criarReview(input(5, { proactive_consent: true }));
    assert.equal(res.google_review_url, GOOGLE_URL);
    assert.equal(res.whatsapp_empresa_url ?? null, null);
    assert.equal(Number((await reviewRow(res.id)).proactive_consent), 0, 'consentimento só vale p/ nota <= 3');
    await sleep(400);
    assert.equal(await outreachOf(res.id), undefined);
  });

  it('resolução + mudança de nota não alteram o convite e cancelam o proativo', async () => {
    const res = await criarReview(input(3, { proactive_consent: true }));
    assert.equal(res.google_review_url, GOOGLE_URL, 'convite com pendência aberta');
    const out = await waitFor(() => outreachOf(res.id));
    assert.ok(out, 'outreach agendado antes da resolução');

    // Empresa resolve (treated_at) e a nota muda depois: convite segue o mesmo
    // para o próximo cliente, sem exigir resolução nem troca de nota.
    await db.run('UPDATE reviews SET treated_at = ?, rating = 5 WHERE id = ?', [new Date().toISOString(), res.id]);
    const afterResolve = await criarReview(input(2));
    assert.equal(afterResolve.google_review_url, GOOGLE_URL);
    const high = await criarReview(input(4));
    assert.equal(high.google_review_url, GOOGLE_URL);

    // Pendência resolvida: proativo não dispara mesmo após 24h.
    const sends: any[] = [];
    const due = await processDue(Date.parse(out.due_at) + 60e3, db, process.env,
      async (i: any) => { sends.push(i); return { ok: true, waMessageId: 'wamid.fake' }; });
    const mine = due.filter((r: any) => String(r.review_id) === String(res.id));
    assert.equal(mine[0]?.status, 'resolved');
    assert.equal(sends.length, 0);
  });

  it('gate desligado: consentimento gravado, mas nada agendado; convite idêntico', async () => {
    delete process.env.FILTRA_DOT_PROACTIVE_ENABLED;
    try {
      const res = await criarReview(input(2, { proactive_consent: true }));
      assert.equal(res.google_review_url, GOOGLE_URL);
      assert.equal(Number((await reviewRow(res.id)).proactive_consent), 1);
      await sleep(400);
      assert.equal(await outreachOf(res.id), undefined);
    } finally {
      process.env.FILTRA_DOT_PROACTIVE_ENABLED = '1';
    }
  });
});
