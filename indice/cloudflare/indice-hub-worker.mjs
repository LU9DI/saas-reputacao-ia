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
//   3. 404 sem cache para caminho inexistente (abaixo do mínimo etc.).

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

    const resposta = await env.ASSETS.fetch(request);
    if (resposta.status === 404) {
      const headers = new Headers(resposta.headers);
      headers.set('Cache-Control', 'private, no-cache, no-store, max-age=0, must-revalidate');
      headers.set('X-Robots-Tag', 'noindex');
      return new Response(resposta.body, { status: 404, headers });
    }
    return resposta;
  },
};
