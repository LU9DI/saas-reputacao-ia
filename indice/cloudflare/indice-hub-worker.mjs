// Worker fino do hub do Índice estático (Cloudflare Static Assets).
//
// As fatias geográficas são assets puros (sem script). Este Worker só roda
// no hub (raiz, metodologia, rankings, llms, sitemaps, _next) e no que não
// casar com asset de nenhuma fatia, para:
//   1. redirect 308 de UF maiúscula (/indice/GO/... -> /indice/go/...),
//      hoje feito por server.mjs no Render;
//   2. negociação Markdown das páginas do hub (Accept: text/markdown),
//      hoje feita por src/proxy.ts — nas fatias geográficas vale a gêmea
//      explícita /indice/md/..., pois asset puro não invoca script;
//   3. 410 para caminho podado (lote 1 estrangeiras ativo; lotes 2 e 3
//      desligados — ver src/lib/poda.ts). Asset podado não é
//      gerado no export, então sem isto cairia no 404 abaixo;
//   4. 404 sem cache para caminho inexistente (abaixo do mínimo etc.).
//
// Atenção de deploy: fatia geográfica antiga (asset puro) responde antes deste
// Worker. O 410 só vale em produção depois de republicar o hub e remover as
// rotas/fatias geo estrangeiras (e as BR, quando os lotes 2 e 3 ativarem).

// PODA:INICIO — espelho de indice/src/lib/poda.ts (lote 1 ativo: estrangeiras
// 410; lote 2 ativo desde 23/12/2026, lote 3 desligado, hubs finais 39, exceção só com backlink
// editorial verificado — ver src/lib/poda.ts). Não editar só aqui:
// poda.test.mjs trava a sincronia entre app, scripts e Workers.
const PODA_LOTE1_ATIVA = true;
const PODA_LOTE2_ATIVA = true;
const PODA_LOTE3_ATIVA = false;
/** Remoção total (25/12/2026, decisão Lucas: tirar o Índice do GSC): todo /indice/* responde 410, hubs incluídos, fora de sitemap. Reversível: desligar e republicar. */
const PODA_TOTAL_ATIVA = true;

/** Caminhos (relativos ao basePath /indice) preservados mesmo se podados. Vazia: só entra URL com backlink externo editorial legítimo verificado (GSC Links/Bing). */
const EXCECOES_PODA = [];

/** Países do lote 1. */
const PAISES_PODADOS = ['us', 'uk', 'fr', 'ie', 'sg'];

/** Slugs de UF do Brasil (página /<uf> é hub mantido; /<uf>/<município> é lote 2; /<uf>/<município>/<segmento> é lote 3). */
const UFS_SLUGS = [
  'ac', 'al', 'ap', 'am',
  'ba', 'ce', 'df', 'es',
  'go', 'ma', 'mt', 'ms',
  'mg', 'pa', 'pb', 'pr',
  'pe', 'pi', 'rj', 'rn',
  'rs', 'ro', 'rr', 'sc',
  'sp', 'se', 'to',
];

/** Segmentos acompanhados (mesmos slugs de data/meta.json). */
const SEGMENTOS_BR = [
  'restaurantes', 'hoteis', 'clinicas', 'profissionais-de-saude',
  'saloes-de-beleza', 'academias', 'farmacias', 'oficinas',
  'supermercados',
];



/** Normaliza para o caminho relativo ao /indice, sem gêmea Markdown nem barra final. */
function normalizarCaminhoPoda(caminho) {
  let p = caminho.split(/[?#]/)[0];
  if (p === '/indice') p = '/';
  else if (p.startsWith('/indice/')) p = p.slice('/indice'.length);
  if (p === '/md') p = '/';
  else if (p.startsWith('/md/')) p = p.slice('/md'.length);
  if (p.endsWith('.md')) p = p.slice(0, -'.md'.length);
  if (p === '/index') p = '/';
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p || '/';
}

/**
 * Lote ao qual o caminho pertence pelo padrão, ignorando flags e exceções:
 * 1 = estrangeiro, 2 = município/ranking BR, 3 = folha município×segmento,
 * 0 = hub mantido ou caminho desconhecido
 * (desconhecido continua 404, não vira 410).
 */
function loteDoCaminho(caminho) {
  const p = normalizarCaminhoPoda(caminho);
  const partes = p.split('/').filter(Boolean);
  if (partes.length === 0) return 0;
  if (PAISES_PODADOS.includes(partes[0])) return 1;
  if (partes[0] === 'rankings') {
    // Hubs mantidos: /rankings/ativos e /rankings/ativos/<segmento> (9).
    if (partes[1] === 'ativos' && partes.length === 2) return 0;
    if (partes[1] === 'ativos' && partes.length === 3 && SEGMENTOS_BR.includes(partes[2])) return 0;
    // Lote 2: rankings segmento×UF e rankings de aberturas (hub + segmento×ano).
    if (partes[1] === 'ativos' && partes.length === 4 && SEGMENTOS_BR.includes(partes[2]) && UFS_SLUGS.includes(partes[3])) return 2;
    if (partes[1] === 'aberturas' && partes.length === 2) return 2;
    if (partes[1] === 'aberturas' && partes.length === 4 && SEGMENTOS_BR.includes(partes[2]) && /^\d{4}$/.test(partes[3])) return 2;
    return 0;
  }
  if (partes[0] === 'metodologia' && partes.length === 1) return 0;
  if (UFS_SLUGS.includes(partes[0])) {
    if (partes.length === 1) return 0;
    if (partes.length === 2) return 2;
    if (partes.length === 3 && SEGMENTOS_BR.includes(partes[2])) return 3;
    return 0;
  }
  return 0;
}

/** Exceção sempre vence a poda (só backlink editorial verificado; continua 200). */
function ehExcecaoPoda(caminho, excecoes = EXCECOES_PODA) {
  const p = normalizarCaminhoPoda(caminho);
  return excecoes.some((e) => normalizarCaminhoPoda(e) === p);
}

/** True se o caminho deve sair do sitemap/export e responder 410. */
function ehCaminhoPodado(caminho, opcoes = {}) {
  if (ehExcecaoPoda(caminho, opcoes.excecoes ?? EXCECOES_PODA)) return false;
  if (opcoes.total ?? PODA_TOTAL_ATIVA) return true;
  const lote = loteDoCaminho(caminho);
  if (lote === 1) return opcoes.lote1 ?? PODA_LOTE1_ATIVA;
  if (lote === 2) return opcoes.lote2 ?? PODA_LOTE2_ATIVA;
  if (lote === 3) return opcoes.lote3 ?? PODA_LOTE3_ATIVA;
  return false;
}

/** Shard de sitemap de país podado (us-0.xml etc.): também 410, não 404. */
function ehShardSitemapPodado(caminho, opcoes = {}) {
  const p = normalizarCaminhoPoda(caminho);
  if ((opcoes.total ?? PODA_TOTAL_ATIVA) && /^\/sitemap(-index\.xml|\/[^/]+\.xml)$/.test(p)) return true;
  const m = p.match(/^\/sitemap\/(us|uk|fr|ie|sg)-\d+\.xml$/);
  return Boolean(m) && (opcoes.lote1 ?? PODA_LOTE1_ATIVA);
}
// PODA:FIM

const pedeMarkdown = (accept) => {
  if (!accept) return false;
  const a = accept.toLowerCase();
  return a.includes('text/markdown') && !a.includes('text/html');
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const segmentos = url.pathname.split('/');
    // ['', 'indice', '<uf>', ...]
    if (
      request.method === 'GET' &&
      segmentos[1] === 'indice' &&
      /^[A-Z]{2}$/.test(segmentos[2] ?? '')
    ) {
      segmentos[2] = segmentos[2].toLowerCase();
      url.pathname = segmentos.join('/');
      return Response.redirect(url.toString(), 308);
    }

    if (
      (request.method === 'GET' || request.method === 'HEAD') &&
      (ehCaminhoPodado(url.pathname) || ehShardSitemapPodado(url.pathname))
    ) {
      return new Response(request.method === 'HEAD' ? null : '410 Gone — página removida do Índice Filtra.AI.\n', {
        status: 410,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'X-Robots-Tag': 'noindex',
          'Cache-Control': 'public, max-age=3600, s-maxage=86400',
        },
      });
    }

    if (request.method === 'GET' && pedeMarkdown(request.headers.get('accept'))) {
      const caminho = url.pathname.replace(/^\/indice/, '');
      if (!caminho.startsWith('/md') && !/\.[a-z0-9]+$/i.test(caminho)) {
        const gemea = new URL(request.url);
        gemea.pathname = `/indice/md${caminho === '/' || caminho === '' ? '/index.md' : `${caminho}.md`}`;
        const resposta = await env.ASSETS.fetch(new Request(gemea, request));
        if (resposta.ok) {
          const headers = new Headers(resposta.headers);
          headers.set('Content-Type', 'text/markdown; charset=utf-8');
          headers.set('X-Robots-Tag', 'noindex, follow');
          headers.set('Vary', 'Accept');
          headers.set('Cache-Control', 'private, no-store');
          return new Response(resposta.body, { status: 200, headers });
        }
      }
    }

    let resposta;
    try {
      resposta = await env.ASSETS.fetch(request);
    } catch {
      // GSC 15/12/2026: 260 URLs com 5xx, nao reproduzido em amostra.
      // Excecao do ASSETS sem tratamento vira 500 cru do Worker; responder
      // 503 controlado com Retry-After sinaliza transitorio ao crawler e
      // evita cachear o erro. Nao mascara 404 nem sucesso.
      return new Response('Service Unavailable', {
        status: 503,
        headers: {
          'Retry-After': '60',
          'Cache-Control': 'private, no-cache, no-store, max-age=0, must-revalidate',
          'X-Robots-Tag': 'noindex',
        },
      });
    }
    if (resposta.status === 404) {
      const headers = new Headers(resposta.headers);
      headers.set('Cache-Control', 'private, no-cache, no-store, max-age=0, must-revalidate');
      headers.set('X-Robots-Tag', 'noindex');
      return new Response(resposta.body, { status: 404, headers });
    }
    return resposta;
  },
};
