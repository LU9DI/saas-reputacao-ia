#!/usr/bin/env node
// Materializa os sitemaps do Índice como arquivos estáticos.
//
//   node scripts/build-static-sitemaps.mjs            # grava em .static-sitemaps/
//   node scripts/build-static-sitemaps.mjs --check    # valida sem publicar nada
//   node scripts/build-static-sitemaps.mjs --out=DIR
//
// --out deve resolver dentro de indice/ ou do diretório temporário do sistema.
// Não pode ser raiz, symlink ou diretório externo. Se DIR já existir, só pode
// conter sitemap-index.xml e shards sitemap-N.xml contíguos; qualquer outra
// entrada faz o script recusar antes de remover. --check nunca remove nada.
//
// Uso pretendido: publicar o diretório gerado em um host estático (Pages/R2/KV)
// e apontar a rota /indice/sitemap*/*.xml para ele, de modo que o sitemap deixe
// de depender do processo Node do Render. O app continua sendo a fonte de
// verdade; este artefato é a materialização dela.
//
// Não faz rede, não publica e não altera dados.

import { mkdirSync, readFileSync, readdirSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { anosPublicados, calcularRanking, podePublicar } from './lib/rankings.mjs';
import { PODA_LOTE2_ATIVA } from './lib/poda.mjs';
import { validarDestino } from './lib/output-dir.mjs';
import {
  caminhosIndexaveis,
  caminhosUS,
  caminhosUK,
  caminhosPais,
  PAISES_GENERICOS,
  criarLastmodDe,
  dividirShardsPorPais,
  lerEstadosUS,
  validarArtefato,
  xmlSitemapIndex,
  xmlUrlset,
  POR_ARQUIVO,
} from './lib/static-sitemaps.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dirDados = path.resolve(process.env.INDICE_DATA_DIR || path.join(raiz, 'data'));
const apenasChecar = process.argv.includes('--check');
const argOut = process.argv.find((a) => a.startsWith('--out='));
const dirSaida = path.resolve(argOut ? argOut.slice('--out='.length) : path.join(raiz, '.static-sitemaps'));

const ler = (arquivo) => JSON.parse(readFileSync(path.join(dirDados, arquivo), 'utf8'));
const falhar = (mensagem) => {
  console.error(`[static-sitemaps] ${mensagem}`);
  process.exit(1);
};

if (!existsSync(path.join(dirDados, 'meta.json'))) falhar(`dados ausentes em ${dirDados} (falta meta.json).`);

const meta = ler('meta.json');
const municipios = ler('municipios.json');
const stats = {};
for (const arquivo of readdirSync(path.join(dirDados, 'stats')).filter((f) => /^[A-Z]{2}\.json$/.test(f))) {
  stats[arquivo.slice(0, 2)] = JSON.parse(readFileSync(path.join(dirDados, 'stats', arquivo), 'utf8'));
}
const lastmodMapa = existsSync(path.join(dirDados, 'lastmod.json')) ? ler('lastmod.json') : {};

const rankings = { anosPublicados, calcularRanking, podePublicar };
const caminhosBR = caminhosIndexaveis({ meta, municipios, stats, rankings });

// Piloto dos EUA (opcional): `data-us/` é a fonte que o app lê via src/lib/us.ts.
const dirUS = path.resolve(process.env.INDICE_US_DATA_DIR || path.join(raiz, 'data-us'));
let caminhosEUA = [];
let usGeradoEm = null;
if (existsSync(path.join(dirUS, 'meta.json'))) {
  const metaUS = JSON.parse(readFileSync(path.join(dirUS, 'meta.json'), 'utf8'));
  const counties = JSON.parse(readFileSync(path.join(dirUS, 'counties.json'), 'utf8'));
  const statsUS = {};
  for (const arquivo of readdirSync(path.join(dirUS, 'stats')).filter((f) => /^[A-Z]{2}\.json$/.test(f))) {
    statsUS[arquivo.slice(0, 2)] = JSON.parse(readFileSync(path.join(dirUS, 'stats', arquivo), 'utf8'));
  }
  const estados = lerEstadosUS(readFileSync(path.join(raiz, 'src/lib/us-states.ts'), 'utf8'));
  caminhosEUA = caminhosUS({ meta: metaUS, counties, stats: statsUS, estados });
  usGeradoEm = metaUS.geradoEm;
} else {
  console.warn('[static-sitemaps] aviso: data-us/ ausente; apenas as URLs do Brasil foram geradas.');
}

// Piloto do Reino Unido (opcional): `data-uk/` é a fonte que o app lê via src/lib/uk.ts.
const dirUK = path.resolve(process.env.INDICE_UK_DATA_DIR || path.join(raiz, 'data-uk'));
let caminhosUKLista = [];
let ukGeradoEm = null;
if (existsSync(path.join(dirUK, 'meta.json'))) {
  const metaUK = JSON.parse(readFileSync(path.join(dirUK, 'meta.json'), 'utf8'));
  const authorities = JSON.parse(readFileSync(path.join(dirUK, 'authorities.json'), 'utf8'));
  const statsUK = {};
  for (const arquivo of readdirSync(path.join(dirUK, 'stats')).filter((f) => /^[a-z-]+\.json$/.test(f))) {
    statsUK[arquivo.replace(/\.json$/, '')] = JSON.parse(readFileSync(path.join(dirUK, 'stats', arquivo), 'utf8'));
  }
  caminhosUKLista = caminhosUK({ meta: metaUK, authorities, stats: statsUK });
  ukGeradoEm = metaUK.geradoEm;
}

// Países genéricos FR/IE/SG (opcionais): um único data-{codigo}/meta.json,
// mesma fonte que o app lê via src/lib/paises.ts.
const caminhosGenericos = [];
const geradoEmPorPais = {};
for (const codigo of PAISES_GENERICOS) {
  const dirPais = path.resolve(process.env[`INDICE_${codigo.toUpperCase()}_DATA_DIR`] || path.join(raiz, `data-${codigo}`));
  if (!existsSync(path.join(dirPais, 'meta.json'))) continue;
  const metaPais = JSON.parse(readFileSync(path.join(dirPais, 'meta.json'), 'utf8'));
  caminhosGenericos.push(...caminhosPais(codigo, metaPais));
  geradoEmPorPais[codigo] = metaPais.geradoEm;
}

const caminhos = [...caminhosBR, ...caminhosEUA, ...caminhosUKLista, ...caminhosGenericos];
const shards = dividirShardsPorPais(caminhos, POR_ARQUIVO);
const lastmodBrasil = criarLastmodDe(lastmodMapa, meta.geradoEm);
const lastmodDe = (p) => {
  if (p.startsWith('/us') && usGeradoEm) return usGeradoEm;
  if (p.startsWith('/uk') && ukGeradoEm) return ukGeradoEm;
  for (const codigo of PAISES_GENERICOS) {
    if ((p === `/${codigo}` || p.startsWith(`/${codigo}/`)) && geradoEmPorPais[codigo]) return geradoEmPorPais[codigo];
  }
  return lastmodBrasil(p);
};
// Folhas segmentadas de descoberta (hubs-core/entities-tier1/longtail): partição
// exata gerada em runtime por src/lib/caminhos.ts e servida pela origem/cache do
// Worker. Desde 20/12/2026 são o ÚNICO conjunto declarado no índice: os shards
// por país cobrem as mesmas URLs e declarar os dois fazia o GSC contar cada
// URL duas vezes. Os arquivos por país continuam gerados no artefato (acesso
// direto e validação interna), só não são listados. Contagem derivada do
// total, como no frontend; no estado final da poda (total <= 1.000) só
// hubs-core-0 existe.
const folhasSegmentadas =
  caminhos.length === 0
    ? [] // remoção total 25/12/2026: nenhum shard do Índice declarado
    : caminhos.length <= 1000
      ? ['hubs-core-0']
    : [
        'hubs-core-0',
        ...Array.from({ length: Math.max(1, Math.ceil((caminhos.length * 0.125) / POR_ARQUIVO)) }, (_, i) => `entities-tier1-${i}`),
        ...Array.from(
          { length: Math.max(1, Math.ceil((caminhos.length - (PODA_LOTE2_ATIVA ? 39 : 1000) - Math.ceil(caminhos.length * 0.125)) / POR_ARQUIVO)) },
          (_, i) => `longtail-${i}`,
        ),
      ];
const xmlIndex = xmlSitemapIndex(folhasSegmentadas, meta.geradoEm);

const erros = validarArtefato({ caminhos, shards, xmlIndex, porArquivo: POR_ARQUIVO, lastmodDe, folhasSegmentadas });

// Coerência com o snapshot que o site principal usa para declarar os shards.
// Divergência aqui significa que o índice central passaria a apontar para um
// sitemap/quantidade diferente do artefato publicado.
const caminhoSnapshot = path.resolve(raiz, '..', 'frontend', 'src', 'generated', 'indice-snapshot.json');
if (existsSync(caminhoSnapshot)) {
  const snapshot = JSON.parse(readFileSync(caminhoSnapshot, 'utf8'));
  if (snapshot.urls?.total !== caminhos.length) {
    erros.push(`snapshot.urls.total=${snapshot.urls?.total} != ${caminhos.length} URLs deste artefato`);
  }
  if (snapshot.competencia !== meta.competencia) {
    erros.push(`snapshot.competencia=${snapshot.competencia} != meta.competencia=${meta.competencia}`);
  }
  const urlsUS = snapshot.urls?.eua ?? 0;
  const urlsUK = snapshot.urls?.uk ?? snapshot.urls?.reinoUnido ?? 0;
  const urlsGenericos = PAISES_GENERICOS.map((codigo) => snapshot.urls?.[codigo] ?? 0);
  const urlsBR = Math.max(0, (snapshot.urls?.total ?? 0) - urlsUS - urlsUK - urlsGenericos.reduce((t, n) => t + n, 0));
  const shardsEsperados =
    [urlsBR, urlsUS, urlsUK, ...urlsGenericos].reduce((t, n) => t + (n ? Math.ceil(n / POR_ARQUIVO) : 0), 0) || 1;
  if (shardsEsperados !== shards.length) {
    erros.push(`snapshot implica ${shardsEsperados} shards, artefato tem ${shards.length}`);
  }
} else {
  console.warn(`[static-sitemaps] aviso: ${caminhoSnapshot} ausente; coerência com o índice central não verificada.`);
}

const resumo = {
  competencia: meta.competencia,
  geradoEm: meta.geradoEm,
  shards: shards.map((shard) => ({ nome: shard.nome, pais: shard.pais, idioma: shard.idioma, urls: shard.caminhos.length, bytes: Buffer.byteLength(xmlUrlset(shard.caminhos, lastmodDe)) })),
  total: caminhos.length,
  porArquivo: POR_ARQUIVO,
};

if (erros.length) {
  console.error(`[static-sitemaps] artefato inválido (${erros.length}):`);
  for (const erro of erros.slice(0, 20)) console.error(` - ${erro}`);
  process.exit(1);
}

if (apenasChecar) {
  const existentes = existsSync(dirSaida) ? readdirSync(dirSaida).filter((f) => f.endsWith('.xml')) : [];
  if (!existentes.length) falhar(`--check exige artefato prévio em ${dirSaida} (rode sem --check antes).`);
  const assinatura = (conteudo) => Buffer.from(conteudo).length;
  const divergencias = [];
  const esperadoArquivos = { 'sitemap-index.xml': xmlIndex };
  shards.forEach((shard) => {
    esperadoArquivos[`sitemap-${shard.nome}.xml`] = xmlUrlset(shard.caminhos, lastmodDe);
  });
  for (const [nome, conteudo] of Object.entries(esperadoArquivos)) {
    const destino = path.join(dirSaida, nome);
    if (!existsSync(destino)) {
      divergencias.push(`${nome} ausente no artefato`);
      continue;
    }
    const atual = readFileSync(destino, 'utf8');
    if (atual !== conteudo) {
      divergencias.push(`${nome} divergente (artefato ${assinatura(atual)} B, base ${assinatura(conteudo)} B)`);
    }
  }
  if (divergencias.length) {
    console.error('[static-sitemaps] artefato desatualizado em relação a data/:');
    for (const d of divergencias) console.error(` - ${d}`);
    console.error('Rode `npm run sitemaps:static` e versione o artefato publicado.');
    process.exit(1);
  }
  console.log(`[static-sitemaps] artefato íntegro e atualizado: ${resumo.total} URLs em ${shards.length} shards.`);
  process.exit(0);
}

validarDestino(dirSaida, raiz, 'sitemaps');
rmSync(dirSaida, { recursive: true, force: true });
mkdirSync(dirSaida, { recursive: true });
writeFileSync(path.join(dirSaida, 'sitemap-index.xml'), xmlIndex, 'utf8');
shards.forEach((shard) => writeFileSync(path.join(dirSaida, `sitemap-${shard.nome}.xml`), xmlUrlset(shard.caminhos, lastmodDe), 'utf8'));

console.log(JSON.stringify(resumo, null, 1));
console.log(`[static-sitemaps] gravado em ${dirSaida}`);
