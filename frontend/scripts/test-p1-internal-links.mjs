import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const root = process.cwd();
const read = (path) => readFileSync(join(root, path), 'utf8');

const home = read('src/app/preview/page.tsx');
const guide = read('src/app/blog/gestao-reputacao-online-guia/page.tsx');
const localSeo = read('src/app/blog/seo-local-avaliacoes-local-pack/page.tsx');
const qr = read('src/app/blog/qr-code-balcao-reviews/page.tsx');
const negative = read('src/app/blog/como-responder-avaliacoes-negativas/page.tsx');
const franchises = read('src/app/blog/reputacao-franquias-multilocal/page.tsx');
const oneStar = read('src/app/blog/review-1-estrela-primeiras-24-horas/page.tsx');

test('homepage sem links para o Índice (decisão Lucas 22/12/2026)', () => {
  assert.ok(!home.includes('href="/indice'), 'home não linka /indice');
  assert.ok(!home.includes("['/indice"), 'cards da home não linkam /indice');
});

test('reputation guide links to the consolidated reviews page and QR tool, not to pruned rankings', () => {
  assert.match(guide, /href="\/como-melhorar-avaliacoes-google"/);
  assert.match(guide, /href="\/gerador-qr-code-avaliacao-google"/);
  assert.ok(!guide.includes('/indice/rankings/'), 'guia não deve linkar para ranking do Índice em poda');
});

test('local SEO guide links to the São Paulo restaurant cell', () => {
  assert.match(localSeo, /href="\/blog\/panorama-estabelecimentos-ativos-brasil-2026"[^>]*>panorama de estabelecimentos ativos em São Paulo<\/Link>/);
});

test('QR Code guide preserves the feedback link and adds the national ranking', () => {
  assert.match(qr, /href="\/gestao-de-feedback"[^>]*>registrar feedback<\/Link>/);
  assert.match(qr, /href="\/blog\/panorama-estabelecimentos-ativos-brasil-2026"[^>]*>ranking nacional de restaurantes<\/Link>/);
});

test('franchise guide links to the general Index, without claiming a nonexistent ranking', () => {
  assert.ok(franchises.includes('href="/blog/panorama-estabelecimentos-ativos-brasil-2026"'), 'artigo de franquias deve apontar ao panorama');
  assert.ok(!franchises.includes('href="/indice'), 'sem link para Índice removido');
  assert.ok(!franchises.includes('/indice/rankings/ativos/franquias'), 'não deve apontar para ranking inexistente');
});

test('negative-review guide links to the Rio de Janeiro state ranking', () => {
  assert.match(negative, /href="\/blog\/panorama-estabelecimentos-ativos-brasil-2026"[^>]*>panorama de estabelecimentos ativos no Rio de Janeiro<\/Link>/);
});

test('the four internal links delivered by PR #199 remain present', () => {
  assert.match(guide, /href="\/blog\/como-responder-avaliacoes-negativas"/);
  assert.match(guide, /href="\/blog\/qr-code-balcao-reviews"/);
  assert.match(qr, /href="\/gestao-de-feedback"/);
  assert.match(oneStar, /href="\/gestao-de-feedback"/);
});
