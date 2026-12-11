import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchWithTimeout, HTTP_TIMEOUTS } from '../lib/httpTimeout.js';

test('httpTimeout: sucesso intacto repassa input/init e devolve a resposta', async () => {
  let seen: any = null;
  const res = await fetchWithTimeout(
    'https://provider.invalid/x',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
    1_000,
    async (input: any, init?: RequestInit) => {
      seen = { input, init };
      return new Response('{"ok":true}', { status: 200 });
    }
  );
  assert.equal(res.status, 200);
  assert.equal(await res.text(), '{"ok":true}');
  assert.equal(seen.input, 'https://provider.invalid/x');
  assert.equal(seen.init.method, 'POST');
  assert.equal(seen.init.body, '{}');
  assert.ok(seen.init.signal);
  assert.equal(seen.init.signal.aborted, false);
});

test('httpTimeout: timeout inválido nunca vira sem-timeout', async () => {
  let signal: any;
  await fetchWithTimeout('https://provider.invalid/x', {}, 0, async (_i: any, init?: RequestInit) => {
    signal = init?.signal;
    return new Response('ok');
  });
  assert.ok(signal, 'deve cair no default e passar um signal');
});

test('httpTimeout: tetos por provedor são finitos e sensatos', () => {
  for (const [name, ms] of Object.entries(HTTP_TIMEOUTS)) {
    assert.ok(Number.isFinite(ms) && ms >= 1_000 && ms <= 60_000, name);
  }
  assert.ok(HTTP_TIMEOUTS.ai > HTTP_TIMEOUTS.payments);
});
