// Testes dos países genéricos FR/IE/SG (src/lib/paises.ts + paridade com o
// gerador estático de sitemaps). Fixture sintética em memória: nenhum data-*.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PAISES_GENERICOS,
  caminhoMetodologiaPais,
  caminhosDoMetaPais,
  configPais,
  criarLojaPais,
  lojaPais,
  normalizarMetaPais,
  normalizarSeriePais,
} from '../../src/lib/paises.ts';
import { caminhosPais, dividirShardsPorPais, idiomaDoCaminho, paisDoCaminho } from './static-sitemaps.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const metaFR = {
  country: 'fr',
  locale: 'fr-FR',
  geradoEm: '2026-12-01T00:00:00.000Z',
  competencia: '2026-11',
  fonte: { nome: 'Source Exemple', url: 'https://example.invalid/source' },
  licenca: 'Licence Exemple',
  unidade: 'établissements',
  minimo: 10,
  segmentos: [
    { slug: 'restaurants', nome: 'Restaurants', codigo: '56.10' },
    { slug: 'hotels', nome: 'Hôtels', codigo: ['55.10', '55.20'] },
  ],
  regioes: [
    { slug: 'paris', nome: 'Paris' },
    { slug: 'lyon', nome: 'Lyon' },
    { slug: 'petite-ville', nome: 'Petite Ville' },
  ],
  stats: {
    paris: {
      restaurants: {
        e: 100,
        anos: { 2024: 30, 2023: 20 },
        faixas: [
          { rotulo: '0-4 salariés', e: 60 },
          { rotulo: '5-9 salariés', e: 40 },
        ],
        top: { centre: 70, nord: 30 },
      },
      hotels: { e: 40 },
    },
    lyon: {
      restaurants: { e: 100 },
      hotels: { e: 10 },
    },
    // Abaixo do mínimo e segmento desconhecido: fora de tudo.
    'petite-ville': { restaurants: { e: 9 }, inconnu: { e: 500 } },
    'region-inconnue': { restaurants: { e: 500 } },
  },
};

test('config: locales e slug de metodologia por país', () => {
  assert.deepEqual(PAISES_GENERICOS, ['fr', 'ie', 'sg']);
  assert.equal(configPais('fr').locale, 'fr-FR');
  assert.equal(configPais('ie').locale, 'en-IE');
  assert.equal(configPais('sg').locale, 'en-SG');
  assert.equal(caminhoMetodologiaPais('fr'), '/fr/methodologie');
  assert.equal(caminhoMetodologiaPais('ie'), '/ie/methodology');
  assert.equal(caminhoMetodologiaPais('sg'), '/sg/methodology');
});

test('normalizarSeriePais aceita mapa, lista de números e lista de objetos', () => {
  assert.deepEqual(normalizarSeriePais({ 2024: 3, 2023: 2 }, 'anos'), [
    { rotulo: '2023', valor: 2 },
    { rotulo: '2024', valor: 3 },
  ]);
  assert.deepEqual(normalizarSeriePais([5, null, 2], 'faixas', 'fr-FR'), [
    { rotulo: 'Tranche 1', valor: 5 },
    { rotulo: 'Tranche 3', valor: 2 },
  ]);
  assert.deepEqual(normalizarSeriePais([{ nome: 'a', n: 1 }, { ano: 2020, valor: 4 }], 'top'), [
    { rotulo: '2020', valor: 4 },
    { rotulo: 'a', valor: 1 },
  ]);
  const faixasFr = normalizarSeriePais(Array.from({ length: 16 }, (_, i) => i), 'faixas', 'fr-FR', 'fr');
  assert.equal(faixasFr[0].rotulo, 'Non renseigné');
  assert.equal(faixasFr[1].rotulo, '0 salarié');
  assert.equal(faixasFr[15].rotulo, '10 000 salariés ou plus');
  assert.deepEqual(normalizarSeriePais(undefined, 'anos'), []);
  assert.deepEqual(normalizarSeriePais({ x: -1, y: 'z' }, 'top'), []);
});

test('loja: só células publicáveis, rank com empate, média e participação nacional', () => {
  const loja = criarLojaPais('fr', normalizarMetaPais('fr', metaFR));
  assert.equal(loja.resumo.regioes, 2);
  assert.equal(loja.resumo.celulas, 4);
  assert.equal(loja.resumo.total, 250);
  const paris = loja.paginaPorChave.get('paris/restaurants');
  assert.equal(paris.rank, 1, 'empate Paris/Lyon divide o 1º lugar');
  assert.equal(loja.paginaPorChave.get('lyon/restaurants').rank, 1);
  assert.equal(paris.totalNacional, 200);
  assert.equal(paris.media, 100);
  assert.equal(paris.participacao, 0.5);
  assert.equal(paris.reg.anos.length, 2);
  assert.equal(paris.reg.faixas[0].rotulo, '0-4 salariés');
  assert.equal(paris.reg.top[0].rotulo, 'centre');
  assert.deepEqual(paris.outros.map((c) => c.segmento.slug), ['hotels']);
  assert.deepEqual(paris.topRegioes.map((t) => t.regiao.slug), ['lyon']);
  assert.equal(loja.paginaPorChave.get('petite-ville/restaurants'), undefined);
  const restaurantes = loja.resumo.porSegmento.find((s) => s.segmento.slug === 'restaurants');
  assert.equal(restaurantes.media, 100);
  // codigo em lista vira texto único para a metodologia.
  assert.equal(loja.meta.segmentos[1].codigo, '55.10, 55.20');
});

test('caminhos: hubs primeiro, células por contagem, paridade app x sitemap estático', () => {
  const esperado = [
    '/fr',
    '/fr/methodologie',
    '/fr/paris',
    '/fr/lyon',
    '/fr/lyon/restaurants',
    '/fr/paris/restaurants',
    '/fr/paris/hotels',
    '/fr/lyon/hotels',
  ];
  assert.deepEqual(caminhosDoMetaPais('fr', metaFR), esperado, 'app continua gerando (dados intactos p/ reversão)');
  // Poda lote 1: o artefato estático não publica nenhuma rota FR.
  assert.deepEqual(caminhosPais('fr', metaFR), [], 'static-sitemaps.mjs aplica a poda lote 1');
  assert.deepEqual(caminhosPais('ie', null), []);
  assert.deepEqual(caminhosPais('xx', metaFR), []);
});

test('paisDoCaminho, idioma e shards fr/ie/sg', () => {
  assert.equal(paisDoCaminho('/fr/paris'), 'fr');
  assert.equal(paisDoCaminho('/ie'), 'ie');
  assert.equal(paisDoCaminho('/sg/central/restaurants'), 'sg');
  assert.equal(paisDoCaminho('/sp'), 'br');
  assert.equal(idiomaDoCaminho('/fr/paris'), 'fr-FR');
  assert.equal(idiomaDoCaminho('/ie/dublin'), 'en-IE');
  assert.equal(idiomaDoCaminho('/sg/central'), 'en-SG');
  const shards = dividirShardsPorPais(['/sp', '/fr/paris', '/ie/dublin', '/sg/central'], 10000);
  assert.deepEqual(shards.map((s) => s.nome), ['br-0', 'fr-0', 'ie-0', 'sg-0']);
  assert.deepEqual(shards.map((s) => s.idioma), ['pt-BR', 'fr-FR', 'en-IE', 'en-SG']);
});

test('sem data-*, o loader tolera a ausência (loja null, sem exceção)', () => {
  const anterior = process.env.INDICE_SG_DATA_DIR;
  process.env.INDICE_SG_DATA_DIR = path.join(raiz, 'data-sg-inexistente-teste');
  try {
    assert.equal(lojaPais('sg'), null);
  } finally {
    if (anterior === undefined) delete process.env.INDICE_SG_DATA_DIR;
    else process.env.INDICE_SG_DATA_DIR = anterior;
  }
});

test('rotas existem com a metodologia certa e sem hreflang cruzado', () => {
  for (const [codigo, metodologia] of [['fr', 'methodologie'], ['ie', 'methodology'], ['sg', 'methodology']]) {
    for (const rel of [
      `src/app/(${codigo})/layout.tsx`,
      `src/app/(${codigo})/${codigo}/page.tsx`,
      `src/app/(${codigo})/${codigo}/${metodologia}/page.tsx`,
      `src/app/(${codigo})/${codigo}/[region]/page.tsx`,
      `src/app/(${codigo})/${codigo}/[region]/[segment]/page.tsx`,
    ]) {
      assert.ok(existsSync(path.join(raiz, rel)), `faltou ${rel}`);
    }
  }
  const componente = readFileSync(path.join(raiz, 'src/components/PaisPaginas.tsx'), 'utf8');
  assert.match(componente, /<html lang=\{config\.locale\}>/);
  assert.match(componente, /alternates: \{ canonical: url \}/, 'canonical autorreferente');
  assert.ok(!/languages\s*:/.test(componente), 'sem alternates.languages (hreflang) entre edições');
});
