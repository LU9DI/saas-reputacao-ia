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
 * "br:sp", "us:california" ou "hub".
 */
export function chaveDoArquivo(relativo) {
  const partes = relativo.split('/').filter(Boolean);
  if (partes[0] !== 'indice') return 'hub';
  const resto = partes.slice(1);
  // Gêmea Markdown segue a geografia da página HTML.
  const alvo = resto[0] === 'md' || resto[0] === 'md.html' || resto[0] === 'md.md' ? resto.slice(1) : resto;
  if (alvo.length === 0) return 'hub';
  const primeiro = alvo[0].replace(/\.(html|txt|md)$/, '');
  if (UFS.has(primeiro)) return `br:${primeiro}`;
  if (primeiro === 'us') {
    const estado = (alvo[1] ?? '').replace(/\.(html|md)$/, '');
    if (estado && estado !== 'methodology') return `us:${estado}`;
    return 'hub';
  }
  return 'hub';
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
    const [pais, geo] = chave.split(':');
    const prefixo = pais === 'br' ? geo : `us/${geo}`;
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
