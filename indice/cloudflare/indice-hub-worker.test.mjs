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

test('poda lotes 1+2: estrangeira, município BR e shard estrangeiro respondem 410 sem tocar assets', async () => {
  let chamouAssets = false;
  const env = { ASSETS: { fetch: async () => { chamouAssets = true; return new Response('ok', { status: 200 }); } } };
  for (const path of ['/indice/us', '/indice/us/texas', '/indice/uk/england', '/indice/fr', '/indice/md/us/texas.md', '/indice/sitemap/us-0.xml', '/indice/rankings/aberturas']) {
    const res = await worker.fetch(req(path), env);
    assert.equal(res.status, 410, path);
    assert.equal(res.headers.get('X-Robots-Tag'), 'noindex', path);
  }
  assert.equal(chamouAssets, false);
});

test('poda: hub BR e folha BR lote 3 (desligado) passam para os assets', async () => {
  const env = { ASSETS: { fetch: async () => new Response('ok', { status: 200 }) } };
  for (const path of ['/indice', '/indice/sp', '/indice/sp/santa-fe-do-sul/supermercados', '/indice/sitemap/br-0.xml']) {
    const res = await worker.fetch(req(path), env);
    assert.equal(res.status, 200, path);
  }
});
