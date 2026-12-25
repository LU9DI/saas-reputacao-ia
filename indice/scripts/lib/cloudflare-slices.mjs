// Fatiamento do export estático do Índice para Workers Static Assets (Free).
//
// Limite do plano Free: 20.000 arquivos por Worker. O export completo
// (HTML + gêmeas Markdown de ~44 mil URLs) passa disso, então os arquivos são
// agrupados por geografia (UF no Brasil, estado nos EUA) e empacotados em
// fatias abaixo do limite. Cada fatia vira um Worker só de assets estáticos
// (requisição a asset é gratuita/ilimitada e não invoca script), com rotas
// específicas: filtraai.com/indice/<uf>/* e filtraai.com/indice/md/<uf>/*.
//
// Hub (raiz, metodologia, rankings, llms, sitemaps, _next) fica numa fatia
// própria com o Worker fino (redirect de UF maiúscula, 404, negociação
// Markdown das páginas do hub) e rota curinga /indice/* como fallback:
// rotas mais específicas das fatias geográficas vencem o curinga.

import { ehCaminhoPodado, ehShardSitemapPodado } from './poda.mjs';

export const MAX_ARQUIVOS_FREE = 20_000;
// Margem para crescimento mensal dos dados sem refazer o desenho.
export const MAX_ARQUIVOS_FATIA = 19_000;

const UFS = new Set([
  'ac', 'al', 'ap', 'am', 'ba', 'ce', 'df', 'es', 'go', 'ma', 'mt', 'ms', 'mg',
  'pa', 'pb', 'pr', 'pe', 'pi', 'rj', 'rn', 'rs', 'ro', 'rr', 'sc', 'sp', 'se', 'to',
]);

/**
 * Classifica um arquivo do export (caminho relativo à raiz do domínio,
 * ex.: "indice/sp/sao-paulo/restaurantes.html") na chave geográfica da fatia:
 * "br:sp", "us:california", "fr:<regiao>" ou "hub".
 */
const limpar = (valor) => (valor ?? '').replace(/\.(html|txt|md)$/, '');

export function chaveDoArquivo(relativo, { detalhar = false } = {}) {
  const partes = relativo.split('/').filter(Boolean);
  if (partes[0] !== 'indice') return 'hub';
  const resto = partes.slice(1);
  const alvo = resto[0] === 'md' || resto[0] === 'md.html' || resto[0] === 'md.md' ? resto.slice(1) : resto;
  if (alvo.length === 0) return 'hub';
  const primeiro = limpar(alvo[0]);
  if (UFS.has(primeiro)) {
    const municipio = limpar(alvo[1]);
    return detalhar && municipio ? `br:${primeiro}:${municipio}` : `br:${primeiro}`;
  }
  if (primeiro === 'us' || primeiro === 'uk' || primeiro === 'fr' || primeiro === 'ie' || primeiro === 'sg') {
    const geo = limpar(alvo[1]);
    // Hub do país e metodologia (methodology/methodologie) ficam na fatia hub;
    // região vira chave fr:/ie:/sg:<regiao> (detalhar subdivide por segmento).
    if (!geo || geo === 'methodology' || geo === 'methodologie') return 'hub';
    const localidade = limpar(alvo[2]);
    return detalhar && localidade ? `${primeiro}:${geo}:${localidade}` : `${primeiro}:${geo}`;
  }
  return 'hub';
}

/** Reagrupa arquivos de grupos acima do limite pela localidade seguinte. */
export function subdividirGrupos(arquivos, maxArquivos = MAX_ARQUIVOS_FATIA) {
  const grupos = new Map();
  const adicionar = (chave, arquivo) => {
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(arquivo);
  };
  for (const arquivo of arquivos) adicionar(chaveDoArquivo(arquivo), arquivo);
  for (const [chave, itens] of [...grupos.entries()]) {
    if (chave === 'hub' || itens.length <= maxArquivos) continue;
    grupos.delete(chave);
    for (const arquivo of itens) adicionar(chaveDoArquivo(arquivo, { detalhar: true }), arquivo);
  }
  return grupos;
}

/**
 * Empacota grupos geográficos em fatias de até `maxArquivos` arquivos
 * (first-fit decreasing, determinístico). O hub é sempre a fatia 0 e nunca
 * recebe geografia, para a rota curinga ficar isolada.
 * Entrada: Map chave -> nº de arquivos. Saída: [{ nome, chaves, arquivos }].
 */
export function empacotarFatias(contagens, maxArquivos = MAX_ARQUIVOS_FATIA) {
  const hub = contagens.get('hub') ?? 0;
  if (hub > maxArquivos) throw new Error(`hub com ${hub} arquivos passa do limite ${maxArquivos}`);
  const grupos = [...contagens.entries()]
    .filter(([chave]) => chave !== 'hub')
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  for (const [chave, qtd] of grupos) {
    if (qtd > maxArquivos) throw new Error(`grupo ${chave} com ${qtd} arquivos passa do limite ${maxArquivos}`);
  }
  const fatias = [{ nome: 'hub', chaves: ['hub'], arquivos: hub }];
  for (const [chave, qtd] of grupos) {
    let fatia = fatias.slice(1).find((f) => f.arquivos + qtd <= maxArquivos);
    if (!fatia) {
      fatia = { nome: `geo-${fatias.length}`, chaves: [], arquivos: 0 };
      fatias.push(fatia);
    }
    fatia.chaves.push(chave);
    fatia.arquivos += qtd;
  }
  return fatias;
}

/** Rotas Cloudflare de uma fatia. */
export function rotasDaFatia(fatia) {
  if (fatia.nome === 'hub') return ['filtraai.com/indice', 'filtraai.com/indice/*'];
  const rotas = [];
  for (const chave of fatia.chaves) {
    const [pais, geo, localidade] = chave.split(':');
    const base = pais === 'br' ? geo : `${pais}/${geo}`;
    const prefixo = localidade ? `${base}/${localidade}` : base;
    rotas.push(`filtraai.com/indice/${prefixo}`, `filtraai.com/indice/${prefixo}/*`);
    rotas.push(`filtraai.com/indice/md/${prefixo}`, `filtraai.com/indice/md/${prefixo}/*`);
  }
  return rotas;
}

/** Conteúdo do _headers de uma fatia (headers que o arquivo estático não carrega). */
export function headersDaFatia() {
  return [
    '/indice/md/*',
    '  X-Robots-Tag: noindex, follow',
    '  Content-Type: text/markdown; charset=utf-8',
    '  X-Content-Type-Options: nosniff',
    '',
    '/indice/llms.txt',
    '  Content-Type: text/plain; charset=utf-8',
    '  X-Content-Type-Options: nosniff',
    '',
    '/indice/llms-full.txt',
    '  Content-Type: text/plain; charset=utf-8',
    '  X-Content-Type-Options: nosniff',
    '',
  ].join('\n');
}

/**
 * Arquivo do export cuja URL está podada (lib/poda): não entra em fatia
 * nenhuma. Páginas estáticas estrangeiras (home/metodologia) ainda são
 * geradas pelo Next mesmo sem generateStaticParams; sem este filtro virariam
 * asset no hub (o Worker responderia 410 antes, mas asset podado não deve
 * nem ser publicado).
 */
export function arquivoPodado(relativo) {
  const partes = relativo.split('/').filter(Boolean);
  if (partes[0] === 'indice.html' || partes[0] === 'indice.txt') return ehCaminhoPodado('/');
  if (partes[0] !== 'indice') return false;
  const caminho = `/${partes.slice(1).join('/')}`.replace(/\.(html|txt)$/, '');
  return ehCaminhoPodado(caminho) || ehShardSitemapPodado(caminho);
}
