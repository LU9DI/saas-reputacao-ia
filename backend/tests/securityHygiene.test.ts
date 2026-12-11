import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedPushEndpoint } from '../lib/pushEndpoint.js';
import { saveSubscription, removeSubscription, PushOwnershipError } from '../lib/push.js';
import { createPixPollToken, verifyPixPollToken } from '../lib/pixPollToken.js';

describe('push endpoint allowlist (SSRF)', () => {
  it('aceita push services conhecidos em HTTPS', () => {
    for (const ok of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://web.push.apple.com/abc',
      'https://db5p.notify.windows.com/w/?token=abc',
    ]) assert.equal(isAllowedPushEndpoint(ok), true, ok);
  });
  it('rejeita interno, http, IP literal, credencial e porta customizada', () => {
    for (const bad of [
      'http://fcm.googleapis.com/fcm/send/abc',
      'https://169.254.169.254/latest/meta-data/',
      'https://127.0.0.1:5000/api/jobs/backup',
      'https://10.0.0.5/hook',
      'https://[::1]/hook',
      'https://localhost/hook',
      'https://user:pass@fcm.googleapis.com/fcm/send/abc',
      'https://fcm.googleapis.com:8443/fcm/send/abc',
      'https://evil.example.com/push',
      'https://fcm.googleapis.com.evil.example.com/push',
      'not-a-url',
      '',
    ]) assert.equal(isAllowedPushEndpoint(bad), false, bad);
  });
});

function fakeDb(existing: any) {
  const calls: Array<{ sql: string; params: any[] }> = [];
  return {
    calls,
    async get() { return existing; },
    async run(sql: string, params: any[]) { calls.push({ sql, params }); },
    async exec() {},
    async all() { return []; },
  } as any;
}
const sub = (empresaId: string) => ({
  endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
  keys: { p256dh: 'p', auth: 'a' },
  empresaId,
});

describe('push subscription ownership (IDOR)', () => {
  it('não reassocia endpoint de outra empresa', async () => {
    const db = fakeDb({ id: '1', empresa_id: 'empresa-a' });
    await assert.rejects(() => saveSubscription(db, sub('empresa-b')), PushOwnershipError);
    assert.equal(db.calls.length, 0);
  });
  it('atualiza endpoint da própria empresa', async () => {
    const db = fakeDb({ id: '1', empresa_id: 'empresa-a' });
    assert.equal(await saveSubscription(db, sub('empresa-a')), '1');
    assert.match(db.calls[0].sql, /UPDATE push_subscriptions/);
  });
  it('rejeita endpoint fora da allowlist antes de gravar', async () => {
    const db = fakeDb(null);
    await assert.rejects(
      () => saveSubscription(db, { ...sub('empresa-a'), endpoint: 'https://169.254.169.254/x' }),
      PushOwnershipError
    );
    assert.equal(db.calls.length, 0);
  });
  it('unsubscribe apaga só do dono', async () => {
    const db = fakeDb(null);
    await removeSubscription(db, 'https://fcm.googleapis.com/fcm/send/abc', 'empresa-a');
    assert.match(db.calls[0].sql, /empresa_id = \?/);
    assert.deepEqual(db.calls[0].params, ['https://fcm.googleapis.com/fcm/send/abc', 'empresa-a']);
  });
});

describe('pix poll token', () => {
  it('token válido só para o próprio pagamento', () => {
    process.env.PIX_POLL_SECRET = 'segredo-teste-poll';
    const token = createPixPollToken('12345');
    assert.ok(token);
    assert.equal(verifyPixPollToken('12345', token), true);
    assert.equal(verifyPixPollToken('99999', token), false);
    assert.equal(verifyPixPollToken('12345', 'errado'), false);
    assert.equal(verifyPixPollToken('12345', ''), false);
    assert.equal(verifyPixPollToken('12345', undefined), false);
  });
});
