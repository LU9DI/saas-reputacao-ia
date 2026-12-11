import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fetchWithTimeout, HTTP_TIMEOUTS } from '../lib/httpTimeout.js';

/** fetch falso que só resolve se o signal não abortar (provedor travado). */
function hangingFetch(_input: any, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    const signal = init?.signal;
    assert.ok(signal, 'fetchWithTimeout deve sempre passar um signal');
    if (signal.aborted) return reject(signal.reason);
    signal.addEventListener('abort', () => reject(signal.reason), {
      once: true,
    });
  });
}

describe('fetchWithTimeout (saídas HTTP sem timeout — auditoria 2026-12-11)', () => {
  it('aborta provedor travado no teto (TimeoutError)', async () => {
    const started = Date.now();
    await assert.rejects(
      fetchWithTimeout('https://provider.invalid/x', {}, 30, hangingFetch),
      (err: any) => err?.name === 'TimeoutError' || err?.name === 'AbortError'
    );
    assert.ok(Date.now() - started < 2_000, 'não pode pendurar');
  });

  it('sucesso intacto: repassa input/init e devolve a resposta', async () => {
    let seen: { input: any; init?: RequestInit } | null = null;
    const ok = new Response('{"ok":true}', { status: 200 });
    const res = await fetchWithTimeout(
      'https://provider.invalid/x',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
      5_000,
      async (input: any, init?: RequestInit) => {
        seen = { input, init };
        return ok;
      }
    );
    assert.equal(res.status, 200);
    assert.equal(await res.text(), '{"ok":true}');
    assert.equal(seen!.input, 'https://provider.invalid/x');
    assert.equal(seen!.init?.method, 'POST');
    assert.equal(seen!.init?.body, '{}');
    assert.ok(seen!.init?.signal instanceof AbortSignal);
    assert.equal(seen!.init?.signal?.aborted, false);
  });

  it('signal do chamador continua valendo (aborta antes do teto)', async () => {
    const ctrl = new AbortController();
    const pending = fetchWithTimeout(
      'https://provider.invalid/x',
      { signal: ctrl.signal },
      60_000,
      hangingFetch
    );
    ctrl.abort(new Error('cancelado pelo chamador'));
    await assert.rejects(pending, /cancelado pelo chamador/);
  });

  it('timeout inválido nunca vira sem-timeout (cai no default)', async () => {
    let signal: AbortSignal | undefined;
    await fetchWithTimeout('https://provider.invalid/x', {}, 0, async (_i: any, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Response('ok');
    });
    assert.ok(signal instanceof AbortSignal);
  });

  it('tetos por provedor são finitos e sensatos', () => {
    for (const [name, ms] of Object.entries(HTTP_TIMEOUTS)) {
      assert.ok(Number.isFinite(ms) && ms >= 1_000 && ms <= 60_000, name);
    }
    assert.ok(HTTP_TIMEOUTS.ai > HTTP_TIMEOUTS.payments);
  });
});
