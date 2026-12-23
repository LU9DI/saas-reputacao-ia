import test from 'node:test';
import assert from 'node:assert/strict';
import { arquivoPodado, chaveDoArquivo, empacotarFatias, rotasDaFatia, subdividirGrupos } from './cloudflare-slices.mjs';

test('classifica HTML e gêmea Markdown na mesma geografia', () => {
  assert.equal(chaveDoArquivo('indice/sp/sao-paulo/restaurantes.html'), 'br:sp');
  assert.equal(chaveDoArquivo('indice/md/sp/sao-paulo/restaurantes'), 'br:sp');
  assert.equal(chaveDoArquivo('indice/sp.html'), 'br:sp');
  assert.equal(chaveDoArquivo('indice/us/california/los-angeles/restaurants.html'), 'us:california');
  assert.equal(chaveDoArquivo('indice/md/us/texas'), 'us:texas');
  assert.equal(chaveDoArquivo('indice/md/us/texas.md'), 'us:texas');
  assert.equal(chaveDoArquivo('indice/md/us/methodology.md'), 'hub');
  assert.equal(chaveDoArquivo('indice/md/sp.md'), 'br:sp');
  assert.equal(chaveDoArquivo('indice/uk/england/london/restaurants.html'), 'uk:england');
  assert.equal(chaveDoArquivo('indice/md/uk/scotland/glasgow.md'), 'uk:scotland');
  assert.equal(chaveDoArquivo('indice/uk.html'), 'hub');
  assert.equal(chaveDoArquivo('indice/uk/methodology.html'), 'hub');
  assert.equal(chaveDoArquivo('indice/fr/paris/restaurants.html'), 'fr:paris');
  assert.equal(chaveDoArquivo('indice/md/fr/lyon/restaurants.md'), 'fr:lyon');
  assert.equal(chaveDoArquivo('indice/fr.html'), 'hub');
  assert.equal(chaveDoArquivo('indice/fr/methodologie.html'), 'hub');
  assert.equal(chaveDoArquivo('indice/md/fr/methodologie.md'), 'hub');
  assert.equal(chaveDoArquivo('indice/ie/dublin/restaurants.html'), 'ie:dublin');
  assert.equal(chaveDoArquivo('indice/ie/methodology.html'), 'hub');
  assert.equal(chaveDoArquivo('indice/sg/central/hotels.html'), 'sg:central');
  assert.equal(chaveDoArquivo('indice/md/sg/methodology.md'), 'hub');
});

test('hub reúne raiz, rankings, llms, sitemaps e assets', () => {
  for (const caminho of [
    'indice.html',
    'indice/metodologia.html',
    'indice/rankings/ativos/restaurantes.html',
    'indice/llms.txt',
    'indice/sitemap/0.xml',
    'indice/_next/static/chunks/main.js',
    'indice/us.html',
    'indice/us/methodology.html',
    'indice/md',
    '404.html',
  ]) {
    assert.equal(chaveDoArquivo(caminho), 'hub', caminho);
  }
});

test('empacota abaixo do limite, hub isolado, determinístico', () => {
  const contagens = new Map([
    ['hub', 500],
    ['br:sp', 12000],
    ['br:mg', 9000],
    ['br:rj', 8000],
    ['us:california', 7000],
    ['br:ba', 6000],
  ]);
  const fatias = empacotarFatias(contagens, 19000);
  assert.equal(fatias[0].nome, 'hub');
  assert.deepEqual(fatias[0].chaves, ['hub']);
  for (const fatia of fatias) assert.ok(fatia.arquivos <= 19000, fatia.nome);
  const todas = fatias.flatMap((f) => f.chaves).sort();
  assert.deepEqual(todas, [...contagens.keys()].sort());
  assert.deepEqual(empacotarFatias(contagens, 19000), fatias);
});

test('grupo maior que o limite é erro explícito, não fatia estourada', () => {
  assert.throws(() => empacotarFatias(new Map([['br:sp', 20001]]), 19000), /br:sp/);
});

test('rotas cobrem HTML e Markdown da geografia; hub é o curinga', () => {
  assert.deepEqual(rotasDaFatia({ nome: 'hub', chaves: ['hub'] }), [
    'filtraai.com/indice',
    'filtraai.com/indice/*',
  ]);
  const rotas = rotasDaFatia({ nome: 'geo-1', chaves: ['br:sp', 'us:texas', 'uk:england:london', 'fr:paris', 'ie:dublin', 'sg:central'] });
  assert.ok(rotas.includes('filtraai.com/indice/sp/*'));
  assert.ok(rotas.includes('filtraai.com/indice/md/sp/*'));
  assert.ok(rotas.includes('filtraai.com/indice/us/texas/*'));
  assert.ok(rotas.includes('filtraai.com/indice/md/us/texas/*'));
  assert.ok(rotas.includes('filtraai.com/indice/uk/england/london/*'));
  assert.ok(rotas.includes('filtraai.com/indice/md/uk/england/london/*'));
  assert.ok(rotas.includes('filtraai.com/indice/fr/paris/*'));
  assert.ok(rotas.includes('filtraai.com/indice/md/fr/paris/*'));
  assert.ok(rotas.includes('filtraai.com/indice/ie/dublin/*'));
  assert.ok(rotas.includes('filtraai.com/indice/sg/central/*'));
});

test('subdivide grupo grande por localidade', () => {
  const arquivos = [
    ...Array.from({length: 6}, (_,i)=>`indice/uk/england/london/c${i}.html`),
    ...Array.from({length: 6}, (_,i)=>`indice/uk/england/manchester/c${i}.html`),
    'indice/uk/england.html',
  ];
  const grupos = subdividirGrupos(arquivos, 10);
  assert.equal(grupos.get('uk:england:london').length, 6);
  assert.equal(grupos.get('uk:england:manchester').length, 6);
  assert.equal(grupos.get('uk:england').length, 1);
});

test('poda lotes 1+2: asset estrangeiro/município não entra em fatia; hub e folha lote 3 ficam', () => {
  for (const f of ['indice/us.html', 'indice/us/methodology.html', 'indice/uk/england.html', 'indice/fr.html', 'indice/md/us/texas.md', 'indice/sitemap/us-0.xml', 'indice/rankings/aberturas.html']) {
    assert.equal(arquivoPodado(f), true, f);
  }
  for (const f of ['indice.html', 'indice/sp.html', 'indice/sp/santa-fe-do-sul/supermercados.html', 'indice/rankings/ativos.html', 'indice/sitemap/br-0.xml', 'indice/llms.txt', '404.html']) {
    assert.equal(arquivoPodado(f), false, f);
  }
});
