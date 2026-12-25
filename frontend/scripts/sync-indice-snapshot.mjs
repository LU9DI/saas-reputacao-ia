#!/usr/bin/env node

/**
 * Gera `src/data/indice-snapshot.json` a partir da base do Índice.
 *
 * Por quê: as páginas comerciais passam a citar contagens reais e verificáveis
 * do Índice Filtra.AI (dado próprio, competência e fonte), em vez de texto
 * genérico. É o ativo que motores generativos podem citar.
 *
 * Uso:
 *   node scripts/sync-indice-snapshot.mjs           # grava o snapshot
 *   node scripts/sync-indice-snapshot.mjs --check   # falha se estiver desatualizado
 *
 * No build da Vercel o diretório ../indice pode não existir; nesse caso o script
 * apenas ignora e usa o JSON já commitado.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const frontendDir = path.resolve(import.meta.dirname, '..');
const indiceDataDir = path.resolve(frontendDir, '..', 'indice', 'data');
const target = path.resolve(frontendDir, 'src', 'generated', 'indice-snapshot.json');
const checkOnly = process.argv.includes('--check');

const ESTADOS = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará',
  DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão',
  MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará',
  PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro',
  RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima',
  SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins',
};

if (!existsSync(indiceDataDir)) {
  // Build da Vercel: o app do Índice não faz parte do contexto do projeto.
  console.log('Skipping Índice snapshot: ../indice/data is not available.');
  process.exit(0);
}

const meta = JSON.parse(readFileSync(path.join(indiceDataDir, 'meta.json'), 'utf8'));
const statsDir = path.join(indiceDataDir, 'stats');
const stats = {};
for (const file of readdirSync(statsDir)) {
  if (!file.endsWith('.json')) continue;
  stats[file.replace(/\.json$/, '')] = JSON.parse(readFileSync(path.join(statsDir, file), 'utf8'));
}

const segmentos = new Map(
  meta.segmentos.map((s) => [
    s.slug,
    {
      nome: s.nome,
      curto: s.curto,
      ativos: 0,
      municipiosComPagina: 0,
      estados: 0,
      topEstados: [],
    },
  ]),
);
const porEstado = new Map(meta.segmentos.map((s) => [s.slug, new Map()]));
const porEstadoTodos = new Map();
const municipiosComPagina = new Map(meta.segmentos.map((s) => [s.slug, new Set()]));
let ativosTodos = 0;
const municipiosTodos = new Set();
const estadosTodos = new Set();
// Contagem de URLs indexáveis do app do Índice (/indice): 4 páginas base
// (home, metodologia e os dois hubs de ranking), 1 por UF, 1 por município,
// 1 por célula município×segmento acima do mínimo e as páginas de ranking.
// Precisa espelhar indice/src/lib/data.ts (iterarCaminhos). O índice central de
// sitemaps usa esse total para saber quantos shards existem em /indice/sitemap/.
const ufsComPagina = new Set();
let celulasComPagina = 0;

for (const [uf, municipios] of Object.entries(stats)) {
  for (const [municipio, porSegmento] of Object.entries(municipios)) {
    for (const [slug, registro] of Object.entries(porSegmento)) {
      const segmento = segmentos.get(slug);
      if (!segmento) continue;
      segmento.ativos += registro.a;
      ativosTodos += registro.a;
      const mapa = porEstado.get(slug);
      mapa.set(uf, (mapa.get(uf) || 0) + registro.a);
      porEstadoTodos.set(uf, (porEstadoTodos.get(uf) || 0) + registro.a);
      if (registro.a >= meta.minimoParaIndexar) {
        municipiosComPagina.get(slug).add(`${uf}/${municipio}`);
        municipiosTodos.add(`${uf}/${municipio}`);
        ufsComPagina.add(uf);
        celulasComPagina += 1;
      }
      if (registro.a > 0) estadosTodos.add(uf);
    }
  }
}

for (const [slug, segmento] of segmentos) {
  const mapa = porEstado.get(slug);
  segmento.estados = [...mapa.values()].filter((total) => total > 0).length;
  segmento.municipiosComPagina = municipiosComPagina.get(slug).size;
  segmento.topEstados = [...mapa.entries()]
    .filter(([, ativos]) => ativos > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([uf, ativos]) => ({ uf, nome: ESTADOS[uf] || uf, ativos }));
}

// Rankings de aberturas: mesma regra de indice/scripts/lib/rankings.mjs.
const { anosPublicados, calcularRanking, podePublicar } = await import(
  new URL('../../indice/scripts/lib/rankings.mjs', import.meta.url).href
);
let rankingsAberturas = 0;
for (const seg of meta.segmentos) {
  for (const ano of anosPublicados(meta, stats, seg.slug)) {
    if (podePublicar(calcularRanking(stats, seg.slug, ano))) rankingsAberturas += 1;
  }
}

// Rankings de ativos: nacional por segmento + UF com pelo menos 10 municípios
// publicados (espelha MIN_MUNICIPIOS_RANKING_UF em indice/src/lib/data.ts).
const MIN_MUNICIPIOS_RANKING_UF = 10;
let rankingsAtivosSegmentos = 0;
let rankingsAtivosUF = 0;
for (const seg of meta.segmentos) {
  const porUF = new Map();
  for (const [uf, muns] of Object.entries(stats)) {
    for (const regs of Object.values(muns)) {
      const reg = regs[seg.slug];
      if (reg && reg.a >= meta.minimoParaIndexar) porUF.set(uf, (porUF.get(uf) || 0) + 1);
    }
  }
  if ([...porUF.values()].reduce((total, qtd) => total + qtd, 0) > 0) rankingsAtivosSegmentos += 1;
  for (const qtd of porUF.values()) if (qtd >= MIN_MUNICIPIOS_RANKING_UF) rankingsAtivosUF += 1;
}

// Piloto dos EUA (indice/data-us): mesma regra de indexação de indice/src/lib/us.ts#usCaminhos.
function contarUrlsEUA() {
  const dir = path.resolve(frontendDir, '..', 'indice', 'data-us');
  if (!existsSync(path.join(dir, 'meta.json'))) return 0;
  const usMeta = JSON.parse(readFileSync(path.join(dir, 'meta.json'), 'utf8'));
  const condados = new Set(JSON.parse(readFileSync(path.join(dir, 'counties.json'), 'utf8')).map((c) => `${c.state}/${c.slug}`));
  let total = 2; // /us e /us/methodology
  for (const file of readdirSync(path.join(dir, 'stats'))) {
    if (!file.endsWith('.json')) continue;
    const sigla = file.replace(/\.json$/, '');
    const porCondado = JSON.parse(readFileSync(path.join(dir, 'stats', file), 'utf8'));
    let estado = 0;
    for (const [slug, porSeg] of Object.entries(porCondado)) {
      if (!condados.has(`${sigla}/${slug}`)) continue;
      const segs = usMeta.segmentos.filter((sg) => typeof porSeg[sg.slug]?.e === 'number' && porSeg[sg.slug].e >= usMeta.minimoParaIndexar).length;
      if (segs) estado += 1 + segs;
    }
    if (estado) total += 1 + estado;
  }
  return total;
}

// Piloto do Reino Unido (indice/data-uk): mesma regra de indice/src/lib/uk.ts#ukCaminhos.
function contarUrlsUK() {
  const dir = path.resolve(frontendDir, '..', 'indice', 'data-uk');
  if (!existsSync(path.join(dir, 'meta.json'))) return 0;
  const ukMeta = JSON.parse(readFileSync(path.join(dir, 'meta.json'), 'utf8'));
  const autoridades = new Set(JSON.parse(readFileSync(path.join(dir, 'authorities.json'), 'utf8')).map((a) => `${a.nation}/${a.slug}`));
  let total = 2; // /uk e /uk/methodology
  for (const file of readdirSync(path.join(dir, 'stats'))) {
    if (!file.endsWith('.json')) continue;
    const nacao = file.replace(/\.json$/, '');
    const porAuth = JSON.parse(readFileSync(path.join(dir, 'stats', file), 'utf8'));
    let n = 0;
    for (const [slug, porSeg] of Object.entries(porAuth)) {
      if (!autoridades.has(`${nacao}/${slug}`)) continue;
      const segs = ukMeta.segmentos.filter((sg) => porSeg[sg.slug] && porSeg[sg.slug].e >= ukMeta.minimoParaIndexar).length;
      if (segs) n += 1 + segs;
    }
    if (n) total += 1 + n;
  }
  return total;
}

// Países genéricos FR/IE/SG (indice/data-{fr,ie,sg}/meta.json): mesma regra de
// indice/src/lib/paises.ts — home, metodologia, regiões e células publicáveis.
function contarUrlsPaisGenerico(codigo) {
  const dir = path.resolve(frontendDir, '..', 'indice', `data-${codigo}`);
  if (!existsSync(path.join(dir, 'meta.json'))) return 0;
  const metaPais = JSON.parse(readFileSync(path.join(dir, 'meta.json'), 'utf8'));
  const minimo = metaPais.minimo ?? metaPais.minimoParaIndexar ?? 1;
  const regioes = new Set((metaPais.regioes || []).map((r) => r.slug));
  const segmentos = new Set((metaPais.segmentos || []).map((sg) => sg.slug));
  const regioesComPagina = new Set();
  let celulas = 0;
  for (const [regiao, porSeg] of Object.entries(metaPais.stats || {})) {
    if (!regioes.has(regiao)) continue;
    for (const [seg, reg] of Object.entries(porSeg || {})) {
      if (!segmentos.has(seg) || !Number.isInteger(reg?.e) || reg.e < minimo) continue;
      regioesComPagina.add(regiao);
      celulas += 1;
    }
  }
  return celulas ? 2 + regioesComPagina.size + celulas : 0;
}

// Poda do /indice/ (indice/src/lib/poda.ts): o snapshot conta URLs PUBLICADAS,
// não URLs que os dados gerariam. Lote 1 ativo zera as estrangeiras; lotes 2
// e 3 (desligados) manteriam só os 39 hubs BR + exceções com backlink
// editorial verificado (hoje nenhuma).
const { PODA_LOTE1_ATIVA, PODA_LOTE2_ATIVA, PODA_LOTE3_ATIVA, PODA_TOTAL_ATIVA, EXCECOES_PODA, loteDoCaminho } =
  await import(new URL('../../indice/scripts/lib/poda.mjs', import.meta.url).href);

// Base: /, /metodologia, /rankings/ativos e /rankings/aberturas (esta última
// sai no lote 2).
const paginasBase = PODA_LOTE2_ATIVA ? 3 : 4;
const urlsEUA = PODA_LOTE1_ATIVA ? 0 : contarUrlsEUA();
const urlsUK = PODA_LOTE1_ATIVA ? 0 : contarUrlsUK();
const urlsGenericos = Object.fromEntries(
  ['fr', 'ie', 'sg'].map((codigo) => [codigo, PODA_LOTE1_ATIVA ? 0 : contarUrlsPaisGenerico(codigo)]),
);
// Lote 2: município e rankings UF/aberturas só sobrevivem como exceção.
// Lote 3: célula município×segmento só sobrevive como exceção.
const urlsMunicipios = PODA_LOTE2_ATIVA
  ? EXCECOES_PODA.filter((c) => loteDoCaminho(c) === 2 && c.split('/').filter(Boolean).length === 2).length
  : municipiosTodos.size;
const urlsCelulas = PODA_LOTE3_ATIVA
  ? EXCECOES_PODA.filter((c) => loteDoCaminho(c) === 3).length
  : celulasComPagina;
const urlsRankingsAtivosUF = PODA_LOTE2_ATIVA
  ? EXCECOES_PODA.filter((c) => c.startsWith('/rankings/ativos/') && c.split('/').filter(Boolean).length === 4).length
  : rankingsAtivosUF;
const urlsRankingsAberturas = PODA_LOTE2_ATIVA
  ? EXCECOES_PODA.filter((c) => c.startsWith('/rankings/aberturas/')).length
  : rankingsAberturas;
const totalUrls =
  paginasBase +
  urlsEUA +
  urlsUK +
  Object.values(urlsGenericos).reduce((t, n) => t + n, 0) +
  ufsComPagina.size +
  urlsMunicipios +
  urlsCelulas +
  urlsRankingsAberturas +
  rankingsAtivosSegmentos +
  urlsRankingsAtivosUF;

// Remoção total (25/12/2026): nenhuma URL do Índice publicada (exceções: nenhuma).
const urlsPublicadas = PODA_TOTAL_ATIVA
  ? { base: 0, ufs: 0, municipios: 0, celulas: 0, rankingsAberturas: 0, rankingsAtivosSegmentos: 0, rankingsAtivosUF: 0, hubsCore: 0, eua: 0, uk: 0, fr: 0, ie: 0, sg: 0, total: 0 }
  : null;
const snapshot = {
  competencia: meta.competencia,
  geradoEm: meta.geradoEm,
  minimoParaIndexar: meta.minimoParaIndexar,
  fonte: meta.fonte,
  todos: {
    ativos: ativosTodos,
    municipiosComPagina: municipiosTodos.size,
    estados: estadosTodos.size,
    segmentos: segmentos.size,
    topEstados: [...porEstadoTodos.entries()]
      .filter(([, ativos]) => ativos > 0)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 5)
      .map(([uf, ativos]) => ({ uf, nome: ESTADOS[uf] || uf, ativos })),
  },
  // URLs indexáveis publicadas em https://filtraai.com/indice — a mesma conta de
  // indice/src/lib/data.ts#todosOsCaminhos. O sitemap central usa `total` para
  // decidir quantos shards /indice/sitemap/<n>.xml existem.
  urls: urlsPublicadas ?? {
    base: paginasBase,
    ufs: ufsComPagina.size,
    municipios: urlsMunicipios,
    celulas: urlsCelulas,
    rankingsAberturas: urlsRankingsAberturas,
    rankingsAtivosSegmentos,
    rankingsAtivosUF: urlsRankingsAtivosUF,
    hubsCore: PODA_LOTE2_ATIVA ? paginasBase + ufsComPagina.size + rankingsAtivosSegmentos : Math.min(1000, totalUrls),
    eua: urlsEUA,
    uk: urlsUK,
    ...urlsGenericos,
    total: totalUrls,
  },
  segmentos: Object.fromEntries(segmentos),
};

const json = `${JSON.stringify(snapshot, null, 2)}\n`;

if (checkOnly) {
  if (!existsSync(target)) {
    console.error(`Índice snapshot ausente: ${path.relative(frontendDir, target)}. Rode npm run sync:indice.`);
    process.exit(1);
  }
  const atual = JSON.parse(readFileSync(target, 'utf8'));
  if (JSON.stringify(atual) !== JSON.stringify(snapshot)) {
    console.error('Índice snapshot desatualizado em relação a indice/data. Rode npm run sync:indice e commite o JSON.');
    process.exit(1);
  }
  console.log('Índice snapshot em dia com indice/data.');
  process.exit(0);
}

mkdirSync(path.dirname(target), { recursive: true });
writeFileSync(target, json, 'utf8');
console.log(
  `Índice snapshot: competência ${snapshot.competencia}, ${snapshot.todos.ativos} ativos, ` +
    `${snapshot.todos.municipiosComPagina} municípios com página, ${segmentos.size} segmentos.`,
);
