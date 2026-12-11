import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchWithTimeout, HTTP_TIMEOUTS } from '../lib/httpTimeout.js';

/** fetch falso que só rejeita quando o signal aborta (provedor travado). */
function hangingFetch(_input: any, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    const signal: any = init?.signal;
    assert.ok(signal, 'fetchWithTimeout deve sempre passar um signal');
    if (signal.aborted) return reject(signal.reason);
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
}

/**
 * O timer de AbortSignal.timeout é unref'd: rodando este arquivo isolado
 * (gate DSV4 roda arquivo a arquivo), o event loop esvaziaria antes do
 * abort e o teste seria cancelado/TAP incompleto. Na suíte inteira outros
 * timers mantêm o loop vivo e o defeito não aparece. Keep-alive ref'd
 * durante a espera resolve sem mudar a semântica do helper.
 */
async function withKeepAlive<T>(fn: () => Promise<T>): Promise<T> {
  const keepAlive = setInterval(() => {}, 1_000);
  try {
    return await fn();
  } finally {
    clearInterval(keepAlive);
  }
}

test('httpTimeout: aborta provedor travado no teto', async () => {
  const started = Date.now();
  let err: any = null;
  try {
    await withKeepAlive(() =>
      fetchWithTimeout('https://provider.invalid/x', {}, 30, hangingFetch)
    );
  } catch (e) {
    err = e;
  }
  assert.ok(err, 'provedor travado deve rejeitar no teto');
  assert.ok(Date.now() - started < 2_000, 'não pode pendurar');
});

test('httpTimeout: signal do chamador continua valendo', async () => {
  // Signal do chamador aborta em 10ms; o teto do helper é 5s.
  // Se o helper descartasse o signal do chamador, rejeitaria só em 5s.
  const started = Date.now();
  let err: any = null;
  try {
    await withKeepAlive(() =>
      fetchWithTimeout(
        'https://provider.invalid/x',
        { signal: AbortSignal.timeout(10) },
        5_000,
        hangingFetch
      )
    );
  } catch (e) {
    err = e;
  }
  assert.ok(err, 'signal do chamador deve abortar a chamada');
  assert.ok(Date.now() - started < 2_000, 'quem aborta é o chamador, não o teto');
});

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
