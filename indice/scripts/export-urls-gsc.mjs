#!/usr/bin/env node
// Exporta URLs novas do conjunto escolhido (EUA ou Reino Unido) em blocos de até 50.000.
//   node scripts/export-urls-gsc.mjs --base=us|uk [--bloco=50000] [--out=DIR] [--baseline=REF_GIT] [--dados=DIR]
// --baseline=origin/main exporta só URLs que não existem no conjunto correspondente desse ref.
// Não faz rede e não publica nada.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE, caminhosUS, caminhosUK, lerEstadosUS } from './lib/static-sitemaps.mjs';
import { validarDestino } from './lib/output-dir.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = String(args.base || 'us');
if (!['us', 'uk'].includes(base)) throw new Error('--base deve ser us ou uk');
const BLOCO = Number(args.bloco || 50000);
const OUT = validarDestino(path.resolve(args.out || path.join(raiz, '.gsc-export')), raiz, 'gsc');
if (!Number.isInteger(BLOCO) || BLOCO < 1 || BLOCO > 50000) throw new Error('--bloco deve estar entre 1 e 50000');

const estadosUS = base === 'us'
  ? lerEstadosUS(readFileSync(path.join(raiz, 'src/lib/us-states.ts'), 'utf8'))
  : null;

function caminhosDe(dir) {
  const meta = JSON.parse(readFileSync(path.join(dir, 'meta.json'), 'utf8'));
  const stats = {};
  if (base === 'us') {
    const counties = JSON.parse(readFileSync(path.join(dir, 'counties.json'), 'utf8'));
    for (const f of readdirSync(path.join(dir, 'stats')).filter((x) => /^[A-Z]{2}\.json$/.test(x))) {
      stats[f.slice(0, 2)] = JSON.parse(readFileSync(path.join(dir, 'stats', f), 'utf8'));
    }
    return caminhosUS({ meta, counties, stats, estados: estadosUS });
  }
  const authorities = JSON.parse(readFileSync(path.join(dir, 'authorities.json'), 'utf8'));
  for (const f of readdirSync(path.join(dir, 'stats')).filter((x) => /^[a-z-]+\.json$/.test(x))) {
    stats[f.replace(/\.json$/, '')] = JSON.parse(readFileSync(path.join(dir, 'stats', f), 'utf8'));
  }
  return caminhosUK({ meta, authorities, stats });
}

const dirAtual = path.resolve(args.dados || path.join(raiz, base === 'us' ? 'data-us' : 'data-uk'));
const todas = caminhosDe(dirAtual);
let excluir = new Set();
if (args.baseline) {
  const tmp = path.join(os.tmpdir(), `gsc-base-${base}-${process.pid}`);
  mkdirSync(tmp, { recursive: true });
  try {
    const repo = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: raiz }).toString().trim();
    const datasetPath = base === 'us' ? 'indice/data-us' : 'indice/data-uk';
    let baselineExists = false;
    try {
      execFileSync('git', ['cat-file', '-e', `${args.baseline}:${datasetPath}/meta.json`], { cwd: repo, stdio: 'ignore' });
      baselineExists = true;
    } catch { /* baseline sem este conjunto: inventário anterior vazio */ }
    if (baselineExists) {
      const tar = execFileSync('git', ['archive', args.baseline, datasetPath], { cwd: repo, maxBuffer: 1 << 30 });
      execFileSync('tar', ['-x', '-C', tmp], { input: tar });
      excluir = new Set(caminhosDe(path.join(tmp, datasetPath)));
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
const unicas = [...new Set(todas)].filter((p) => !excluir.has(p));
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const urls = unicas.map((p) => `${BASE}${p}`);
const arquivos = [];
for (let i = 0, n = 1; i < urls.length; i += BLOCO, n += 1) {
  const nome = `urls-${base}-${String(n).padStart(3, '0')}.txt`;
  writeFileSync(path.join(OUT, nome), `${urls.slice(i, i + BLOCO).join('\n')}\n`);
  arquivos.push([nome, Math.min(BLOCO, urls.length - i)]);
}
const linhaTotal = base === 'us' ? 'URLs dos EUA no total (dados atuais)' : 'URLs do Reino Unido no total (dados atuais)';
const resumo = [
  `${linhaTotal}: ${new Set(todas).size}`,
  `Excluídas por já existirem em ${args.baseline || '(sem baseline)'}: ${new Set(todas).size - unicas.length}`,
  `URLs exportadas (únicas): ${unicas.length}`,
  `Blocos de até ${BLOCO}: ${arquivos.length}`,
  ...arquivos.map(([n, q]) => `  ${n}: ${q}`),
].join('\n');
writeFileSync(path.join(OUT, 'RESUMO.txt'), `${resumo}\n`);
console.log(resumo);
