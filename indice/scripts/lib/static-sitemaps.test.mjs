// Testes do gerador de sitemap estático do Índice.
// Cobrem a regra de publicação (o que entra e o que fica fora), a divisão em
// shards e as checagens de integridade que o CI usa.

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { anosPublicados, calcularRanking, podePublicar } from './rankings.mjs';
import {
  caminhosIndexaveis,
  caminhosUS,
  caminhosUK,
  caminhosPais,
  PAISES_GENERICOS,
  lerEstadosUS,
  criarLastmodDe,
  dividirShards,
  dividirShardsPorPais,
  idiomaDoCaminho,
  validarArtefato,
  xmlSitemapIndex,
  xmlUrlset,
  MIN_MUNICIPIOS_RANKING_UF,
  POR_ARQUIVO,
} from './static-sitemaps.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const rankingsFake = {
  anosPublicados: () => [],
  calcularRanking: () => ({ ordenado: [] }),
  podePublicar: () => false,
};

const meta = {
  competencia: '2026-10',
  geradoEm: '2026-10-26T07:34:27.901Z',
  minimoParaIndexar: 10,
  segmentos: [
    { slug: 'restaurantes', nome: 'Restaurantes', curto: 'restaurantes', classes: ['5611'] },
    { slug: 'hoteis', nome: 'Hotéis', curto: 'hotéis', classes: ['5510'] },
  ],
};

// Duas UFs: SP com célula publicável em restaurantes, AC só abaixo do mínimo.
const stats = {
  AC: { acrelandia: { restaurantes: { a: 5, m: 5, ab: 0, ba: 0, ano: {}, sub: {} } } },
  SP: {
    'sao-paulo': {
      restaurantes: { a: 42, m: 10, ab: 1, ba: 0, ano: {}, sub: {} },
      hoteis: { a: 3, m: 3, ab: 0, ba: 0, ano: {}, sub: {} },
    },
    campinas: { restaurantes: { a: 15, m: 4, ab: 0, ba: 0, ano: {}, sub: {} } },
  },
};
const municipios = [
  { uf: 'AC', slug: 'acrelandia', nome: 'Acrelândia', ibge: 1200013 },
  { uf: 'SP', slug: 'sao-paulo', nome: 'São Paulo', ibge: 3550308 },
  { uf: 'SP', slug: 'campinas', nome: 'Campinas', ibge: 3509502 },
];

const caminhos = caminhosIndexaveis({ meta, municipios, stats, rankings: rankingsFake, opcoesPoda: { total: false } }); // sintético: regra de publicação sem a remoção total

test('inclui base, UF e célula publicável; município/aberturas fora (lote 2 ativo)', () => {
  for (const caminho of ['/', '/metodologia', '/rankings/ativos', '/sp']) {
    assert.ok(caminhos.includes(caminho), `faltou ${caminho}`);
  }
  assert.ok(caminhos.includes('/sp/sao-paulo/restaurantes'), 'célula com 42 ativos deve entrar');
  assert.ok(caminhos.includes('/sp/campinas/restaurantes'), 'célula com 15 ativos deve entrar');
  assert.ok(!caminhos.includes('/sp/sao-paulo'), 'município é lote 2 podado');
  assert.ok(!caminhos.includes('/rankings/aberturas'), 'aberturas é lote 2 podado');
});

test('exclui UF, município e célula abaixo do mínimo', () => {
  assert.ok(!caminhos.some((c) => c.startsWith('/ac')), 'UF sem célula publicável não deve entrar');
  assert.ok(!caminhos.includes('/sp/sao-paulo/hoteis'), 'célula com 3 ativos não deve entrar');
});

test('ordena por prioridade: hubs e célula maior primeiro', () => {
  assert.ok(caminhos.indexOf('/rankings/ativos/restaurantes') < caminhos.indexOf('/sp'));
  assert.ok(
    caminhos.indexOf('/sp/sao-paulo/restaurantes') < caminhos.indexOf('/sp/campinas/restaurantes'),
    'célula com 42 ativos vem antes da célula com 15',
  );
});

test('não duplica caminhos e não usa barra final nem parâmetros', () => {
  assert.equal(new Set(caminhos).size, caminhos.length);
  assert.ok(caminhos.every((c) => !c.endsWith('/') || c === '/'));
  assert.ok(caminhos.every((c) => !/[?#]/.test(c)));
});

test('dividirShards respeita o limite e nunca devolve shard vazio', () => {
  const muitos = Array.from({ length: 23 }, (_, i) => `/p${i}`);
  const shards = dividirShards(muitos, 10);
  assert.deepEqual(shards.map((s) => s.length), [10, 10, 3]);
  assert.deepEqual(dividirShards([], 10), [[]]);
  assert.throws(() => dividirShards(muitos, 0));
});

test('xmlUrlset emite canaleta canônica, lastmod e escapa caracteres', () => {
  const lastmodDe = criarLastmodDe({ '/sp/sao-paulo': 'abc|2026-10-20' }, meta.geradoEm);
  const xml = xmlUrlset(['/', '/sp/sao-paulo', '/x?a=1&b=2'], lastmodDe);
  assert.match(xml, /<loc>https:\/\/filtraai\.com\/indice<\/loc>/);
  assert.match(xml, /<loc>https:\/\/filtraai\.com\/indice\/sp\/sao-paulo<\/loc><lastmod>2026-10-20<\/lastmod>/);
  assert.match(xml, /a=1&amp;b=2/);
  assert.equal((xml.match(/<lastmod>2026-10-26T07:34:27.901Z<\/lastmod>/g) ?? []).length, 2);
});

test('xmlSitemapIndex declara shards nomeados por país', () => {
  const shards = dividirShardsPorPais(['/sp', '/us/texas', '/uk/england', '/fr/paris', '/ie/dublin', '/sg/central'], 10000);
  assert.deepEqual(shards.map(s=>s.nome), ['br-0','us-0','uk-0','fr-0','ie-0','sg-0']);
  assert.deepEqual(shards.map(s=>s.idioma), ['pt-BR','en-US','en-GB','fr-FR','en-IE','en-SG']);
  assert.equal(idiomaDoCaminho('/uk/england'), 'en-GB');
  assert.equal(idiomaDoCaminho('/fr/paris'), 'fr-FR');
  const xml = xmlSitemapIndex(shards, meta.geradoEm);
  for (const nome of ['br-0','us-0','uk-0','fr-0','ie-0','sg-0']) assert.ok(xml.includes(`https://filtraai.com/indice/sitemap/${nome}.xml`));
  assert.throws(() => dividirShardsPorPais(['/sp'], 50001));
});

test('validarArtefato aprova o artefato coerente', () => {
  const shards = dividirShardsPorPais(caminhos, POR_ARQUIVO);
  const xmlIndex = xmlSitemapIndex(shards, meta.geradoEm);
  const lastmodDe = criarLastmodDe({}, meta.geradoEm);
  assert.deepEqual(validarArtefato({ caminhos, shards, xmlIndex, lastmodDe }), []);
});

test('validarArtefato reprova duplicata, barra final e descompasso com o índice', () => {
  const shards = [['/a', '/a'], ['/b/']];
  const lastmodDe = criarLastmodDe({}, meta.geradoEm);
  // Índice declara 3 shards, artefato tem 2: descompasso de contagem.
  const errosContagem = validarArtefato({ caminhos: ['/a', '/a', '/b/'], shards, xmlIndex: xmlSitemapIndex(3, meta.geradoEm), lastmodDe });
  assert.ok(errosContagem.some((e) => e.includes('duplicada')));
  assert.ok(errosContagem.some((e) => e.includes('barra final')));
  assert.ok(errosContagem.some((e) => e.includes('índice declara 3 shards')));
  // Índice declara 1 shard, artefato tem 2: o shard 1 fica sem referência.
  const errosShard = validarArtefato({ caminhos: ['/a', '/a', '/b/'], shards, xmlIndex: xmlSitemapIndex(1, meta.geradoEm), lastmodDe });
  assert.ok(errosShard.some((e) => e.includes('índice não declara o shard 1')));
});

test('validarArtefato: com folhas segmentadas, índice só declara as folhas', () => {
  const shards = dividirShardsPorPais(caminhos, POR_ARQUIVO);
  const folhasSegmentadas = ['hubs-core-0', 'entities-tier1-0', 'longtail-0', 'longtail-1', 'longtail-2'];
  const lastmodDe = criarLastmodDe({}, meta.geradoEm);
  // Índice limpo: só as folhas, sem shard por país.
  assert.deepEqual(
    validarArtefato({ caminhos, shards, xmlIndex: xmlSitemapIndex(folhasSegmentadas, meta.geradoEm), lastmodDe, folhasSegmentadas }),
    [],
  );
  // Índice duplicado (folhas + shards por país) reprova: era o erro dos 317 mil no GSC.
  const erros = validarArtefato({
    caminhos,
    shards,
    xmlIndex: xmlSitemapIndex([...shards, ...folhasSegmentadas], meta.geradoEm),
    lastmodDe,
    folhasSegmentadas,
  });
  assert.ok(erros.some((e) => e.includes('duplicada no GSC')), erros.join('; '));
});

test('a regra de ranking por UF não divergiu do app', () => {
  const dataTs = readFileSync(path.resolve(raiz, 'src/lib/data.ts'), 'utf8');
  const valor = dataTs.match(/MIN_MUNICIPIOS_RANKING_UF = (\d+)/)?.[1];
  assert.equal(Number(valor), MIN_MUNICIPIOS_RANKING_UF);
});

test('US: poda lote 1 não publica nenhuma rota, mesmo com dados válidos', () => {
  const metaUS = { geradoEm: '2026-10-29T20:45:38.564Z', minimoParaIndexar: 10, segmentos: [{ slug: 'restaurants-and-bars' }, { slug: 'auto-repair-shops' }] };
  const counties = [
    { state: 'CA', slug: 'los-angeles-county', nome: 'Los Angeles County' },
    { state: 'CA', slug: 'alpine-county', nome: 'Alpine County' },
    { state: 'WY', slug: 'niobrara-county', nome: 'Niobrara County' },
  ];
  const stats = {
    CA: {
      'los-angeles-county': { 'restaurants-and-bars': { e: 4200 }, 'auto-repair-shops': { e: 12 } },
      'alpine-county': { 'restaurants-and-bars': { e: null }, 'auto-repair-shops': { e: 4 } },
    },
    WY: { 'niobrara-county': { 'restaurants-and-bars': { e: 1 } } },
  };
  const estados = { CA: 'California', WY: 'Wyoming' };
  // Fixture tem condado/célula acima do mínimo, mas a poda lote 1 (lib/poda)
  // tira /us inteiro do artefato; os dados seguem no repo para reversão.
  const caminhos = caminhosUS({ meta: metaUS, counties, stats, estados });
  assert.deepEqual(caminhos, []);
});

test('US: sem dados, não gera nenhuma rota', () => {
  assert.deepEqual(caminhosUS({ meta: null, counties: [], stats: {}, estados: {} }), []);
});

test('lerEstadosUS lê a mesma fonte do app e cobre os arquivos de data-us', () => {
  const fonte = readFileSync(path.resolve(raiz, 'src/lib/us-states.ts'), 'utf8');
  const estados = lerEstadosUS(fonte);
  assert.equal(Object.keys(estados).length, 51);
  assert.equal(estados.CA, 'California');
  assert.equal(estados.DC, 'District of Columbia');
  const dirStatsUS = path.resolve(raiz, 'data-us/stats');
  if (readdirSync(dirStatsUS, { withFileTypes: true }).length) {
    for (const arquivo of readdirSync(dirStatsUS)) {
      const sigla = arquivo.replace(/\.json$/, '');
      assert.ok(estados[sigla], `data-us/stats/${arquivo} não tem estado correspondente em us-states.ts`);
    }
  }
});

test('dados reais: total do artefato bate com o snapshot do site principal', () => {
  const dir = path.resolve(raiz, 'data');
  const metaReal = JSON.parse(readFileSync(path.join(dir, 'meta.json'), 'utf8'));
  const municipiosReal = JSON.parse(readFileSync(path.join(dir, 'municipios.json'), 'utf8'));
  const statsReal = {};
  for (const arquivo of readdirSync(path.join(dir, 'stats'))) {
    if (/^[A-Z]{2}\.json$/.test(arquivo)) {
      statsReal[arquivo.slice(0, 2)] = JSON.parse(readFileSync(path.join(dir, 'stats', arquivo), 'utf8'));
    }
  }
  const realBR = caminhosIndexaveis({
    meta: metaReal,
    municipios: municipiosReal,
    stats: statsReal,
    rankings: { anosPublicados, calcularRanking, podePublicar },
  });

  // EUA são opcionais: só entram quando data-us/ existe.
  const dirUS = path.resolve(raiz, 'data-us');
  let realUS = [];
  if (readFileSync(path.join(dirUS, 'meta.json'))) {
    const metaUS = JSON.parse(readFileSync(path.join(dirUS, 'meta.json'), 'utf8'));
    const counties = JSON.parse(readFileSync(path.join(dirUS, 'counties.json'), 'utf8'));
    const statsUS = {};
    for (const arquivo of readdirSync(path.join(dirUS, 'stats'))) {
      if (/^[A-Z]{2}\.json$/.test(arquivo)) {
        statsUS[arquivo.slice(0, 2)] = JSON.parse(readFileSync(path.join(dirUS, 'stats', arquivo), 'utf8'));
      }
    }
    const estados = lerEstadosUS(readFileSync(path.resolve(raiz, 'src/lib/us-states.ts'), 'utf8'));
    realUS = caminhosUS({ meta: metaUS, counties, stats: statsUS, estados });
  }

  // Reino Unido é opcional: entra quando data-uk/ existe (PR de dados separado).
  const dirUK = path.resolve(raiz, 'data-uk');
  let realUK = [];
  if (existsSync(path.join(dirUK, 'meta.json'))) {
    const metaUK = JSON.parse(readFileSync(path.join(dirUK, 'meta.json'), 'utf8'));
    const authorities = JSON.parse(readFileSync(path.join(dirUK, 'authorities.json'), 'utf8'));
    const statsUK = {};
    for (const arquivo of readdirSync(path.join(dirUK, 'stats'))) {
      if (/^[a-z-]+\.json$/.test(arquivo)) {
        statsUK[arquivo.replace(/\.json$/, '')] = JSON.parse(readFileSync(path.join(dirUK, 'stats', arquivo), 'utf8'));
      }
    }
    realUK = caminhosUK({ meta: metaUK, authorities, stats: statsUK });
  }

  // FR/IE/SG são opcionais: entram quando data-{codigo}/meta.json existe.
  const realGenericos = {};
  for (const codigo of PAISES_GENERICOS) {
    const dirPais = path.resolve(raiz, `data-${codigo}`);
    realGenericos[codigo] = existsSync(path.join(dirPais, 'meta.json'))
      ? caminhosPais(codigo, JSON.parse(readFileSync(path.join(dirPais, 'meta.json'), 'utf8')))
      : [];
  }

  const real = [...realBR, ...realUS, ...realUK, ...PAISES_GENERICOS.flatMap((codigo) => realGenericos[codigo])];
  const shards = dividirShards(real, POR_ARQUIVO);
  const snapshot = JSON.parse(readFileSync(path.resolve(raiz, '../frontend/src/generated/indice-snapshot.json'), 'utf8'));
  assert.equal(real.length, snapshot.urls.total, 'total do artefato deve bater com o snapshot');
  assert.equal(realUS.length, snapshot.urls.eua, 'URLs dos EUA devem bater com o snapshot');
  assert.equal(realUK.length, snapshot.urls.uk, 'URLs do Reino Unido devem bater com o snapshot');
  for (const codigo of PAISES_GENERICOS) {
    assert.equal(realGenericos[codigo].length, snapshot.urls[codigo] ?? 0, `URLs de ${codigo} devem bater com o snapshot`);
  }
  assert.equal(shards.length, real.length ? Math.ceil(real.length / POR_ARQUIVO) : 1, 'quantidade de shards deve acompanhar o total real');
  assert.ok(shards.every((shard) => shard.length <= POR_ARQUIVO), 'cada shard deve respeitar o limite');
  assert.equal(shards.reduce((total, shard) => total + shard.length, 0), real.length, 'soma dos shards deve bater com o total');
  assert.equal(realUS.length, snapshot.urls.eua, 'URLs dos EUA devem bater com o snapshot');
  assert.equal(realUK.length, snapshot.urls.uk, 'URLs do Reino Unido devem bater com o snapshot');
  assert.equal(new Set(real).size, real.length);
  // Poda lote 1 (20/12/2026): dados estrangeiros intactos no repo, mas nenhuma
  // URL estrangeira/lote 2 é publicada — o artefato é só BR pós-lotes 1+2 (23.605).
  assert.deepEqual(realUS, [], 'poda lote 1: nenhuma rota /us no artefato');
  assert.deepEqual(realUK, [], 'poda lote 1: nenhuma rota /uk no artefato');
  for (const codigo of PAISES_GENERICOS) {
    assert.deepEqual(realGenericos[codigo], [], `poda lote 1: nenhuma rota /${codigo} no artefato`);
  }
  assert.equal(real.length, 0, 'remoção total 25/12/2026: nenhuma URL do Índice publicada');
});
