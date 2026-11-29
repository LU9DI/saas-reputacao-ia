import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { caminhosDoDataset, executarExportacao, filtrarCaminhosNovos, montarArquivosExportacao } from './export-urls-gsc.mjs';

const tmp = () => mkdtempSync(path.join(os.tmpdir(), 'gsc-export-fixture-'));
const cleanup = (dir) => rmSync(dir, { recursive: true, force: true });

function criarRaiz(dir) {
  mkdirSync(path.join(dir, 'src', 'lib'), { recursive: true });
  const estados = Array.from({ length: 51 }, (_, i) => {
    const sigla = i === 0 ? 'CA' : String.fromCharCode(65 + Math.floor((i - 1) / 26)) + String.fromCharCode(65 + ((i - 1) % 26));
    const nome = i === 0 ? 'California' : `State ${i}`;
    return `  ${sigla}: '${nome}',`;
  }).join('\n');
  writeFileSync(path.join(dir, 'src', 'lib', 'us-states.ts'), estados);
}

function criarBR(dir) {
  mkdirSync(path.join(dir, 'stats'), { recursive: true });
  writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({
    competencia: '2026-10', geradoEm: '2026-11-01', minimoParaIndexar: 10,
    segmentos: [{ slug: 'restaurants', nome: 'Restaurantes', curto: 'restaurantes' }],
  }));
  writeFileSync(path.join(dir, 'municipios.json'), JSON.stringify([
    { uf: 'SP', slug: 'sao-paulo', nome: 'São Paulo' },
  ]));
  writeFileSync(path.join(dir, 'lastmod.json'), '{}');
  writeFileSync(path.join(dir, 'subclasses.json'), '{}');
  writeFileSync(path.join(dir, 'stats', 'SP.json'), JSON.stringify({
    'sao-paulo': { restaurants: { a: 120, ano: { '2024': 130 } } },
  }));
}

function criarUS(dir) {
  mkdirSync(path.join(dir, 'stats'), { recursive: true });
  writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({
    minimoParaIndexar: 10,
    segmentos: [{ slug: 'restaurants-and-bars' }, { slug: 'auto-repair-shops' }],
  }));
  writeFileSync(path.join(dir, 'counties.json'), JSON.stringify([
    { state: 'CA', slug: 'los-angeles-county', nome: 'Los Angeles County' },
  ]));
  writeFileSync(path.join(dir, 'stats', 'CA.json'), JSON.stringify({
    'los-angeles-county': {
      'restaurants-and-bars': { e: 4200 },
      'auto-repair-shops': { e: 12 },
    },
  }));
}

function criarUK(dir) {
  mkdirSync(path.join(dir, 'stats'), { recursive: true });
  writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({
    minimoParaIndexar: 10,
    segmentos: [{ slug: 'manufacturing' }, { slug: 'retail' }],
  }));
  writeFileSync(path.join(dir, 'authorities.json'), JSON.stringify([
    { nation: 'england', slug: 'camden', nome: 'Camden' },
  ]));
  writeFileSync(path.join(dir, 'stats', 'england.json'), JSON.stringify({
    camden: { manufacturing: { e: 120 }, retail: { e: 40 } },
  }));
}

test('BR export loads only data and emits Brazil indexable routes', (t) => {
  const root = tmp();
  t.after(() => cleanup(root));
  const data = path.join(root, 'data');
  criarBR(data);
  const paths = caminhosDoDataset('br', data, root);
  assert.ok(paths.includes('/'));
  assert.ok(paths.includes('/metodologia'));
  assert.ok(paths.includes('/sp'));
  assert.ok(paths.includes('/sp/sao-paulo'));
  assert.ok(paths.includes('/sp/sao-paulo/restaurants'));
  assert.ok(paths.every((p) => !p.startsWith('/us') && !p.startsWith('/uk')));
});

test('first BR publication without baseline exports every current BR indexable URL', (t) => {
  const root = tmp();
  t.after(() => cleanup(root));
  const data = path.join(root, 'data');
  const output = path.join(root, '.gsc-export');
  criarBR(data);
  const summary = executarExportacao({
    base: 'br', dadosDir: data, baselineDir: null, baselineLabel: '(sem baseline)',
    outputDir: output, bloco: 2, raiz: root,
  });
  assert.match(summary, /URLs exportadas \(únicas\): 8/);
  const names = readdirSync(output).filter((name) => name.startsWith('urls-br-') && name.endsWith('.txt')).sort();
  assert.deepEqual(names, ['urls-br-001.txt', 'urls-br-002.txt', 'urls-br-003.txt', 'urls-br-004.txt']);
  const exported = names.map((name) => readFileSync(path.join(output, name), 'utf8')).join('');
  assert.ok(exported.includes('https://filtraai.com/indice'));
  assert.ok(exported.includes('https://filtraai.com/indice/sp/sao-paulo/restaurants'));
  assert.ok(!exported.includes('/us/') && !exported.includes('/uk/'));
});

test('BR export with baseline emits only newly indexable Brazil paths', (t) => {
  const root = tmp();
  t.after(() => cleanup(root));
  const data = path.join(root, 'data');
  const baseline = path.join(root, 'baseline-br');
  const output = path.join(root, '.gsc-export');
  criarBR(data);
  criarBR(baseline);
  const stats = JSON.parse(readFileSync(path.join(baseline, 'stats', 'SP.json'), 'utf8'));
  stats['sao-paulo'].restaurants.a = 0;
  writeFileSync(path.join(baseline, 'stats', 'SP.json'), JSON.stringify(stats));
  const summary = executarExportacao({
    base: 'br', dadosDir: data, baselineDir: baseline, baselineLabel: 'origin/main',
    outputDir: output, bloco: 50000, raiz: root,
  });
  assert.match(summary, /URLs exportadas \(únicas\): 4/);
  const exported = readFileSync(path.join(output, 'urls-br-001.txt'), 'utf8').trim().split('\n');
  assert.deepEqual(exported, [
    'https://filtraai.com/indice/sp',
    'https://filtraai.com/indice/sp/sao-paulo',
    'https://filtraai.com/indice/sp/sao-paulo/restaurants',
    'https://filtraai.com/indice/rankings/ativos/restaurants',
  ]);
});

test('US export loads only data-us and emits only /us routes', (t) => {
  const root = tmp();
  t.after(() => cleanup(root));
  criarRaiz(root);
  const data = path.join(root, 'data-us');
  criarUS(data);
  const paths = caminhosDoDataset('us', data, root);
  assert.deepEqual(paths, [
    '/us',
    '/us/methodology',
    '/us/california',
    '/us/california/los-angeles-county',
    '/us/california/los-angeles-county/restaurants-and-bars',
    '/us/california/los-angeles-county/auto-repair-shops',
  ]);
  assert.ok(paths.every((p) => p.startsWith('/us')));
});

test('UK export loads only data-uk and emits only /uk routes', (t) => {
  const root = tmp();
  t.after(() => cleanup(root));
  const data = path.join(root, 'data-uk');
  criarUK(data);
  const paths = caminhosDoDataset('uk', data, root);
  assert.deepEqual(paths, [
    '/uk',
    '/uk/methodology',
    '/uk/england',
    '/uk/england/camden',
    '/uk/england/camden/manufacturing',
    '/uk/england/camden/retail',
  ]);
  assert.ok(paths.every((p) => p.startsWith('/uk')));
});

test('US baseline and UK baseline use the same country-specific dataset contract', (t) => {
  const root = tmp();
  t.after(() => cleanup(root));
  criarRaiz(root);
  const us = path.join(root, 'us');
  const uk = path.join(root, 'uk');
  criarUS(us);
  criarUK(uk);
  assert.ok(caminhosDoDataset('us', us, root).every((p) => p.startsWith('/us')));
  assert.ok(caminhosDoDataset('uk', uk, root).every((p) => p.startsWith('/uk')));
  assert.throws(() => caminhosDoDataset('invalid', us, root), /--base inválida/);
});

test('deduplicates current paths and excludes exactly the matching baseline paths', () => {
  assert.deepEqual(
    filtrarCaminhosNovos(['/us', '/us/a', '/us/a', '/us/b'], ['/us', '/us/b']),
    ['/us/a'],
  );
  assert.deepEqual(filtrarCaminhosNovos(['/uk', '/uk/a'], []), ['/uk', '/uk/a']);
});

test('export filenames and chunks are country-specific and never exceed 50,000', () => {
  const br = montarArquivosExportacao({ base: 'br', caminhos: ['/', '/sp'], bloco: 1 });
  assert.deepEqual(br.arquivos.map((f) => f.nome), ['urls-br-001.txt', 'urls-br-002.txt']);
  assert.equal(br.arquivos[0].urls[0], 'https://filtraai.com/indice');

  const us = montarArquivosExportacao({ base: 'us', caminhos: ['/us', '/us/a'], bloco: 1 });
  assert.deepEqual(us.arquivos.map((f) => f.nome), ['urls-us-001.txt', 'urls-us-002.txt']);
  assert.equal(us.arquivos[0].urls[0], 'https://filtraai.com/indice/us');

  const uk = montarArquivosExportacao({ base: 'uk', caminhos: ['/uk', '/uk/a'], bloco: 1 });
  assert.deepEqual(uk.arquivos.map((f) => f.nome), ['urls-uk-001.txt', 'urls-uk-002.txt']);
  assert.equal(uk.arquivos[0].urls[0], 'https://filtraai.com/indice/uk');
  assert.throws(() => montarArquivosExportacao({ base: 'uk', caminhos: [], bloco: 50001 }), /--bloco/);
});

test('first UK publication without a UK baseline exports every UK URL and writes UK-named files', (t) => {
  const root = tmp();
  t.after(() => cleanup(root));
  const data = path.join(root, 'data-uk');
  const output = path.join(root, '.gsc-export');
  criarUK(data);
  const summary = executarExportacao({
    base: 'uk',
    dadosDir: data,
    baselineDir: null,
    baselineLabel: 'origin/main (sem indice/data-uk)',
    outputDir: output,
    bloco: 2,
    raiz: root,
  });
  assert.match(summary, /origin\/main \(sem indice\/data-uk\)/);
  assert.match(summary, /URLs exportadas \(únicas\): 6/);
  const files = ['urls-uk-001.txt', 'urls-uk-002.txt', 'urls-uk-003.txt'];
  const contents = files.map((name) => readFileSync(path.join(output, name), 'utf8'));
  assert.ok(contents.join('').includes('https://filtraai.com/indice/uk/england/camden/retail'));
  assert.ok(!contents.join('').includes('/us/'));
});

test('UK export with an existing baseline emits only routes not present in data-uk baseline', (t) => {
  const root = tmp();
  t.after(() => cleanup(root));
  const data = path.join(root, 'data-uk');
  const baseline = path.join(root, 'baseline-uk');
  const output = path.join(root, '.gsc-export');
  criarUK(data);
  criarUK(baseline);
  const baselineStats = JSON.parse(readFileSync(path.join(baseline, 'stats', 'england.json'), 'utf8'));
  delete baselineStats.camden.retail;
  writeFileSync(path.join(baseline, 'stats', 'england.json'), JSON.stringify(baselineStats));
  const summary = executarExportacao({
    base: 'uk',
    dadosDir: data,
    baselineDir: baseline,
    baselineLabel: 'origin/main',
    outputDir: output,
    bloco: 50000,
    raiz: root,
  });
  assert.match(summary, /URLs exportadas \(únicas\): 1/);
  const exported = readFileSync(path.join(output, 'urls-uk-001.txt'), 'utf8');
  assert.equal(exported.trim(), 'https://filtraai.com/indice/uk/england/camden/retail');
});
