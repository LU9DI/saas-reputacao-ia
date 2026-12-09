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
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { anosPublicados, calcularRanking, podePublicar } from './lib/rankings.mjs';
import { validarDestino } from './lib/output-dir.mjs';
import {
  caminhosIndexaveis,
  caminhosUS,
  caminhosUK,
  criarLastmodDe,
  dividirShards,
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
const argRelease = process.argv.find((a) => a.startsWith('--release-id='));
const releaseId = argRelease ? argRelease.slice('--release-id='.length) : null;
if (releaseId && !/^[A-Za-z0-9][A-Za-z0-9._-]{2,79}$/.test(releaseId)) falhar('release-id inválido; use 3–80 caracteres alfanuméricos, ponto, hífen ou underscore.');
if (apenasChecar && !releaseId) console.warn('[static-sitemaps] --check legado; para validar release versionada, informe --release-id.');
const dirSaida = path.resolve(argOut ? argOut.slice('--out='.length) : path.join(raiz, '.static-sitemaps'));
const dirArtefato = releaseId ? path.join(dirSaida, 'releases', releaseId) : dirSaida;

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

const caminhos = [...caminhosBR, ...caminhosEUA, ...caminhosUKLista];
const shards = dividirShards(caminhos, POR_ARQUIVO);
const lastmodBrasil = criarLastmodDe(lastmodMapa, meta.geradoEm);
// US: a página não tem lastmod por página; usa a data de geração da base, como o app.
const lastmodDe = (p) => (p.startsWith('/us') && usGeradoEm ? usGeradoEm : p.startsWith('/uk') && ukGeradoEm ? ukGeradoEm : lastmodBrasil(p));
const xmlIndex = xmlSitemapIndex(shards.length, meta.geradoEm, releaseId);

const erros = validarArtefato({ caminhos, shards, xmlIndex, porArquivo: POR_ARQUIVO, lastmodDe, releaseId });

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
  const shardsEsperados = Math.max(1, Math.ceil((snapshot.urls?.total ?? 0) / POR_ARQUIVO));
  if (shardsEsperados !== shards.length) {
    erros.push(`snapshot implica ${shardsEsperados} shards, artefato tem ${shards.length}`);
  }
} else {
  console.warn(`[static-sitemaps] aviso: ${caminhoSnapshot} ausente; coerência com o índice central não verificada.`);
}

const resumo = {
  competencia: meta.competencia,
  geradoEm: meta.geradoEm,
  shards: shards.map((shard, id) => ({ id, urls: shard.length, bytes: Buffer.byteLength(xmlUrlset(shard, lastmodDe)) })),
  total: caminhos.length,
  porArquivo: POR_ARQUIVO,
};

if (erros.length) {
  console.error(`[static-sitemaps] artefato inválido (${erros.length}):`);
  for (const erro of erros.slice(0, 20)) console.error(` - ${erro}`);
  process.exit(1);
}

const esperadoArquivos = { 'sitemap-index.xml': xmlIndex };
shards.forEach((shard, id) => {
  esperadoArquivos[releaseId ? `sitemap/${id}.xml` : `sitemap-${id}.xml`] = xmlUrlset(shard, lastmodDe);
});
const prefixoKV = releaseId ? `releases/${releaseId}/` : '';
const objetosManifesto = Object.entries(esperadoArquivos).map(([nome, conteudo]) => ({
  key: `${prefixoKV}${nome}`,
  sha256: createHash('sha256').update(conteudo, 'utf8').digest('hex'),
  bytes: Buffer.byteLength(conteudo),
}));
const manifesto = releaseId ? {
  schema_version: 1,
  release_id: releaseId,
  created_at: meta.geradoEm,
  previous_release_id: null,
  index_key: `${prefixoKV}sitemap-index.xml`,
  shard_count: shards.length,
  total_urls: caminhos.length,
  objects: objetosManifesto,
} : null;
if (manifesto) esperadoArquivos['manifest.json'] = `${JSON.stringify(manifesto, null, 2)}\\n`;

if (apenasChecar) {
  const assinatura = (conteudo) => Buffer.from(conteudo).length;
  const divergencias = [];
  for (const [nome, conteudo] of Object.entries(esperadoArquivos)) {
    const destino = path.join(dirArtefato, nome);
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

if (releaseId) {
  // Releases são imutáveis: nunca apague o diretório pai nem reutilize um ID.
  if (existsSync(dirSaida)) falhar(`--release-id exige raiz de saída nova e vazia: ${dirSaida}`);
  validarDestino(dirSaida, raiz, 'sitemaps');
  mkdirSync(dirArtefato, { recursive: true });
} else {
  validarDestino(dirSaida, raiz, 'sitemaps');
  rmSync(dirSaida, { recursive: true, force: true });
  mkdirSync(dirSaida, { recursive: true });
}
for (const [nome, conteudo] of Object.entries(esperadoArquivos)) {
  const destino = path.join(dirArtefato, nome);
  mkdirSync(path.dirname(destino), { recursive: true });
  writeFileSync(destino, conteudo, 'utf8');
}

console.log(JSON.stringify({ ...resumo, releaseId, manifesto }, null, 1));
console.log(`[static-sitemaps] gravado em ${dirArtefato}`);
