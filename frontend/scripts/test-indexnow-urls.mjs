import test from 'node:test';
import assert from 'node:assert/strict';
import { filterIndexNowUrls, isIndexNowUrl } from './lib/indexnow-urls.mjs';

test('comerciais e hubs mantidos entram', () => {
  for (const url of [
    'https://filtraai.com/',
    'https://filtraai.com/planos',
    'https://filtraai.com/gerador-qr-code-avaliacao-google',
    'https://filtraai.com/indice',
    'https://filtraai.com/indice/metodologia',
    'https://filtraai.com/indice/rankings/ativos',
    'https://filtraai.com/indice/rankings/ativos/oficinas',
    'https://filtraai.com/indice/sp',
    'https://filtraai.com/indice/go',
  ]) assert.equal(isIndexNowUrl(url), true, url);
});

test('massa podada nunca entra', () => {
  for (const url of [
    'https://filtraai.com/indice/sp/santa-fe-do-sul/supermercados',
    'https://filtraai.com/indice/sp/santa-fe-do-sul',
    'https://filtraai.com/indice/rankings/ativos/oficinas/sp',
    'https://filtraai.com/indice/rankings/aberturas',
    'https://filtraai.com/indice/us',
    'https://filtraai.com/indice/us/texas',
    'https://filtraai.com/indice/fr',
    'http://filtraai.com/planos',
    'https://example.com/planos',
  ]) assert.equal(isIndexNowUrl(url), false, url);
});

test('filtro deduplica, limpa query e impõe teto', () => {
  assert.deepEqual(
    filterIndexNowUrls([
      'https://filtraai.com/planos?utm_source=x',
      'https://filtraai.com/planos',
      'https://filtraai.com/indice/us/texas',
    ]),
    ['https://filtraai.com/planos']
  );
  const massa = Array.from({ length: 1001 }, (_, i) => `https://filtraai.com/blog/p${i}`);
  assert.throws(() => filterIndexNowUrls(massa), /teto/);
});
