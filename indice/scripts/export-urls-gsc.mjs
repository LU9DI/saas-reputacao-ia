#!/usr/bin/env node
// Exporta URLs novas de BR, US ou UK em blocos de até 50.000.
//   node scripts/export-urls-gsc.mjs --base=br|us|uk [--bloco=50000] [--out=DIR] [--baseline=REF_GIT] [--dados=DIR]
// --baseline=origin/main compara apenas com o dataset do país no ref.
// Não faz rede, não publica e não envia URLs ao Google Search Console.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BASE, caminhosIndexaveis, caminhosUS, caminhosUK, lerEstadosUS } from './lib/static-sitemaps.mjs';
import { anosPublicados, calcularRanking, podePublicar } from './lib/rankings.mjs';
import { validarDestino } from './lib/output-dir.mjs';

const CONFIG = {
  br: { rotulo: 'Brasil', diretorio: 'data', baseline: 'indice/data', prefixo: 'urls-br' },
  us: { rotulo: 'Estados Unidos', diretorio: 'data-us', baseline: 'indice/data-us', prefixo: 'urls-us' },
  uk: { rotulo: 'Reino Unido', diretorio: 'data-uk', baseline: 'indice/data-uk', prefixo: 'urls-uk' },
};

export function caminhosDoDataset(base, dir, raiz) {
  const config = CONFIG[base];
  if (!config) throw new Error(`--base inválida: ${base}; use br, us ou uk`);
  const meta = JSON.parse(readFileSync(path.join(dir, 'meta.json'), 'utf8'));
  if (base === 'br') {
    const municipios = JSON.parse(readFileSync(path.join(dir, 'municipios.json'), 'utf8'));
    const stats = {};
    for (const arquivo of readdirSync(path.join(dir, 'stats')).filter((x) => /^[A-Z]{2}\.json$/.test(x)).sort()) {
      stats[arquivo.slice(0, -5)] = JSON.parse(readFileSync(path.join(dir, 'stats', arquivo), 'utf8'));
    }
    return caminhosIndexaveis({ meta, municipios, stats, rankings: { anosPublicados, calcularRanking, podePublicar } });
  }
  const statsDir = path.join(dir, 'stats');
  const stats = {};
  const padrao = base === 'us' ? /^[A-Z]{2}\.json$/ : /^[a-z-]+\.json$/;
  for (const arquivo of readdirSync(statsDir).filter((x) => padrao.test(x)).sort()) {
    const chave = arquivo.slice(0, -5);
    stats[chave] = JSON.parse(readFileSync(path.join(statsDir, arquivo), 'utf8'));
  }
  if (base === 'us') {
    const counties = JSON.parse(readFileSync(path.join(dir, 'counties.json'), 'utf8'));
    const estados = lerEstadosUS(readFileSync(path.join(raiz, 'src/lib/us-states.ts'), 'utf8'));
    return caminhosUS({ meta, counties, stats, estados });
  }
  const authorities = JSON.parse(readFileSync(path.join(dir, 'authorities.json'), 'utf8'));
  return caminhosUK({ meta, authorities, stats });
}

export function filtrarCaminhosNovos(caminhosAtuais, caminhosBaseline = []) {
  const existentes = new Set(caminhosBaseline);
  return [...new Set(caminhosAtuais)].filter((caminho) => !existentes.has(caminho));
}

export function montarArquivosExportacao({ base, caminhos, bloco = 50000 }) {
  const config = CONFIG[base];
  if (!config) throw new Error(`--base inválida: ${base}; use br, us ou uk`);
  if (!Number.isInteger(bloco) || bloco < 1 || bloco > 50000) throw new Error('--bloco deve estar entre 1 e 50000');
  const urls = caminhos.map((p) => (p === '/' ? BASE : `${BASE}${p}`));
  const arquivos = [];
  for (let i = 0, n = 1; i < urls.length; i += bloco, n += 1) {
    const nome = `${config.prefixo}-${String(n).padStart(3, '0')}.txt`;
    arquivos.push({ nome, urls: urls.slice(i, i + bloco) });
  }
  const resumo = [
    `País: ${config.rotulo}`,
    `URLs atuais (antes de deduplicar): ${caminhos.length}`,
    `URLs exportadas (únicas): ${urls.length}`,
    `Blocos de até ${bloco}: ${arquivos.length}`,
    ...arquivos.map(({ nome, urls: lote }) => `  ${nome}: ${lote.length}`),
  ].join('\n');
  return { arquivos, resumo, total: urls.length };
}

function parseArgs(argv) {
  return Object.fromEntries(argv.map((arg) => {
    const [key, ...rest] = arg.replace(/^--/, '').split('=');
    return [key, rest.length ? rest.join('=') : true];
  }));
}

export function executarExportacao({ base, dadosDir, baselineDir, baselineLabel = baselineDir ? 'baseline' : '(sem baseline)', outputDir, bloco = 50000, raiz }) {
  const config = CONFIG[base];
  if (!config) throw new Error(`--base inválida: ${base}; use br, us ou uk`);
  const atuais = caminhosDoDataset(base, dadosDir, raiz);
  const baseline = baselineDir ? caminhosDoDataset(base, baselineDir, raiz) : [];
  const novos = filtrarCaminhosNovos(atuais, baseline);
  const resultado = montarArquivosExportacao({ base, caminhos: novos, bloco });
  validarDestino(outputDir, raiz, 'gsc');
  rmSync(outputDir, { recursive: true, force: true });
  mkdirSync(outputDir, { recursive: true });
  for (const arquivo of resultado.arquivos) {
    writeFileSync(path.join(outputDir, arquivo.nome), `${arquivo.urls.join('\n')}\n`);
  }
  const resumo = [
    `URLs de ${config.rotulo} nos dados atuais: ${new Set(atuais).size}`,
    `Excluídas por já existirem em ${baselineLabel}: ${new Set(atuais).size - novos.length}`,
    `URLs exportadas (únicas): ${resultado.total}`,
    `Blocos de até ${bloco}: ${resultado.arquivos.length}`,
    ...resultado.arquivos.map(({ nome, urls }) => `  ${nome}: ${urls.length}`),
  ].join('\n');
  writeFileSync(path.join(outputDir, 'RESUMO.txt'), `${resumo}\n`);
  return resumo;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const base = args.base || 'us';
  const config = CONFIG[base];
  if (!config) throw new Error(`--base inválida: ${base}; use us ou uk`);
  const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const bloco = Number(args.bloco || 50000);
  if (!Number.isInteger(bloco) || bloco < 1 || bloco > 50000) throw new Error('--bloco deve estar entre 1 e 50000');
  const outputDir = validarDestino(path.resolve(args.out || path.join(raiz, '.gsc-export')), raiz, 'gsc');
  const dadosDir = path.resolve(args.dados || path.join(raiz, config.diretorio));
  let baselineDir = null;
  let tmp = null;
  try {
    let baselineLabel = '(sem baseline)';
    if (args.baseline) {
      const repo = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: raiz }).toString().trim();
      const arquivosBaseline = execFileSync('git', ['ls-tree', '-r', '--name-only', args.baseline, '--', config.baseline], { cwd: repo, encoding: 'utf8' }).trim();
      if (arquivosBaseline) {
        tmp = mkdtempSync(path.join(os.tmpdir(), 'gsc-base-'));
        const tar = execFileSync('git', ['archive', args.baseline, config.baseline], { cwd: repo, maxBuffer: 1 << 30 });
        execFileSync('tar', ['-x', '-C', tmp], { input: tar });
        baselineDir = path.join(tmp, config.baseline);
        if (!existsSync(path.join(baselineDir, 'meta.json'))) throw new Error(`baseline ${args.baseline} contém ${config.baseline}, mas não tem meta.json`);
        baselineLabel = args.baseline;
      } else {
        baselineLabel = `${args.baseline} (sem ${config.baseline})`;
        console.warn(`[gsc-export] ${baselineLabel}; todas as URLs atuais serão consideradas novas.`);
      }
    }
    const resumo = executarExportacao({ base, dadosDir, baselineDir, baselineLabel, outputDir, bloco, raiz });
    console.log(resumo);
  } finally {
    if (tmp) rmSync(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
