import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, mkdtempSync, mkdirSync, readdirSync, writeFileSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { validarDestino } from './output-dir.mjs';

const repo = path.resolve(import.meta.dirname, '..', '..');
const temp = () => mkdtempSync(path.join(os.tmpdir(), 'filtraai-guard-'));
const limpar = (p) => rmSync(p, { recursive: true, force: true });
const dadosUS = (dir) => {
  mkdirSync(path.join(dir, 'stats'), { recursive: true });
  writeFileSync(path.join(dir, 'meta.json'), '{}');
  writeFileSync(path.join(dir, 'counties.json'), '[]');
  writeFileSync(path.join(dir, 'stats', 'AL.json'), '{}');
};
const dadosUK = (dir) => {
  mkdirSync(path.join(dir, 'stats'), { recursive: true });
  writeFileSync(path.join(dir, 'meta.json'), '{}');
  writeFileSync(path.join(dir, 'authorities.json'), '[]');
  writeFileSync(path.join(dir, 'stats', 'england.json'), '{}');
};

test('aceita destino novo data-* dentro do temporário', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-us-teste');
    assert.equal(validarDestino(alvo, repo, 'dados', 'us'), alvo);
  } finally { limpar(base); }
});

test('aceita estrutura válida de saída US', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-us');
    dadosUS(alvo);
    assert.equal(validarDestino(alvo, repo, 'dados', 'us'), alvo);
  } finally { limpar(base); }
});

test('aceita estrutura válida de saída UK', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-uk');
    dadosUK(alvo);
    assert.equal(validarDestino(alvo, repo, 'dados', 'uk'), alvo);
  } finally { limpar(base); }
});

test('recusa arquivo desconhecido em stats/ (stats/keep.txt)', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-us');
    dadosUS(alvo);
    writeFileSync(path.join(alvo, 'stats', 'keep.txt'), 'não apagar');
    assert.throws(() => validarDestino(alvo, repo, 'dados', 'us'), /arquivo desconhecido em stats/);
    assert.equal(readFileSync(path.join(alvo, 'stats', 'keep.txt'), 'utf8'), 'não apagar');
  } finally { limpar(base); }
});

test('recusa diretório inesperado dentro de stats/ (stats/subdir/important.txt)', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-us');
    dadosUS(alvo);
    mkdirSync(path.join(alvo, 'stats', 'subdir'));
    writeFileSync(path.join(alvo, 'stats', 'subdir', 'important.txt'), 'não apagar');
    assert.throws(() => validarDestino(alvo, repo, 'dados', 'us'), /entrada não regular em stats/);
  } finally { limpar(base); }
});

test('recusa link simbólico em stats/ (stats/link.json)', (t) => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-us');
    dadosUS(alvo);
    const externo = path.join(base, 'externo.json');
    writeFileSync(externo, '{}');
    try { symlinkSync(externo, path.join(alvo, 'stats', 'link.json'), 'file'); } catch { t.skip('sem permissão para symlink'); return; }
    assert.throws(() => validarDestino(alvo, repo, 'dados', 'us'), /link simbólico em stats/);
    assert.equal(readFileSync(externo, 'utf8'), '{}');
  } finally { limpar(base); }
});

test('recusa stats/ que é link simbólico', (t) => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-us');
    const real = path.join(base, 'stats-real');
    mkdirSync(alvo);
    mkdirSync(real);
    writeFileSync(path.join(real, 'AL.json'), '{}');
    writeFileSync(path.join(alvo, 'meta.json'), '{}');
    writeFileSync(path.join(alvo, 'counties.json'), '[]');
    try { symlinkSync(real, path.join(alvo, 'stats'), 'dir'); } catch { t.skip('sem permissão para symlink'); return; }
    assert.throws(() => validarDestino(alvo, repo, 'dados', 'us'), /stats.*link simbólico|link simbólico.*stats/);
  } finally { limpar(base); }
});

test('recusa arquivo desconhecido na raiz', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-us');
    dadosUS(alvo);
    writeFileSync(path.join(alvo, 'README.md'), 'alheio');
    assert.throws(() => validarDestino(alvo, repo, 'dados', 'us'), /arquivo não gerado/);
  } finally { limpar(base); }
});

test('recusa arquivo de primeiro nível que não é regular', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-us');
    mkdirSync(path.join(alvo, 'stats'), { recursive: true });
    writeFileSync(path.join(alvo, 'stats', 'AL.json'), '{}');
    mkdirSync(path.join(alvo, 'meta.json'));
    writeFileSync(path.join(alvo, 'counties.json'), '[]');
    assert.throws(() => validarDestino(alvo, repo, 'dados', 'us'), /meta.json.*não é arquivo regular/);
  } finally { limpar(base); }
});

test('recusa cruzamento de formato US/UK e padrão de stats errado', () => {
  const base = temp();
  try {
    const us = path.join(base, 'data-us');
    dadosUS(us);
    assert.throws(() => validarDestino(us, repo, 'dados', 'uk'), /arquivo não gerado/);
    const uk = path.join(base, 'data-uk');
    dadosUK(uk);
    assert.throws(() => validarDestino(uk, repo, 'dados', 'us'), /arquivo não gerado/);
    const usMinusculo = path.join(base, 'data-us-minusculo');
    dadosUS(usMinusculo);
    rmSync(path.join(usMinusculo, 'stats', 'AL.json'));
    writeFileSync(path.join(usMinusculo, 'stats', 'al.json'), '{}');
    assert.throws(() => validarDestino(usMinusculo, repo, 'dados', 'us'), /arquivo desconhecido em stats/);
  } finally { limpar(base); }
});

test('recusa destino existente vazio e exige conjunto de dados', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-us');
    mkdirSync(alvo);
    assert.throws(() => validarDestino(alvo, repo, 'dados', 'us'), /vazio/);
    assert.throws(() => validarDestino(path.join(base, 'data-novo'), repo, 'dados'), /conjunto de dados desconhecido/);
  } finally { limpar(base); }
});

test('recusa raiz, destino fora do escopo e nome não permitido', () => {
  assert.throws(() => validarDestino(path.parse(repo).root, repo, 'dados', 'us'), /raiz|não permitido|fora/);
  assert.throws(() => validarDestino(path.join(path.parse(repo).root, 'data-us'), repo, 'dados', 'us'), /fora do repositório/);
  assert.throws(() => validarDestino(path.join(repo, 'src'), repo, 'dados', 'us'), /nome de --out/);
});

test('recusa link simbólico como destino', (t) => {
  const base = temp();
  try {
    const real = path.join(base, 'data-real');
    const link = path.join(base, 'data-link');
    mkdirSync(real);
    try { symlinkSync(real, link, 'dir'); } catch { t.skip('sem permissão para symlink'); return; }
    assert.throws(() => validarDestino(link, repo, 'dados', 'us'), /link simbólico|diretório comum/);
  } finally { limpar(base); }
});

test('aceita .gsc-export existente só com produtos de exportação', () => {
  const base = temp();
  try {
    const alvo = path.join(base, '.gsc-export');
    mkdirSync(alvo);
    writeFileSync(path.join(alvo, 'RESUMO.txt'), 'ok');
    writeFileSync(path.join(alvo, 'urls-br-001.txt'), 'https://example.test/br');
    writeFileSync(path.join(alvo, 'urls-us-001.txt'), 'https://example.test/');
    writeFileSync(path.join(alvo, 'urls-uk-001.txt'), 'https://example.test/uk');
    assert.equal(validarDestino(alvo, repo, 'gsc'), alvo);
  } finally { limpar(base); }
});

test('recusa exportação com arquivo alheio e com diretório no lugar de arquivo', () => {
  const base = temp();
  try {
    const alvo = path.join(base, '.gsc-export');
    mkdirSync(alvo);
    writeFileSync(path.join(alvo, 'package.json'), '{}');
    assert.throws(() => validarDestino(alvo, repo, 'gsc'), /arquivo não gerado/);
    rmSync(path.join(alvo, 'package.json'));
    mkdirSync(path.join(alvo, 'RESUMO.txt'));
    assert.throws(() => validarDestino(alvo, repo, 'gsc'), /não é arquivo regular/);
  } finally { limpar(base); }
});

test('falha antes de remover: script GSC recusa keep.txt e preserva o conteúdo', () => {
  const base = temp();
  try {
    const alvo = path.join(base, '.gsc-export');
    mkdirSync(alvo);
    writeFileSync(path.join(alvo, 'keep.txt'), 'preservar');
    const r = spawnSync(process.execPath, [path.join(repo, 'scripts', 'export-urls-gsc.mjs'), `--out=${alvo}`], { encoding: 'utf8' });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /arquivo não gerado/);
    assert.equal(readFileSync(path.join(alvo, 'keep.txt'), 'utf8'), 'preservar');
  } finally { limpar(base); }
});

test('falha antes de remover: script US recusa keep.txt e preserva o conteúdo', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-us');
    dadosUS(alvo);
    writeFileSync(path.join(alvo, 'stats', 'keep.txt'), 'preservar');
    const r = spawnSync(process.execPath, [path.join(repo, 'scripts', 'ingest-us.mjs'), `--out=${alvo}`], { encoding: 'utf8' });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /arquivo desconhecido em stats/);
    assert.equal(readFileSync(path.join(alvo, 'stats', 'keep.txt'), 'utf8'), 'preservar');
  } finally { limpar(base); }
});


test('falha antes de remover: script UK recusa keep.txt e preserva o conteúdo', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-uk');
    dadosUK(alvo);
    writeFileSync(path.join(alvo, 'stats', 'keep.txt'), 'preservar');
    const r = spawnSync(process.execPath, [path.join(repo, 'scripts', 'ingest-uk.mjs'), `--out=${alvo}`], { encoding: 'utf8' });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /arquivo desconhecido em stats/);
    assert.equal(readFileSync(path.join(alvo, 'stats', 'keep.txt'), 'utf8'), 'preservar');
  } finally { limpar(base); }
});

const dadosBR = (dir) => {
  mkdirSync(path.join(dir, 'stats'), { recursive: true });
  for (const arquivo of ['municipios.json', 'subclasses.json', 'meta.json', 'lastmod.json']) writeFileSync(path.join(dir, arquivo), '{}');
  writeFileSync(path.join(dir, 'stats', 'SP.json'), '{}');
};
const sitemaps = (dir) => {
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'sitemap-index.xml'), '<sitemapindex/>');
  writeFileSync(path.join(dir, 'sitemap-0.xml'), '<urlset/>');
};
const rodar = (script, args = []) => spawnSync(process.execPath, [path.join(repo, 'scripts', script), ...args], { encoding: 'utf8' });
const sentinela = (arquivo, texto = 'preservar') => {
  writeFileSync(arquivo, texto);
  return () => assert.equal(readFileSync(arquivo, 'utf8'), texto);
};

test('aceita estrutura válida de saída BR', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data');
    dadosBR(alvo);
    assert.equal(validarDestino(alvo, repo, 'dados', 'br'), alvo);
  } finally { limpar(base); }
});

test('recusa arquivo desconhecido na raiz BR e stats/ com UF inválida', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-br');
    dadosBR(alvo);
    writeFileSync(path.join(alvo, 'keep.txt'), 'preservar');
    assert.throws(() => validarDestino(alvo, repo, 'dados', 'br'), /arquivo não gerado/);
    rmSync(path.join(alvo, 'keep.txt'));
    writeFileSync(path.join(alvo, 'stats', 'XX.json'), '{}');
    assert.throws(() => validarDestino(alvo, repo, 'dados', 'br'), /arquivo desconhecido em stats/);
  } finally { limpar(base); }
});

test('aceita artefato de sitemap válido e recusa estrutura desconhecida', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'sitemap-out');
    sitemaps(alvo);
    assert.equal(validarDestino(alvo, repo, 'sitemaps'), alvo);
    const vazio = path.join(base, 'sitemap-vazio');
    mkdirSync(vazio);
    assert.throws(() => validarDestino(vazio, repo, 'sitemaps'), /vazio/);
    writeFileSync(path.join(alvo, 'extra.xml'), '<x/>');
    assert.throws(() => validarDestino(alvo, repo, 'sitemaps'), /arquivo desconhecido/);
    rmSync(path.join(alvo, 'extra.xml'));
    rmSync(path.join(alvo, 'sitemap-index.xml'));
    assert.throws(() => validarDestino(alvo, repo, 'sitemaps'), /sem sitemap-index/);
  } finally { limpar(base); }
});

test('recusa shard de sitemap com lacuna na numeração', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'sitemap-out');
    sitemaps(alvo);
    writeFileSync(path.join(alvo, 'sitemap-2.xml'), '<urlset/>');
    assert.throws(() => validarDestino(alvo, repo, 'sitemaps'), /numeração de shard não contínua/);
  } finally { limpar(base); }
});

test('falha antes de remover: ingest BR recusa keep.txt na raiz e preserva o conteúdo', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-br');
    dadosBR(alvo);
    const verificar = sentinela(path.join(alvo, 'keep.txt'));
    const r = rodar('ingest.mjs', ['--out=' + alvo]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /arquivo não gerado/);
    verificar();
  } finally { limpar(base); }
});

test('falha antes de remover: ingest BR recusa stats/keep.txt, subdir e stats/ symlink', (t) => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-br');
    dadosBR(alvo);
    const verificar = sentinela(path.join(alvo, 'stats', 'keep.txt'));
    let r = rodar('ingest.mjs', ['--out=' + alvo]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /arquivo desconhecido em stats/);
    verificar();
    rmSync(path.join(alvo, 'stats', 'keep.txt'));
    mkdirSync(path.join(alvo, 'stats', 'subdir'));
    const verificarSub = sentinela(path.join(alvo, 'stats', 'subdir', 'important.txt'));
    r = rodar('ingest.mjs', ['--out=' + alvo]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /entrada não regular em stats/);
    verificarSub();
    rmSync(path.join(alvo, 'stats', 'subdir'), { recursive: true, force: true });
    const externo = path.join(base, 'externo.json');
    const verificarExterno = sentinela(externo);
    try { symlinkSync(externo, path.join(alvo, 'stats', 'link.json'), 'file'); } catch { t.skip('sem permissão para symlink'); return; }
    r = rodar('ingest.mjs', ['--out=' + alvo]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /link simbólico em stats/);
    verificarExterno();
  } finally { limpar(base); }
});

test('falha antes de remover: ingest BR recusa stats/ que é link simbólico', (t) => {
  const base = temp();
  try {
    const alvo = path.join(base, 'data-br');
    const real = path.join(base, 'stats-real');
    mkdirSync(alvo);
    mkdirSync(real);
    writeFileSync(path.join(real, 'SP.json'), '{}');
    for (const arquivo of ['municipios.json', 'subclasses.json', 'meta.json', 'lastmod.json']) writeFileSync(path.join(alvo, arquivo), '{}');
    try { symlinkSync(real, path.join(alvo, 'stats'), 'dir'); } catch { t.skip('sem permissão para symlink'); return; }
    const r = rodar('ingest.mjs', ['--out=' + alvo]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /link simbólico|diretório comum/);
    assert.equal(readFileSync(path.join(real, 'SP.json'), 'utf8'), '{}');
  } finally { limpar(base); }
});

test('falha antes de remover: ingest BR recusa destino fora do repositório e do temporário', () => {
  const base = path.join(path.dirname(repo), 'data-br-fora-' + process.pid);
  try {
    dadosBR(base);
    const verificar = sentinela(path.join(base, 'keep.txt'));
    const r = rodar('ingest.mjs', ['--out=' + base]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /fora do repositório ou do temporário/);
    verificar();
  } finally { limpar(base); }
});

test('falha antes de remover: sitemap recusa keep.txt, subdir e XML desconhecido', () => {
  const base = temp();
  try {
    const alvo = path.join(base, 'sitemap-out');
    sitemaps(alvo);
    const verificar = sentinela(path.join(alvo, 'keep.txt'));
    let r = rodar('build-static-sitemaps.mjs', ['--out=' + alvo]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /arquivo desconhecido/);
    verificar();
    rmSync(path.join(alvo, 'keep.txt'));
    mkdirSync(path.join(alvo, 'subdir'));
    const verificarSub = sentinela(path.join(alvo, 'subdir', 'important.txt'));
    r = rodar('build-static-sitemaps.mjs', ['--out=' + alvo]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /entrada não regular/);
    verificarSub();
    rmSync(path.join(alvo, 'subdir'), { recursive: true, force: true });
    const verificarXml = sentinela(path.join(alvo, 'sitemap-extra.xml'), '<x/>');
    r = rodar('build-static-sitemaps.mjs', ['--out=' + alvo]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /arquivo desconhecido/);
    verificarXml();
  } finally { limpar(base); }
});

test('falha antes de remover: sitemap recusa symlink de shard e destino fora do escopo', (t) => {
  const base = temp();
  try {
    const alvo = path.join(base, 'sitemap-out');
    sitemaps(alvo);
    const externo = path.join(base, 'externo.xml');
    const verificar = sentinela(externo, '<urlset/>');
    try { symlinkSync(externo, path.join(alvo, 'sitemap-1.xml'), 'file'); } catch { t.skip('sem permissão para symlink'); return; }
    let r = rodar('build-static-sitemaps.mjs', ['--out=' + alvo]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /link simbólico/);
    verificar();
  } finally { limpar(base); }
  const fora = path.join(path.dirname(repo), 'sitemap-out-fora-' + process.pid);
  try {
    sitemaps(fora);
    const verificar = sentinela(path.join(fora, 'keep.txt'));
    const r = rodar('build-static-sitemaps.mjs', ['--out=' + fora]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /fora do repositório ou do temporário/);
    verificar();
  } finally { limpar(fora); }
});

test('gera e valida artefato de sitemap em destino existente e inexistente', () => {
  const base = temp();
  try {
    const existente = path.join(base, 'sitemap-out');
    sitemaps(existente);
    let r = rodar('build-static-sitemaps.mjs', ['--out=' + existente]);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(path.join(existente, 'sitemap-index.xml')));
    const shards = readdirSync(existente).filter((f) => /^sitemap-\d+\.xml$/.test(f));
    assert.ok(shards.length > 0);
    const check = rodar('build-static-sitemaps.mjs', ['--out=' + existente, '--check']);
    assert.equal(check.status, 0, check.stderr);
    const novo = path.join(base, 'sitemap-novo');
    r = rodar('build-static-sitemaps.mjs', ['--out=' + novo]);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(path.join(novo, 'sitemap-index.xml')));
  } finally { limpar(base); }
});

test('limpa temporário privado da ingest US mesmo quando falha antes de ler o ZIP', () => {
  const base = temp();
  const tmpRoot = path.join(base, 'isolated-tmp');
  mkdirSync(tmpRoot);
  try {
    const r = spawnSync(process.execPath, [
      path.join(repo, 'scripts', 'ingest-us.mjs'),
      '--local=' + path.join(base, 'missing.zip'),
      '--ano=2023',
      '--condados=' + path.join(base, 'missing-counties.txt'),
    ], {
      encoding: 'utf8',
      env: { ...process.env, TMPDIR: tmpRoot, TEMP: tmpRoot, TMP: tmpRoot },
    });
    assert.notEqual(r.status, 0);
    assert.deepEqual(readdirSync(tmpRoot), []);
  } finally { limpar(base); }
});

test('limpa temporário privado da ingest BR em falha de entrada local', () => {
  const base = temp();
  const tmpRoot = path.join(base, 'isolated-tmp');
  mkdirSync(tmpRoot);
  try {
    const r = spawnSync(process.execPath, [
      path.join(repo, 'scripts', 'ingest.mjs'),
      '--local=' + base,
      '--competencia=2025-01',
      '--ibge-arquivo=' + path.join(base, 'missing-ibge.json'),
    ], {
      encoding: 'utf8',
      env: { ...process.env, TMPDIR: tmpRoot, TEMP: tmpRoot, TMP: tmpRoot },
    });
    assert.notEqual(r.status, 0);
    assert.deepEqual(readdirSync(tmpRoot), []);
  } finally { limpar(base); }
});

