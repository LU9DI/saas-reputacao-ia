// Contrato da poda do /indice/ (src/lib/poda.ts e espelhos).
//
// Lote 1 ATIVO: estrangeiras (129.883 URLs) fora do sitemap e 410.
// Lote 2 ATIVO desde 23/12/2026; lote 3 DESLIGADO, ativável na sequência (ajuste aprovado
// em 20/12/2026): hubs finais 39, exceção só com backlink editorial
// verificado — clique/impressão não preserva folha. Este teste trava os
// estados: hoje folha BR continua publicada; com lotes 2+3 ligados (opção de
// teste) só os 39 hubs + exceções sobrevivem e o sitemap do /indice/ fecha
// em 39 URLs, abaixo do teto de 120.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  PODA_LOTE1_ATIVA,
  PODA_LOTE2_ATIVA,
  PODA_LOTE3_ATIVA,
  PODA_TOTAL_ATIVA,
  EXCECOES_PODA,
  ehCaminhoPodado,
  ehCaminhoSeraPodado,
  ehShardSitemapPodado,
  loteDoCaminho,
} from './poda.mjs';
import { caminhosIndexaveis, caminhosUS, caminhosUK, caminhosPais, PAISES_GENERICOS } from './static-sitemaps.mjs';
import { anosPublicados, calcularRanking, podePublicar } from './rankings.mjs';
import { lerEstadosUS } from './static-sitemaps.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ler = (rel) => readFileSync(path.join(raiz, rel), 'utf8');

test('estado aprovado: remoção total ativa, lotes 1 e 2 ativos, exceções vazias', () => {
  assert.equal(PODA_TOTAL_ATIVA, true, 'remoção total desde 25/12/2026 (tirar o Índice do GSC)');
  assert.equal(PODA_LOTE1_ATIVA, true);
  assert.equal(PODA_LOTE2_ATIVA, true, 'lote 2 ativo desde 23/12/2026 (dias 3–4)');
  assert.equal(PODA_LOTE3_ATIVA, false, 'lote 3 absorvido pela remoção total');
  assert.deepEqual(EXCECOES_PODA, [], 'exceção só com backlink editorial verificado; nenhuma inventada');
});

test('lote 1: estrangeira podada, hub BR mantido, desconhecido não vira 410', () => {
  for (const p of ['/us', '/us/texas', '/us/texas/harris/restaurants', '/uk', '/uk/england', '/fr', '/fr/ile-de-france/restaurants', '/ie', '/sg/central/retail']) {
    assert.equal(ehCaminhoPodado(p), true, p);
    assert.equal(loteDoCaminho(p), 1, p);
  }
  for (const p of ['/', '/metodologia', '/rankings/ativos', '/sp', '/go', '/rankings/ativos/supermercados']) {
    assert.equal(ehCaminhoPodado(p, { total: false }), false, p);
  }
  // Lote 2 ativo: município e aberturas respondem 410; folha município×segmento
  // (lote 3, desligado) continua publicada até 25/12.
  assert.equal(ehCaminhoPodado('/sp/santa-fe-do-sul/supermercados', { total: false }), false);
  assert.equal(ehCaminhoPodado('/go/pirenopolis/supermercados', { total: false }), false);
  assert.equal(ehCaminhoPodado('/sp/campinas'), true);
  assert.equal(ehCaminhoPodado('/rankings/aberturas'), true);
  assert.equal(ehCaminhoPodado('/rankings/aberturas/restaurantes/2024'), true);
  // Desconhecido segue 404, não 410.
  assert.equal(loteDoCaminho('/nao-existe'), 0);
  assert.equal(ehCaminhoPodado('/nao-existe', { total: false }), false);
  assert.equal(ehCaminhoPodado('/sp/campinas/segmento-invalido', { total: false }), false);
});

test('normalização: /indice, /md, .md e barra final caem na mesma regra', () => {
  assert.equal(ehCaminhoPodado('/indice/us'), true);
  assert.equal(ehCaminhoPodado('/md/us/texas'), true);
  assert.equal(ehCaminhoPodado('/md/us/texas.md'), true);
  assert.equal(ehCaminhoPodado('/us/'), true);
  assert.equal(ehCaminhoPodado('/md/sp/campinas'), true);
  assert.equal(ehShardSitemapPodado('/sitemap/us-0.xml'), true);
  assert.equal(ehShardSitemapPodado('/indice/sitemap/uk-3.xml'), true);
  assert.equal(ehShardSitemapPodado('/sitemap/br-0.xml', { total: false }), false);
  assert.equal(ehShardSitemapPodado('/sitemap/hubs-core-0.xml', { total: false }), false);
});

test('hub não linka lote futuro: seraPodado cobre 1, 2 e 3 mesmo com flags desligadas', () => {
  for (const p of ['/us', '/sp/campinas', '/rankings/ativos/supermercados/go', '/rankings/aberturas', '/rankings/aberturas/clinicas/2025', '/sp/santa-fe-do-sul/supermercados']) {
    assert.equal(ehCaminhoSeraPodado(p), true, p);
  }
  for (const p of ['/', '/metodologia', '/rankings/ativos', '/rankings/ativos/supermercados', '/sp', '/nao-existe']) {
    assert.equal(ehCaminhoPodado(p, { total: false }), false, p);
  }
  // Remoção total: hub e folha também caem; sem total, lote 3 seguiria publicado.
  assert.equal(ehCaminhoPodado('/sp/campinas'), true);
  assert.equal(ehCaminhoPodado('/'), true);
  assert.equal(ehCaminhoPodado('/metodologia'), true);
  assert.equal(ehCaminhoSeraPodado('/sp'), true);
  assert.equal(ehShardSitemapPodado('/sitemap/br-0.xml'), true);
  assert.equal(ehShardSitemapPodado('/sitemap-index.xml'), true);
  assert.equal(ehCaminhoPodado('/sp/santa-fe-do-sul/supermercados', { total: false }), false);
  // Exceção verificada continua linkável.
  assert.equal(ehCaminhoSeraPodado('/sp/campinas', ['/sp/campinas']), false);
});

test('exceção sempre vence a poda (só backlink verificado continua 200)', () => {
  const opcoes = { total: true, lote2: true, lote3: true, excecoes: ['/sp/santa-fe-do-sul/supermercados', '/us/texas'] };
  assert.equal(ehCaminhoPodado('/sp/santa-fe-do-sul/supermercados', opcoes), false);
  assert.equal(ehCaminhoPodado('/us/texas', opcoes), false);
  assert.equal(ehCaminhoPodado('/md/sp/santa-fe-do-sul/supermercados.md', opcoes), false);
});

test('lotes 2 e 3 (simulados): só os 39 hubs sobrevivem, folha e ranking caem', () => {
  const hubs = ['/', '/metodologia', '/rankings/ativos', '/sp', '/df', '/rankings/ativos/supermercados', '/rankings/ativos/oficinas'];
  for (const p of hubs) {
    assert.equal(ehCaminhoPodado(p, { total: false, lote2: true, lote3: true }), false, `mantido: ${p}`);
    assert.equal(loteDoCaminho(p), 0, p);
  }
  // Lote 2: município, ranking segmento×UF e rankings de aberturas.
  for (const p of ['/sp/campinas', '/sp/sao-paulo', '/rankings/ativos/supermercados/go', '/rankings/ativos/hoteis/ac', '/rankings/aberturas', '/rankings/aberturas/clinicas/2025']) {
    assert.equal(loteDoCaminho(p), 2, p);
    assert.equal(ehCaminhoPodado(p, { total: false, lote2: true }), true, `lote 2: ${p}`);
    assert.equal(ehCaminhoPodado(p, { total: false, lote2: false, lote3: true }), false, `lote 3 sozinho não poda lote 2: ${p}`);
  }
  // Lote 3: folha município×segmento, inclusive a que tinha clique.
  for (const p of ['/go/pirenopolis/supermercados', '/sp/santa-fe-do-sul/supermercados']) {
    assert.equal(loteDoCaminho(p), 3, p);
    assert.equal(ehCaminhoPodado(p, { total: false, lote3: true }), true, `lote 3: ${p}`);
    assert.equal(ehCaminhoPodado(p, { total: false, lote2: true, lote3: false }), false, `lote 2 sozinho não poda lote 3: ${p}`);
  }
});

function dadosBR() {
  const meta = JSON.parse(ler('data/meta.json'));
  const municipios = JSON.parse(ler('data/municipios.json'));
  const stats = {};
  for (const arq of readdirSync(path.join(raiz, 'data/stats')).filter((f) => /^[A-Z]{2}\.json$/.test(f))) {
    stats[arq.slice(0, 2)] = JSON.parse(ler(`data/stats/${arq}`));
  }
  return { meta, municipios, stats };
}

test('sitemap contável pós-remoção total: zero URLs do Índice publicadas', () => {
  const { meta, municipios, stats } = dadosBR();
  const br = caminhosIndexaveis({ meta, municipios, stats, rankings: { anosPublicados, calcularRanking, podePublicar } });
  let us = [];
  if (existsSync(path.join(raiz, 'data-us/meta.json'))) {
    const metaUS = JSON.parse(ler('data-us/meta.json'));
    const counties = JSON.parse(ler('data-us/counties.json'));
    const statsUS = {};
    for (const arq of readdirSync(path.join(raiz, 'data-us/stats')).filter((f) => /^[A-Z]{2}\.json$/.test(f))) {
      statsUS[arq.slice(0, 2)] = JSON.parse(ler(`data-us/stats/${arq}`));
    }
    us = caminhosUS({ meta: metaUS, counties, stats: statsUS, estados: lerEstadosUS(ler('src/lib/us-states.ts')) });
  }
  let uk = [];
  if (existsSync(path.join(raiz, 'data-uk/meta.json'))) {
    const metaUK = JSON.parse(ler('data-uk/meta.json'));
    const authorities = JSON.parse(ler('data-uk/authorities.json'));
    const statsUK = {};
    for (const arq of readdirSync(path.join(raiz, 'data-uk/stats')).filter((f) => /^[a-z-]+\.json$/.test(f))) {
      statsUK[arq.replace(/\.json$/, '')] = JSON.parse(ler(`data-uk/stats/${arq}`));
    }
    uk = caminhosUK({ meta: metaUK, authorities, stats: statsUK });
  }
  const genericos = PAISES_GENERICOS.flatMap((codigo) =>
    existsSync(path.join(raiz, `data-${codigo}/meta.json`))
      ? caminhosPais(codigo, JSON.parse(ler(`data-${codigo}/meta.json`)))
      : [],
  );
  const publicados = [...br, ...us, ...uk, ...genericos];
  assert.deepEqual(us, [], 'lote 1: nenhuma URL US publicada');
  assert.deepEqual(uk, [], 'lote 1: nenhuma URL UK publicada');
  assert.deepEqual(genericos, [], 'lote 1: nenhuma URL FR/IE/SG publicada');
  assert.equal(publicados.length, 0, 'remoção total: nenhuma URL do Índice no sitemap');
  assert.equal(new Set(publicados).size, publicados.length, 'sem duplicata');
  assert.ok(publicados.every((p) => !ehCaminhoPodado(p)), 'sitemap sem caminho podado');
  assert.ok(publicados.every((p) => !/^\/(us|uk|fr|ie|sg)(\/|$)/.test(p)), 'sitemap sem estrangeira');
});

test('remoção total: nenhum hub publicado; lotes simulados manteriam 39 hubs', () => {
  const { meta, municipios, stats } = dadosBR();
  const br = caminhosIndexaveis({ meta, municipios, stats, rankings: { anosPublicados, calcularRanking, podePublicar } });
  assert.equal(br.length, 0, 'remoção total: zero URLs BR publicadas, hubs incluídos');
  for (const p of ['/', '/metodologia', '/rankings/ativos', '/sp', '/rankings/ativos/supermercados']) {
    assert.equal(ehCaminhoPodado(p), true, `hub removido: ${p}`);
    assert.equal(ehCaminhoPodado(p, { total: false, lote2: true, lote3: true }), false, `sem total seria hub mantido: ${p}`);
  }
});

test('espelhos sincronizados: poda.ts, poda.mjs e os dois Workers com a mesma regra', () => {
  const arquivos = {
    'src/lib/poda.ts': ler('src/lib/poda.ts'),
    'scripts/lib/poda.mjs': ler('scripts/lib/poda.mjs'),
    'cloudflare/indice-hub-worker.mjs': ler('cloudflare/indice-hub-worker.mjs'),
    '../infra/cloudflare/filtra-indice-proxy.js': readFileSync(path.resolve(raiz, '../infra/cloudflare/filtra-indice-proxy.js'), 'utf8'),
  };
  const extrair = (fonte, nome) => {
    const m = fonte.match(new RegExp(`${nome}(?:: [^=]+)? = (\\[[\\s\\S]*?\\]|true|false|\\d+);`));
    assert.ok(m, `${nome} não encontrado`);
    return m[1];
  };
  const listas = (fonte, nome) => [...extrair(fonte, nome).matchAll(/'([^']*)'/g)].map((m) => m[1]);
  for (const [nome, fonte] of Object.entries(arquivos)) {
    assert.equal(extrair(fonte, 'PODA_LOTE1_ATIVA'), 'true', nome);
    assert.equal(extrair(fonte, 'PODA_LOTE2_ATIVA'), 'true', nome);
    assert.equal(extrair(fonte, 'PODA_LOTE3_ATIVA'), 'false', nome);
    assert.equal(extrair(fonte, 'PODA_TOTAL_ATIVA'), 'true', nome);
    assert.deepEqual(listas(fonte, 'EXCECOES_PODA'), [], nome);
    assert.deepEqual(listas(fonte, 'PAISES_PODADOS'), ['us', 'uk', 'fr', 'ie', 'sg'], nome);
    assert.ok(fonte.includes('function ehCaminhoPodado'), nome);
    if (nome === 'src/lib/poda.ts' || nome === 'scripts/lib/poda.mjs') assert.ok(fonte.includes('function ehCaminhoSeraPodado'), nome);
    assert.ok(fonte.includes('function ehShardSitemapPodado'), nome);
  }
});
