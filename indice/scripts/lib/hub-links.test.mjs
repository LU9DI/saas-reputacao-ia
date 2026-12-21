// Contrato de descoberta interna entre os hubs do Índice.
//
// Por que existe: em 2026-11-03 a auditoria do Search Console mostrou que as
// URLs dos EUA estavam publicadas e no sitemap, mas com ZERO links internos
// apontando para `/us`. Desde a poda lote 1 (20/12/2026, lib/poda) o contrato
// inverteu para as estrangeiras: /us responde 410, então nenhum hub mantido
// pode anunciar link para rota podada — o link cruzado só volta se a poda for
// revertida (guard `!ehCaminhoSeraPodado('/us')` nos templates).

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { caminhosIndexaveis, caminhosUS, lerEstadosUS } from './static-sitemaps.mjs';
import { anosPublicados, calcularRanking, podePublicar } from './rankings.mjs';
import { ehCaminhoPodado } from './poda.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ler = (relativo) => readFileSync(path.join(raiz, relativo), 'utf8');
const hrefsDe = (fonte) => [...fonte.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((h) => h.startsWith('/'));

const LAYOUT_BR = 'src/app/(br)/layout.tsx';
const LAYOUT_US = 'src/app/(us)/layout.tsx';
const HEADER_BR = 'src/components/SiteHeader.tsx';

/** Rotas realmente publicadas, na mesma regra do sitemap (BR e EUA separados). */
function conjuntosPublicados() {
  const dirDados = path.join(raiz, 'data');
  const lerJson = (relativo) => JSON.parse(readFileSync(path.join(dirDados, relativo), 'utf8'));
  const meta = lerJson('meta.json');
  const municipios = lerJson('municipios.json');
  const stats = {};
  for (const arquivo of readdirSync(path.join(dirDados, 'stats')).filter((f) => /^[A-Z]{2}\.json$/.test(f))) {
    stats[arquivo.slice(0, 2)] = JSON.parse(readFileSync(path.join(dirDados, 'stats', arquivo), 'utf8'));
  }
  const br = new Set(caminhosIndexaveis({ meta, municipios, stats, rankings: { anosPublicados, calcularRanking, podePublicar } }));

  // Os EUA são opcionais: sem data-us/ as rotas /us devolvem 404.
  const dirUS = path.join(raiz, 'data-us');
  const us = new Set();
  try {
    const metaUS = JSON.parse(readFileSync(path.join(dirUS, 'meta.json'), 'utf8'));
    const counties = JSON.parse(readFileSync(path.join(dirUS, 'counties.json'), 'utf8'));
    const statsUS = {};
    for (const arquivo of readdirSync(path.join(dirUS, 'stats')).filter((f) => /^[A-Z]{2}\.json$/.test(f))) {
      statsUS[arquivo.slice(0, 2)] = JSON.parse(readFileSync(path.join(dirUS, 'stats', arquivo), 'utf8'));
    }
    const estados = lerEstadosUS(ler('src/lib/us-states.ts'));
    for (const caminho of caminhosUS({ meta: metaUS, counties, stats: statsUS, estados })) us.add(caminho);
  } catch {
    // sem data-us/: nenhuma rota dos EUA é publicada
  }
  return { br, us };
}

/** União das rotas publicadas — usada para provar que nenhum link aponta para 404. */
function rotasPublicadas() {
  const { br, us } = conjuntosPublicados();
  return new Set([...br, ...us]);
}

test('poda lote 1: hub brasileiro não anuncia /us sem o guard da poda', () => {
  assert.equal(ehCaminhoPodado('/us'), true, 'pré-condição: /us podado');
  for (const arquivo of [HEADER_BR, LAYOUT_BR]) {
    const fonte = ler(arquivo);
    assert.ok(
      fonte.includes("!ehCaminhoSeraPodado('/us')"),
      `${arquivo}: link para /us só pode renderizar com a poda revertida`,
    );
  }
});

test('o hub dos EUA anuncia o hub brasileiro em HTML', () => {
  const hrefs = hrefsDe(ler(LAYOUT_US));
  assert.ok(hrefs.includes('/'), `${LAYOUT_US} deve conter um link literal para / (Índice Brasil)`);
});

test('o rótulo de cada link cruzado está marcado com o idioma de destino', () => {
  // Misturar pt-BR e en na mesma árvore de acessibilidade confunde leitores de tela
  // e o próprio Google sobre o idioma do destino.
  assert.match(ler(HEADER_BR), /href="\/us"\s+hrefLang="en"\s+lang="en"/);
  assert.match(ler(LAYOUT_BR), /href="\/us"\s+hrefLang="en"\s+lang="en"/);
  assert.match(ler(LAYOUT_US), /href="\/"\s+hrefLang="pt-BR"\s+lang="pt-BR"/);
});

test('nenhum link literal dos layouts BR aponta para rota não publicada ou podada', () => {
  const publicadas = rotasPublicadas();
  const quebrados = [];
  for (const origem of [HEADER_BR, LAYOUT_BR]) {
    for (const href of hrefsDe(ler(origem))) {
      // /us existe no fonte atrás do guard da poda; renderizado, seria 410.
      if (href === '/us' && ehCaminhoPodado('/us')) continue;
      if (!publicadas.has(href) || ehCaminhoPodado(href)) quebrados.push(`${origem} -> ${href}`);
    }
  }
  assert.deepEqual(quebrados, [], 'todos os hrefs literais renderizados devem existir no sitemap publicado');
});

test('os links cruzados não criam URLs novas nem duplicadas', () => {
  // A linkagem interna é navegação, não publicação: o conjunto de rotas continua
  // sendo exatamente o que o gerador de sitemap emite (sem alias novo como
  // /estados-unidos, sem barra final, sem sobreposição BR/EUA).
  const { br, us } = conjuntosPublicados();
  assert.ok(br.has('/'));
  assert.deepEqual([...us], [], 'poda lote 1: nenhuma rota dos EUA publicada');
  assert.ok(!br.has('/estados-unidos'));
  assert.ok(![...br].some((p) => p !== '/' && p.endsWith('/')));
});
