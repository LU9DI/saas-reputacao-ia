#!/usr/bin/env node
// Exporta URLs novas do piloto US ou UK em blocos de até 50.000, sem repetir.
//   node scripts/export-urls-gsc.mjs --base=us|uk [--bloco=50000] [--out=DIR] [--baseline=REF_GIT] [--dados=DIR]
// --baseline=origin/main => exporta só URLs que NÃO existem nos dados desse ref.
// Saída: urls-us-001.txt / urls-uk-001.txt e RESUMO.txt. Não faz rede nem publica.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE, caminhosUS, caminhosUK, lerEstadosUS } from './lib/static-sitemaps.mjs';
import { validarDestino } from './lib/output-dir.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tipo = String(args.base || 'us').toLowerCase();
if (!['us', 'uk'].includes(tipo)) throw new Error('--base deve ser us ou uk');
const BLOCO = Number(args.bloco || 50000);
const OUT = validarDestino(path.resolve(args.out || path.join(raiz, '.gsc-export')), raiz, 'gsc');
if (!Number.isInteger(BLOCO) || BLOCO < 1 || BLOCO > 50000) throw new Error('--bloco deve estar entre 1 e 50000');

function caminhosDe(dir) {
  const meta = JSON.parse(readFileSync(path.join(dir, 'meta.json'), 'utf8'));
  const stats = {};
  for (const f of readdirSync(path.join(dir, 'stats')).filter((x) => x.endsWith('.json'))) {
    const key = tipo === 'us' ? f.slice(0, 2) : f.replace(/\.json$/, '');
    stats[key] = JSON.parse(readFileSync(path.join(dir, 'stats', f), 'utf8'));
  }
  if (tipo === 'us') {
    const counties = JSON.parse(readFileSync(path.join(dir, 'counties.json'), 'utf8'));
    const estados = lerEstadosUS(readFileSync(path.join(raiz, 'src/lib/us-states.ts'), 'utf8'));
    return caminhosUS({ meta, counties, stats, estados });
  }
  const authorities = JSON.parse(readFileSync(path.join(dir, 'authorities.json'), 'utf8'));
  return caminhosUK({ meta, authorities, stats });
}

const dirName = tipo === 'us' ? 'data-us' : 'data-uk';
const dirAtual = path.resolve(args.dados || path.join(raiz, dirName));
const todas = caminhosDe(dirAtual);
let excluir = new Set();
if (args.baseline) {
  const tmp = path.join(os.tmpdir(), `gsc-base-${tipo}-${process.pid}`);
  mkdirSync(tmp, { recursive: true });
  try {
    const repoRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: raiz }).toString().trim();
    let baselineTemDados = true;
    try {
      execFileSync('git', ['cat-file', '-e', `${args.baseline}:indice/${dirName}/meta.json`], { cwd: repoRoot, stdio: 'ignore' });
    } catch { baselineTemDados = false; }
    if (baselineTemDados) {
      const tar = execFileSync('git', ['archive', args.baseline, `indice/${dirName}`], { cwd: repoRoot, maxBuffer: 1 << 30 });
      execFileSync('tar', ['-x', '-C', tmp], { input: tar });
      excluir = new Set(caminhosDe(path.join(tmp, 'indice', dirName)));
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
const unicas = [...new Set(todas)].filter((p) => !excluir.has(p));
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const urls = unicas.map((p) => `${BASE}${p}`);
const arquivos = [];
const prefixo = tipo === 'us' ? 'us' : 'uk';
for (let i = 0, n = 1; i < urls.length; i += BLOCO, n += 1) {
  const nome = `urls-${prefixo}-${String(n).padStart(3, '0')}.txt`;
  writeFileSync(path.join(OUT, nome), `${urls.slice(i, i + BLOCO).join('\n')}\n`);
  arquivos.push([nome, Math.min(BLOCO, urls.length - i)]);
}
const regiao = tipo === 'us' ? 'dos EUA' : 'do Reino Unido';
const resumo = [
  `URLs ${regiao} no total (dados atuais): ${new Set(todas).size}`,
  `Excluídas por já existirem em ${args.baseline || '(sem baseline)'}: ${new Set(todas).size - unicas.length}`,
  `URLs exportadas (únicas): ${unicas.length}`,
  `Blocos de até ${BLOCO}: ${arquivos.length}`,
  ...arquivos.map(([n, q]) => `  ${n}: ${q}`),
].join('\n');
writeFileSync(path.join(OUT, 'RESUMO.txt'), `${resumo}\n`);
console.log(resumo);
