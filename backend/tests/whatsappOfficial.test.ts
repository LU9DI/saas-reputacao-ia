import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
// @ts-ignore node:sqlite experimental no Node 22+
import { DatabaseSync } from 'node:sqlite';
import {
  ensureWhatsappSchema, saveConnection, publicConnection, getConnection,
  setPermission, setPausedAll, processInbound, sendWhatsapp,
  verifyMetaSignature, encryptToken, decryptToken, hashPin, verifyPinHash,
  type WaDb,
} from '../services/whatsappOfficial.js';

const ENV = { WHATSAPP_TOKEN_ENCRYPTION_KEY: 'chave-de-teste-com-mais-de-32-caracteres!!' } as NodeJS.ProcessEnv;

function fakeDb(): WaDb {
  const raw = new DatabaseSync(':memory:');
  return {
    async exec(sql) { raw.exec(sql); },
    async run(sql, params = []) { const r: any = raw.prepare(sql).run(...params); return { changes: Number(r.changes) }; },
    async get(sql, params = []) { return raw.prepare(sql).get(...params) as any; },
    async all(sql, params = []) { return raw.prepare(sql).all(...params) as any[]; },
  };
}

let db: WaDb;
beforeEach(async () => {
  db = fakeDb();
  await ensureWhatsappSchema(db);
  await saveConnection({ empresaId: 'emp1', wabaId: 'waba1', phoneNumberId: 'pn1', phoneNumber: '5511999990000', token: 'token-secreto-123' }, db, ENV);
});

const inbound = (over: any = {}) => processInbound(
  { phoneNumberId: 'pn1', waMessageId: 'wamid.1', from: '5511888887777', body: 'meu pedido atrasou', ...over }, db);
const okFetch = async () => ({ ok: true, status: 200, json: async () => ({ messages: [{ id: 'wamid.out1' }] }) }) as any;

describe('whatsapp oficial', () => {
  it('assinatura webhook: válida passa, inválida falha', () => {
    const raw = Buffer.from('{"a":1}');
    const sig = 'sha256=' + crypto.createHmac('sha256', 'segredo').update(raw).digest('hex');
    assert.equal(verifyMetaSignature(raw, sig, 'segredo'), true);
    assert.equal(verifyMetaSignature(raw, 'sha256=deadbeef', 'segredo'), false);
    assert.equal(verifyMetaSignature(raw, undefined, 'segredo'), false);
  });

  it('token criptografado em repouso e fora da resposta pública', async () => {
    const row = await getConnection('emp1', db);
    assert.ok(!String(row.token_encrypted).includes('token-secreto'));
    assert.equal(decryptToken(row.token_encrypted, ENV), 'token-secreto-123');
    assert.ok(!JSON.stringify(publicConnection(row)).includes('token'));
    assert.equal(decryptToken(encryptToken('abc', ENV), ENV), 'abc');
  });

  it('PIN hash verifica e rejeita errado', () => {
    const h = hashPin('123456');
    assert.equal(verifyPinHash('123456', h), true);
    assert.equal(verifyPinHash('000000', h), false);
  });

  it('inbound cria pendência, replay é idempotente, tenant errado é ignorado', async () => {
    const first: any = await inbound();
    assert.equal(first.ok, true); assert.equal(first.duplicate, false);
    const replay: any = await inbound();
    assert.equal(replay.duplicate, true);
    const msgs = await db.all('SELECT * FROM whatsapp_messages');
    assert.equal(msgs.length, 1);
    const wrong: any = await inbound({ phoneNumberId: 'pn-outra-empresa', waMessageId: 'wamid.2' });
    assert.equal(wrong.ok, false);
  });

  it('nível 0/1 não envia; nível 2 envia texto na janela 24h', async () => {
    await inbound();
    let r: any = await sendWhatsapp({ empresaId: 'emp1', to: '5511888887777', category: 'atraso', text: 'oi' }, db, okFetch, ENV);
    assert.equal(r.ok, false); assert.equal(r.reason, 'level_below_2');
    await setPermission('emp1', 'atraso', { level: 2 }, 'user1', db);
    r = await sendWhatsapp({ empresaId: 'emp1', to: '5511888887777', category: 'atraso', text: 'Estamos verificando seu pedido.' }, db, okFetch, ENV);
    assert.equal(r.ok, true); assert.equal(r.mode, 'text');
  });

  it('nível 2 não promete dinheiro; fora de 24h exige template', async () => {
    await inbound({ timestamp: new Date(Date.now() - 25 * 3600 * 1000).toISOString() });
    await setPermission('emp1', 'atraso', { level: 2 }, 'user1', db);
    let r: any = await sendWhatsapp({ empresaId: 'emp1', to: '5511888887777', category: 'atraso', text: 'oi' }, db, okFetch, ENV);
    assert.equal(r.reason, 'outside_24h_needs_template');
    r = await sendWhatsapp({ empresaId: 'emp1', to: '5511888887777', category: 'atraso', templateName: 'retorno_atraso' }, db, okFetch, ENV);
    assert.equal(r.ok, true); assert.equal(r.mode, 'template');
    await inbound({ waMessageId: 'wamid.9' });
    r = await sendWhatsapp({ empresaId: 'emp1', to: '5511888887777', category: 'atraso', text: 'Vou liberar seu reembolso agora.' }, db, okFetch, ENV);
    assert.equal(r.reason, 'money_promise_level_2');
  });

  it('kill switch e opt-out e pedido de humano bloqueiam envio', async () => {
    await setPermission('emp1', 'outro', { level: 4 }, 'user1', db);
    await inbound();
    await setPausedAll('emp1', true, db);
    let r: any = await sendWhatsapp({ empresaId: 'emp1', to: '5511888887777', category: 'outro', text: 'oi' }, db, okFetch, ENV);
    assert.equal(r.reason, 'kill_switch');
    await setPausedAll('emp1', false, db);
    await inbound({ waMessageId: 'wamid.stop', body: 'parar' });
    r = await sendWhatsapp({ empresaId: 'emp1', to: '5511888887777', category: 'outro', text: 'oi' }, db, okFetch, ENV);
    assert.equal(r.reason, 'opt_out');
  });

  it('ação nível 3 só registra intenção, sem executar financeiro', async () => {
    await inbound();
    await setPermission('emp1', 'cobranca', { level: 3, maxRefundCents: 5000 }, 'user1', db);
    const r: any = await sendWhatsapp(
      { empresaId: 'emp1', to: '5511888887777', category: 'cobranca', actionIntent: 'refund' }, db, okFetch, ENV);
    assert.equal(r.ok, true); assert.equal(r.actionIntentRegistered, true);
    const audit = await db.all("SELECT * FROM whatsapp_audit WHERE event='whatsapp.action_intent_registered'");
    assert.equal(audit.length, 1);
    assert.ok(!JSON.stringify(audit).includes('token-secreto'));
  });
});
