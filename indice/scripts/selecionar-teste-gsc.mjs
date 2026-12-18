// Semana 1 GSC: escolhe 80 páginas de teste + 80 de controle a partir da
// exportação de páginas do Search Console (CSV com colunas de URL,
// impressões, cliques, CTR e posição; aceita pt/en).
// Uso: node scripts/selecionar-teste-gsc.mjs exportacao.csv
// Filtra supermercados/restaurantes em posição 6-12, ordena por impressões
// e alterna teste/controle (pares parecidos). Grava a lista de teste em
// src/lib/gsc-teste-paginas.json e a linha de base em gsc-teste-base.csv.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const arquivo = process.argv[2];
if (!arquivo) { console.error('uso: node scripts/selecionar-teste-gsc.mjs <exportacao-gsc.csv>'); process.exit(1); }
const linhas = fs.readFileSync(arquivo, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
const cab = linhas[0].split(/[,;\t]/).map((c) => c.trim().toLowerCase());
const col = (...nomes) => cab.findIndex((c) => nomes.some((n) => c.includes(n)));
const iUrl = col('url', 'página', 'pagina', 'page');
const iImp = col('impress');
const iCli = col('clique', 'click');
const iPos = col('posi', 'position');
if ([iUrl, iImp, iPos].includes(-1)) { console.error('CSV sem colunas de URL/impressões/posição:', cab.join(' | ')); process.exit(1); }
const num = (v) => Number(String(v).replace('%', '').replace(/\./g, '').replace(',', '.')) || 0;

const candidatas = linhas.slice(1).map((l) => {
  const c = l.split(/[,;\t]/);
  const url = (c[iUrl] || '').trim();
  const caminho = url.replace(/^https?:\/\/[^/]+/, '').replace(/^\/indice(?=\/|$)/, '').replace(/\/$/, '');
  return { caminho, impressoes: num(c[iImp]), cliques: iCli >= 0 ? num(c[iCli]) : 0, posicao: num(c[iPos]) };
}).filter((p) => /\/(supermercados|restaurantes)$/.test(p.caminho) && p.posicao >= 6 && p.posicao <= 12 && p.impressoes > 0)
  .sort((a, b) => b.impressoes - a.impressoes);

const pares = candidatas.slice(0, 160);
const teste = pares.filter((_, i) => i % 2 === 0);
const controle = pares.filter((_, i) => i % 2 === 1);
const raiz = path.dirname(fileURLToPath(import.meta.url));
fs.writeFileSync(path.join(raiz, '../src/lib/gsc-teste-paginas.json'),
  JSON.stringify({ geradoEm: new Date().toISOString().slice(0, 10), paginas: teste.map((p) => p.caminho) }, null, 2) + '\n');
const base = ['grupo,caminho,impressoes,cliques,ctr,posicao',
  ...teste.map((p) => `teste,${p.caminho},${p.impressoes},${p.cliques},${p.impressoes ? (p.cliques / p.impressoes).toFixed(4) : 0},${p.posicao}`),
  ...controle.map((p) => `controle,${p.caminho},${p.impressoes},${p.cliques},${p.impressoes ? (p.cliques / p.impressoes).toFixed(4) : 0},${p.posicao}`)];
fs.writeFileSync(path.join(raiz, '../gsc-teste-base.csv'), base.join('\n') + '\n');
console.log(`candidatas=${candidatas.length} teste=${teste.length} controle=${controle.length}`);
