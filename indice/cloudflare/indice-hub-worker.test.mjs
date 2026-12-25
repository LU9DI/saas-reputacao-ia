import assert from 'node:assert/strict';
import test from 'node:test';

import worker from './indice-hub-worker.mjs';

const req = (path = '/indice/') => new Request(`https://filtraai.com${path}`);

// Remoção total (25/12/2026, decisão Lucas: tirar o Índice do GSC):
// todo /indice/* responde 410 sem tocar assets, hubs incluídos.
test('remoção total: raiz, hubs, folhas, estrangeiras e sitemaps respondem 410 sem tocar assets', async () => {
  let chamouAssets = false;
  const env = { ASSETS: { fetch: async () => { chamouAssets = true; return new Response('ok', { status: 200 }); } } };
  for (const path of ['/indice', '/indice/', '/indice/metodologia', '/indice/sp', '/indice/sp/campinas', '/indice/sp/santa-fe-do-sul/supermercados', '/indice/rankings/ativos', '/indice/us', '/indice/inexistente', '/indice/sitemap-index.xml', '/indice/sitemap/br-0.xml', '/indice/sitemap/hubs-core-0.xml', '/indice/llms.txt']) {
    const res = await worker.fetch(req(path), env);
    assert.equal(res.status, 410, path);
    assert.equal(res.headers.get('X-Robots-Tag'), 'noindex', path);
  }
  assert.equal(chamouAssets, false);
});
