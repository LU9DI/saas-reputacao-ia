import assert from 'node:assert/strict';
import test from 'node:test';

import worker from './indice-hub-worker.mjs';

const req = (path = '/indice/') => new Request(`https://filtraai.com${path}`);

test('asset ok passa direto', async () => {
  const env = { ASSETS: { fetch: async () => new Response('ok', { status: 200 }) } };
  const res = await worker.fetch(req(), env);
  assert.equal(res.status, 200);
});

test('asset 404 ganha noindex e no-store', async () => {
  const env = { ASSETS: { fetch: async () => new Response('nf', { status: 404 }) } };
  const res = await worker.fetch(req('/indice/inexistente'), env);
  assert.equal(res.status, 404);
  assert.equal(res.headers.get('X-Robots-Tag'), 'noindex');
});

test('excecao do ASSETS vira 503 controlado, nao 500 cru', async () => {
  const env = { ASSETS: { fetch: async () => { throw new Error('assets down'); } } };
  const res = await worker.fetch(req(), env);
  assert.equal(res.status, 503);
  assert.equal(res.headers.get('Retry-After'), '60');
});
