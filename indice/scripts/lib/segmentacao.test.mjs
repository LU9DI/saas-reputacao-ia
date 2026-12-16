// Contrato da segmentação de descoberta (hubs-core/entities-tier1/longtail).
// Recomputa a partição a partir dos dados publicados (mesma regra de
// src/lib/caminhos.ts) e trava: faixas de tamanho, trava anti-página-fina
// e âncoras descritivas nos templates de célula.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ler = (rel) => readFileSync(path.join(raiz, rel), 'utf8');
const lerJson = (rel) => JSON.parse(ler(rel));

function celulasPorPais() {
  const paises = {};
  const meta = lerJson('data/meta.json');
  const br = [];
  for (const arq of readdirSync(path.join(raiz, 'data/stats')).filter((f) => /^[A-Z]{2}\.json$/.test(f))) {
    const stats = lerJson(`data/stats/${arq}`);
    for (const porSeg of Object.values(stats))
      for (const reg of Object.values(porSeg)) if (reg.a >= meta.minimoParaIndexar) br.push(reg.a);
  }
  paises.br = br;
  for (const [codigo, dir] of [['us', 'data-us'], ['uk', 'data-uk']]) {
    if (!existsSync(path.join(raiz, dir, 'meta.json'))) continue;
    const m = lerJson(`${dir}/meta.json`);
    const lista = [];
    for (const arq of readdirSync(path.join(raiz, dir, 'stats')).filter((f) => f.endsWith('.json'))) {
      const stats = lerJson(`${dir}/stats/${arq}`);
      for (const porSeg of Object.values(stats))
        for (const reg of Object.values(porSeg))
          if (typeof reg.e === 'number' && reg.e >= m.minimoParaIndexar) lista.push(reg.e);
    }
    paises[codigo] = lista;
  }
  for (const codigo of ['fr', 'ie', 'sg']) {
    const dir = `data-${codigo}`;
    if (!existsSync(path.join(raiz, dir, 'meta.json'))) continue;
    const m = lerJson(`${dir}/meta.json`);
    const lista = [];
    for (const porSeg of Object.values(m.stats ?? {}))
      for (const reg of Object.values(porSeg))
        if (Number.isInteger(reg.e) && reg.e >= m.minimo) lista.push(reg.e);
    paises[codigo] = lista;
  }
  return paises;
}

test('tier1 = top 12,5% das células por país, sem página fina (score >= 50)', () => {
  const paises = celulasPorPais();
  let tier1 = 0;
  let finasSeguradas = 0;
  for (const lista of Object.values(paises)) {
    lista.sort((a, b) => b - a);
    const cota = Math.round(lista.length * 0.125);
    tier1 += lista.slice(0, cota).filter((score) => score >= 50).length;
    finasSeguradas += lista.filter((score) => score < 50).length;
  }
  assert.ok(tier1 >= 15000 && tier1 <= 25000, `entities-tier1=${tier1} fora de 15-25 mil`);
  assert.ok(finasSeguradas > 50000, `finas seguradas=${finasSeguradas}`);
});

test('runtime declara as três folhas sem remover shards por país', () => {
  const fonte = ler('src/lib/caminhos.ts');
  for (const nome of ['hubs-core', 'entities-tier1', 'longtail', 'LIMIAR_ANTI_FINA = 50', 'ALVO_HUBS_CORE = 1000'])
    assert.ok(fonte.includes(nome), `caminhos.ts deve conter ${nome}`);
  assert.match(fonte, /for \(const pais of PAISES\)/, 'shards por país continuam existindo');
  assert.ok(!/priority|changefreq/.test(fonte.replace(/sem priority\/changefreq/g, '')), 'sem priority/changefreq');
});

test('templates de célula: relacionados com trava anti-fina e âncora descritiva', () => {
  const br = ler('src/app/(br)/[uf]/[municipio]/[segmento]/page.tsx');
  assert.match(br, /outrosSegmentos\.filter\(\(\{ reg: rr \}\) => rr\.a >= 50\)\.slice\(0, 6\)/);
  assert.match(br, /\{seg\.nome\} em \{m\.nome\}/);
  assert.match(br, /\{s\.nome\} em \{mun\.nome\}/);
  const us = ler('src/app/(us)/us/[state]/[county]/[segment]/page.tsx');
  assert.match(us, /x\.e >= 50/);
  assert.match(us, /\{seg\.nome\} in \{c\.nome\}/);
  const uk = ler('src/app/(uk)/uk/[nation]/[authority]/[segment]/page.tsx');
  assert.match(uk, /x\.e >= 50/);
  assert.match(uk, /\{seg\.nome\} in \{c\.nome\}/);
  const generico = ler('src/components/PaisPaginas.tsx');
  assert.match(generico, /topRegioes\.filter\(\(\{ e \}\) => e >= 50\)\.slice\(0, 6\)/);
  assert.match(generico, /outros\.filter\(\(c\) => c\.reg\.e >= 50\)\.slice\(0, 6\)/);
});
