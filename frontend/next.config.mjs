/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  ...(process.env.CLOUDFLARE_PAGES === '1'
    ? { output: 'export', images: { unoptimized: true } }
    : {}),
  poweredByHeader: false,

  // Builds determinísticos: fixa a raiz do Turbopack nesta pasta
  // (a raiz do repo tem outro lockfile e o Next pede desambiguação).
  turbopack: {
    root: import.meta.dirname,
  },

  // Production frontend is a static export for Cloudflare Pages.

  typescript: {
    ignoreBuildErrors: true,
  },

  // In development, proxy /api to the local backend.
  // In production, the browser calls the Render API directly via NEXT_PUBLIC_API_URL.
  async rewrites() {
    if (process.env.NODE_ENV === 'production') return [];
    const backend = (process.env.BACKEND_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
    return [
      {
        source: '/api/:path*',
        destination: `${backend}/api/:path*`,
      },
    ];
  },

  // Fix legacy localized paths that Search Console has reported as 404.
  // Next.js handles these on Vercel; Cloudflare Pages static export uses public/_redirects.
  // Use explicit statusCode 301 because `permanent: true` produces 308.
  async redirects() {
    if (process.env.CLOUDFLARE_PAGES === '1') return [];
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.filtraai.com' }],
        destination: 'https://filtraai.com/:path*',
        statusCode: 301,
      },
      { source: '/en/hoteis', destination: '/en/hotels', statusCode: 301 },
      { source: '/en/clinicas', destination: '/en/clinics', statusCode: 301 },
      { source: '/en/auditoria-gratuita', destination: '/en/free-review-audit', statusCode: 301 },
      { source: '/en/turismo', destination: '/en/tourism', statusCode: 301 },
      { source: '/es/parceiros', destination: '/es/socios', statusCode: 301 },
      { source: '/es/feedback-de-clientes', destination: '/es/gestion-feedback-clientes', statusCode: 301 },
      { source: '/gestao-de-reputacao', destination: '/gestao-de-reputacao-online', statusCode: 301 },
      // P1 HOF-20261215-12: consolidação anti-canibalização (auditoria comercial).
      { source: '/reputacao-google', destination: '/avaliacoes-google', statusCode: 301 },
      { source: '/feedback-de-clientes', destination: '/gestao-de-feedback', statusCode: 301 },
      { source: '/en/google-reputation', destination: '/en/google-reviews', statusCode: 301 },
      { source: '/es/reputacion-google', destination: '/es/resenas-google', statusCode: 301 },
      { source: '/zh/google-reputation', destination: '/zh/google-reviews', statusCode: 301 },
      { source: '/en/customer-feedback', destination: '/en/customer-feedback-management', statusCode: 301 },
      { source: '/es/feedback-clientes', destination: '/es/gestion-feedback-clientes', statusCode: 301 },
      { source: '/zh/customer-feedback', destination: '/zh/customer-feedback-management', statusCode: 301 },
      { source: '/gestao-de-reputacao-digital', destination: '/gestao-de-reputacao-online', statusCode: 301 },
      { source: '/zh/gestao-de-reputacao-online', destination: '/zh/online-reputation-management', statusCode: 301 },
      { source: '/zh/agencias', destination: '/zh/agencies', statusCode: 301 },
      { source: '/zh/restaurantes', destination: '/zh/restaurants', statusCode: 301 },
      { source: '/zh/avaliacoes-google', destination: '/zh/google-reviews', statusCode: 301 },
      // SEO-01/02 (GSC 06/12/2026): slugs PT sob prefixo de idioma e URLs
      // geográficas sem /indice/ são URLs legadas ainda rastreadas;
      // redirecionar para o equivalente real. Espelhar em public/_redirects
      // (paridade coberta por scripts/test-seo-redirects.mjs).
      { source: '/en/ia', destination: '/en/ai', statusCode: 301 },
      { source: '/zh/ia', destination: '/zh/ai', statusCode: 301 },
      { source: '/en/feedback-de-clientes', destination: '/en/customer-feedback-management', statusCode: 301 },
      { source: '/zh/feedback-de-clientes', destination: '/zh/customer-feedback-management', statusCode: 301 },
      { source: '/en/analise-de-avaliacoes-com-ia', destination: '/en/ai-review-analysis', statusCode: 301 },
      { source: '/es/analise-de-avaliacoes-com-ia', destination: '/es/analisis-resenas-ia', statusCode: 301 },
      { source: '/zh/analise-de-avaliacoes-com-ia', destination: '/zh/ai-review-analysis', statusCode: 301 },
      { source: '/en/gestao-de-reputacao-online', destination: '/en/online-reputation-management', statusCode: 301 },
      { source: '/es/gestao-de-reputacao-online', destination: '/es/gestion-reputacion-online', statusCode: 301 },
      { source: '/en/avaliacoes-google', destination: '/en/google-reviews', statusCode: 301 },
      { source: '/es/avaliacoes-google', destination: '/es/resenas-google', statusCode: 301 },
      { source: '/en/reputacao-google', destination: '/en/google-reviews', statusCode: 301 },
      { source: '/es/reputacao-google', destination: '/es/resenas-google', statusCode: 301 },
      { source: '/zh/reputacao-google', destination: '/zh/google-reviews', statusCode: 301 },
      { source: '/en/como-melhorar-avaliacoes-google', destination: '/en/improve-google-reviews', statusCode: 301 },
      { source: '/es/como-melhorar-avaliacoes-google', destination: '/es/mejorar-resenas-google', statusCode: 301 },
      { source: '/zh/como-melhorar-avaliacoes-google', destination: '/zh/improve-google-reviews', statusCode: 301 },
      { source: '/en/monitoramento-reputacao-online', destination: '/en/online-reputation-monitoring', statusCode: 301 },
      { source: '/es/monitoramento-reputacao-online', destination: '/es/monitoreo-reputacion-online', statusCode: 301 },
      { source: '/zh/monitoramento-reputacao-online', destination: '/zh/online-reputation-monitoring', statusCode: 301 },
      { source: '/en/gestao-de-feedback', destination: '/en/customer-feedback-management', statusCode: 301 },
      { source: '/es/gestao-de-feedback', destination: '/es/gestion-feedback-clientes', statusCode: 301 },
      { source: '/zh/gestao-de-feedback', destination: '/zh/customer-feedback-management', statusCode: 301 },
      { source: '/zh/auditoria-gratuita', destination: '/zh/free-review-audit', statusCode: 301 },
      { source: '/es/hoteis', destination: '/es/hoteles', statusCode: 301 },
      { source: '/zh/hoteis', destination: '/zh/hotels', statusCode: 301 },
      { source: '/zh/turismo', destination: '/zh/tourism', statusCode: 301 },
      { source: '/en/agencias', destination: '/en/agencies', statusCode: 301 },
      { source: '/zh/clinicas', destination: '/zh/clinics', statusCode: 301 },
      { source: '/en/franquias', destination: '/en/franchises', statusCode: 301 },
      { source: '/es/franquias', destination: '/es/franquicias', statusCode: 301 },
      { source: '/zh/franquias', destination: '/zh/franchises', statusCode: 301 },
      { source: '/en/associacoes', destination: '/en/associations', statusCode: 301 },
      { source: '/es/associacoes', destination: '/es/asociaciones', statusCode: 301 },
      { source: '/zh/associacoes', destination: '/zh/associations', statusCode: 301 },
      { source: '/en/restaurantes', destination: '/en/restaurants', statusCode: 301 },
      { source: '/en/como-funciona', destination: '/en/how-it-works', statusCode: 301 },
      { source: '/zh/como-funciona', destination: '/zh/how-it-works', statusCode: 301 },
      { source: '/en/parceiros', destination: '/en/partners', statusCode: 301 },
      { source: '/zh/parceiros', destination: '/zh/partners', statusCode: 301 },
      { source: '/en/pedir-estrela-vs-filtrar', destination: '/en/ask-for-stars-vs-filtering', statusCode: 301 },
      { source: '/es/pedir-estrela-vs-filtrar', destination: '/es/pedir-estrellas-vs-filtrar', statusCode: 301 },
      { source: '/zh/pedir-estrela-vs-filtrar', destination: '/zh/request-stars-vs-filter', statusCode: 301 },
      { source: '/en/blog/como-conseguir-avaliacoes-google', destination: '/en/blog/get-google-reviews', statusCode: 301 },
      { source: '/es/blog/como-conseguir-avaliacoes-google', destination: '/es/blog/conseguir-resenas-google', statusCode: 301 },
      { source: '/zh/blog/como-conseguir-avaliacoes-google', destination: '/zh/blog/google-reviews-guide', statusCode: 301 },
      { source: '/en/blog/gestao-reputacao-online-guia', destination: '/en/blog/online-reputation-management-guide', statusCode: 301 },
      { source: '/es/blog/gestao-reputacao-online-guia', destination: '/es/blog/guia-gestion-reputacion-online', statusCode: 301 },
      { source: '/zh/blog/gestao-reputacao-online-guia', destination: '/zh/blog/online-reputation-management-guide', statusCode: 301 },
      { source: '/en/blog/feedback-cliente-para-reputacao', destination: '/en/blog/customer-feedback-reputation', statusCode: 301 },
      { source: '/es/blog/feedback-cliente-para-reputacao', destination: '/es/blog/feedback-clientes-reputacion', statusCode: 301 },
      { source: '/zh/blog/feedback-cliente-para-reputacao', destination: '/zh/blog/customer-feedback-reputation', statusCode: 301 },
      { source: '/en/blog/seo-local-avaliacoes-local-pack', destination: '/en/blog/local-seo-google-reviews', statusCode: 301 },
      { source: '/es/blog/seo-local-avaliacoes-local-pack', destination: '/es/blog/seo-local-resenas-google', statusCode: 301 },
      { source: '/zh/blog/seo-local-avaliacoes-local-pack', destination: '/zh/blog/local-seo-google-reviews', statusCode: 301 },
      { source: '/en/blog/agencia-vender-gestao-reputacao', destination: '/en/blog/agency-reputation-management', statusCode: 301 },
      { source: '/es/blog/agencia-vender-gestao-reputacao', destination: '/es/blog/agencia-gestion-reputacion', statusCode: 301 },
      { source: '/zh/blog/agencia-vender-gestao-reputacao', destination: '/zh/blog/agency-reputation-management', statusCode: 301 },
      { source: '/zh/marketing-de-reputacao', destination: '/zh/online-reputation-management', statusCode: 301 },
      { source: '/zh/blog/como-pedir-avaliacao-google', destination: '/zh/blog/google-reviews-guide', statusCode: 301 },
      { source: '/zh/blog/como-responder-avaliacoes-negativas', destination: '/blog/como-responder-avaliacoes-negativas', statusCode: 301 },
      { source: '/blog/como-conseguir-mais-avaliacoes-google', destination: '/como-melhorar-avaliacoes-google', statusCode: 301 },
      // Consolidação anti-canibalização 21/12/2026: artigo PT fundido na página canônica.
      { source: '/blog/como-conseguir-avaliacoes-google', destination: '/como-melhorar-avaliacoes-google', statusCode: 301 },
      { source: '/ac', destination: '/indice/ac', statusCode: 301 },
      { source: '/ac/:cidade', destination: '/indice/ac/:cidade', statusCode: 301 },
      { source: '/ac/:cidade/:segmento', destination: '/indice/ac/:cidade/:segmento', statusCode: 301 },
      { source: '/al', destination: '/indice/al', statusCode: 301 },
      { source: '/al/:cidade', destination: '/indice/al/:cidade', statusCode: 301 },
      { source: '/al/:cidade/:segmento', destination: '/indice/al/:cidade/:segmento', statusCode: 301 },
      { source: '/ap', destination: '/indice/ap', statusCode: 301 },
      { source: '/ap/:cidade', destination: '/indice/ap/:cidade', statusCode: 301 },
      { source: '/ap/:cidade/:segmento', destination: '/indice/ap/:cidade/:segmento', statusCode: 301 },
      { source: '/am', destination: '/indice/am', statusCode: 301 },
      { source: '/am/:cidade', destination: '/indice/am/:cidade', statusCode: 301 },
      { source: '/am/:cidade/:segmento', destination: '/indice/am/:cidade/:segmento', statusCode: 301 },
      { source: '/ba', destination: '/indice/ba', statusCode: 301 },
      { source: '/ba/:cidade', destination: '/indice/ba/:cidade', statusCode: 301 },
      { source: '/ba/:cidade/:segmento', destination: '/indice/ba/:cidade/:segmento', statusCode: 301 },
      { source: '/ce', destination: '/indice/ce', statusCode: 301 },
      { source: '/ce/:cidade', destination: '/indice/ce/:cidade', statusCode: 301 },
      { source: '/ce/:cidade/:segmento', destination: '/indice/ce/:cidade/:segmento', statusCode: 301 },
      { source: '/df', destination: '/indice/df', statusCode: 301 },
      { source: '/df/:cidade', destination: '/indice/df/:cidade', statusCode: 301 },
      { source: '/df/:cidade/:segmento', destination: '/indice/df/:cidade/:segmento', statusCode: 301 },
      { source: '/go', destination: '/indice/go', statusCode: 301 },
      { source: '/go/:cidade', destination: '/indice/go/:cidade', statusCode: 301 },
      { source: '/go/:cidade/:segmento', destination: '/indice/go/:cidade/:segmento', statusCode: 301 },
      { source: '/ma', destination: '/indice/ma', statusCode: 301 },
      { source: '/ma/:cidade', destination: '/indice/ma/:cidade', statusCode: 301 },
      { source: '/ma/:cidade/:segmento', destination: '/indice/ma/:cidade/:segmento', statusCode: 301 },
      { source: '/mt', destination: '/indice/mt', statusCode: 301 },
      { source: '/mt/:cidade', destination: '/indice/mt/:cidade', statusCode: 301 },
      { source: '/mt/:cidade/:segmento', destination: '/indice/mt/:cidade/:segmento', statusCode: 301 },
      { source: '/ms', destination: '/indice/ms', statusCode: 301 },
      { source: '/ms/:cidade', destination: '/indice/ms/:cidade', statusCode: 301 },
      { source: '/ms/:cidade/:segmento', destination: '/indice/ms/:cidade/:segmento', statusCode: 301 },
      { source: '/mg', destination: '/indice/mg', statusCode: 301 },
      { source: '/mg/:cidade', destination: '/indice/mg/:cidade', statusCode: 301 },
      { source: '/mg/:cidade/:segmento', destination: '/indice/mg/:cidade/:segmento', statusCode: 301 },
      { source: '/pa', destination: '/indice/pa', statusCode: 301 },
      { source: '/pa/:cidade', destination: '/indice/pa/:cidade', statusCode: 301 },
      { source: '/pa/:cidade/:segmento', destination: '/indice/pa/:cidade/:segmento', statusCode: 301 },
      { source: '/pb', destination: '/indice/pb', statusCode: 301 },
      { source: '/pb/:cidade', destination: '/indice/pb/:cidade', statusCode: 301 },
      { source: '/pb/:cidade/:segmento', destination: '/indice/pb/:cidade/:segmento', statusCode: 301 },
      { source: '/pr', destination: '/indice/pr', statusCode: 301 },
      { source: '/pr/:cidade', destination: '/indice/pr/:cidade', statusCode: 301 },
      { source: '/pr/:cidade/:segmento', destination: '/indice/pr/:cidade/:segmento', statusCode: 301 },
      { source: '/pe', destination: '/indice/pe', statusCode: 301 },
      { source: '/pe/:cidade', destination: '/indice/pe/:cidade', statusCode: 301 },
      { source: '/pe/:cidade/:segmento', destination: '/indice/pe/:cidade/:segmento', statusCode: 301 },
      { source: '/pi', destination: '/indice/pi', statusCode: 301 },
      { source: '/pi/:cidade', destination: '/indice/pi/:cidade', statusCode: 301 },
      { source: '/pi/:cidade/:segmento', destination: '/indice/pi/:cidade/:segmento', statusCode: 301 },
      { source: '/rj', destination: '/indice/rj', statusCode: 301 },
      { source: '/rj/:cidade', destination: '/indice/rj/:cidade', statusCode: 301 },
      { source: '/rj/:cidade/:segmento', destination: '/indice/rj/:cidade/:segmento', statusCode: 301 },
      { source: '/rn', destination: '/indice/rn', statusCode: 301 },
      { source: '/rn/:cidade', destination: '/indice/rn/:cidade', statusCode: 301 },
      { source: '/rn/:cidade/:segmento', destination: '/indice/rn/:cidade/:segmento', statusCode: 301 },
      { source: '/rs', destination: '/indice/rs', statusCode: 301 },
      { source: '/rs/:cidade', destination: '/indice/rs/:cidade', statusCode: 301 },
      { source: '/rs/:cidade/:segmento', destination: '/indice/rs/:cidade/:segmento', statusCode: 301 },
      { source: '/ro', destination: '/indice/ro', statusCode: 301 },
      { source: '/ro/:cidade', destination: '/indice/ro/:cidade', statusCode: 301 },
      { source: '/ro/:cidade/:segmento', destination: '/indice/ro/:cidade/:segmento', statusCode: 301 },
      { source: '/rr', destination: '/indice/rr', statusCode: 301 },
      { source: '/rr/:cidade', destination: '/indice/rr/:cidade', statusCode: 301 },
      { source: '/rr/:cidade/:segmento', destination: '/indice/rr/:cidade/:segmento', statusCode: 301 },
      { source: '/sc', destination: '/indice/sc', statusCode: 301 },
      { source: '/sc/:cidade', destination: '/indice/sc/:cidade', statusCode: 301 },
      { source: '/sc/:cidade/:segmento', destination: '/indice/sc/:cidade/:segmento', statusCode: 301 },
      { source: '/sp', destination: '/indice/sp', statusCode: 301 },
      { source: '/sp/:cidade', destination: '/indice/sp/:cidade', statusCode: 301 },
      { source: '/sp/:cidade/:segmento', destination: '/indice/sp/:cidade/:segmento', statusCode: 301 },
      { source: '/se', destination: '/indice/se', statusCode: 301 },
      { source: '/se/:cidade', destination: '/indice/se/:cidade', statusCode: 301 },
      { source: '/se/:cidade/:segmento', destination: '/indice/se/:cidade/:segmento', statusCode: 301 },
      { source: '/to', destination: '/indice/to', statusCode: 301 },
      { source: '/to/:cidade', destination: '/indice/to/:cidade', statusCode: 301 },
      { source: '/to/:cidade/:segmento', destination: '/indice/to/:cidade/:segmento', statusCode: 301 },
      { source: '/es/:cidade/restaurantes', destination: '/indice/es/:cidade/restaurantes', statusCode: 301 },
      { source: '/es/:cidade/hoteis', destination: '/indice/es/:cidade/hoteis', statusCode: 301 },
      { source: '/es/:cidade/clinicas', destination: '/indice/es/:cidade/clinicas', statusCode: 301 },
      { source: '/es/:cidade/profissionais-de-saude', destination: '/indice/es/:cidade/profissionais-de-saude', statusCode: 301 },
      { source: '/es/:cidade/saloes-de-beleza', destination: '/indice/es/:cidade/saloes-de-beleza', statusCode: 301 },
      { source: '/es/:cidade/academias', destination: '/indice/es/:cidade/academias', statusCode: 301 },
      { source: '/es/:cidade/farmacias', destination: '/indice/es/:cidade/farmacias', statusCode: 301 },
      { source: '/es/:cidade/oficinas', destination: '/indice/es/:cidade/oficinas', statusCode: 301 },
      { source: '/es/:cidade/supermercados', destination: '/indice/es/:cidade/supermercados', statusCode: 301 },
      // GSC 15/12/2026: legado da era filtros de produtos retorna 404 sem
      // redirect (2.535 no GSC) e sitemaps filhos antigos na raiz retornam
      // 404 (reais em /indice/sitemap/). Destinos tematicos atuais, nunca
      // home generica. Espelhar em public/_redirects (paridade testada).
      { source: '/supermercado', destination: '/gestao-de-reputacao-online', statusCode: 301 },
      { source: '/produtos', destination: '/dot', statusCode: 301 },
      { source: '/produtos/:slug', destination: '/dot', statusCode: 301 },
      { source: '/solucoes', destination: '/gestao-de-reputacao-online', statusCode: 301 },
      { source: '/solucoes/:slug', destination: '/gestao-de-reputacao-online', statusCode: 301 },
      { source: '/plataformas', destination: '/dot', statusCode: 301 },
      { source: '/plataformas/:slug', destination: '/dot', statusCode: 301 },
      { source: '/guias', destination: '/blog', statusCode: 301 },
      { source: '/guias/:slug', destination: '/blog', statusCode: 301 },
      { source: '/guides', destination: '/en/blog', statusCode: 301 },
      { source: '/guides/:slug', destination: '/en/blog', statusCode: 301 },
      { source: '/sitemap-us-0.xml', destination: '/indice/sitemap/us-0.xml', statusCode: 301 },
      { source: '/sitemap-uk-0.xml', destination: '/indice/sitemap/uk-0.xml', statusCode: 301 },
      { source: '/sitemap-fr-0.xml', destination: '/indice/sitemap/fr-0.xml', statusCode: 301 },
      { source: '/sitemap-sg-0.xml', destination: '/indice/sitemap/sg-0.xml', statusCode: 301 },
      { source: '/sitemap-ie-0.xml', destination: '/indice/sitemap/ie-0.xml', statusCode: 301 },
      // GSC 16/12/2026: 404 restantes sao URLs do Indice sem o prefixo
      // /indice/ nos paises (us/uk) e em /rankings; BR e locales ja
      // redirecionavam desde 06/12 e saem no recrawl. fr/ie/sg entram
      // preventivamente no mesmo padrao. Espelhar em public/_redirects.
      { source: '/us', destination: '/indice/us', statusCode: 301 },
      { source: '/us/:a', destination: '/indice/us/:a', statusCode: 301 },
      { source: '/us/:a/:b', destination: '/indice/us/:a/:b', statusCode: 301 },
      { source: '/us/:a/:b/:d', destination: '/indice/us/:a/:b/:d', statusCode: 301 },
      { source: '/uk', destination: '/indice/uk', statusCode: 301 },
      { source: '/uk/:a', destination: '/indice/uk/:a', statusCode: 301 },
      { source: '/uk/:a/:b', destination: '/indice/uk/:a/:b', statusCode: 301 },
      { source: '/uk/:a/:b/:d', destination: '/indice/uk/:a/:b/:d', statusCode: 301 },
      { source: '/fr', destination: '/indice/fr', statusCode: 301 },
      { source: '/fr/:a', destination: '/indice/fr/:a', statusCode: 301 },
      { source: '/fr/:a/:b', destination: '/indice/fr/:a/:b', statusCode: 301 },
      { source: '/fr/:a/:b/:d', destination: '/indice/fr/:a/:b/:d', statusCode: 301 },
      { source: '/ie', destination: '/indice/ie', statusCode: 301 },
      { source: '/ie/:a', destination: '/indice/ie/:a', statusCode: 301 },
      { source: '/ie/:a/:b', destination: '/indice/ie/:a/:b', statusCode: 301 },
      { source: '/ie/:a/:b/:d', destination: '/indice/ie/:a/:b/:d', statusCode: 301 },
      { source: '/sg', destination: '/indice/sg', statusCode: 301 },
      { source: '/sg/:a', destination: '/indice/sg/:a', statusCode: 301 },
      { source: '/sg/:a/:b', destination: '/indice/sg/:a/:b', statusCode: 301 },
      { source: '/sg/:a/:b/:d', destination: '/indice/sg/:a/:b/:d', statusCode: 301 },
      { source: '/rankings/ativos', destination: '/indice/rankings/ativos', statusCode: 301 },
      { source: '/rankings/ativos/:seg', destination: '/indice/rankings/ativos/:seg', statusCode: 301 },
      { source: '/rankings/ativos/:seg/:uf', destination: '/indice/rankings/ativos/:seg/:uf', statusCode: 301 },
      { source: '/rankings/aberturas', destination: '/indice/rankings/aberturas', statusCode: 301 },
      { source: '/rankings/aberturas/:seg', destination: '/indice/rankings/aberturas/:seg', statusCode: 301 },
      { source: '/rankings/aberturas/:seg/:ano', destination: '/indice/rankings/aberturas/:seg/:ano', statusCode: 301 },
    ];
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // HTML precisa revalidar: o corpo muda a cada deploy e o padrão do
          // Next para páginas pré-renderizadas é `s-maxage=31536000`, o que
          // deixaria uma cópia antiga em qualquer cache compartilhado (CDN)
          // por até um ano, invisível para purge até o TTL expirar.
          // `max-age=0, must-revalidate` mantém o HTML sempre verificável e
          // não afeta os arquivos com hash em `/_next/static` (regra abaixo).
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          {
            // Report-only primeiro: coleta violações sem quebrar a página.
            key: 'Content-Security-Policy-Report-Only',
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://connect.facebook.net https://sdk.mercadopago.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https: wss:; frame-src https://www.mercadopago.com.br https://www.mercadopago.com; frame-ancestors 'self'; base-uri 'self'; form-action 'self'",
          },
        ],
      },
      {
        // Build assets têm hash no nome: cache longo e imutável é seguro e
        // precisa sobreviver à regra de revalidação acima.
        source: '/_next/static/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        // Rotas de servidor nunca entram em cache compartilhado.
        source: '/api/:path*',
        headers: [{ key: 'Cache-Control', value: 'private, no-store, max-age=0, must-revalidate' }],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
      {
        source: '/manifest.webmanifest',
        headers: [
          { key: 'Content-Type', value: 'application/manifest+json' },
          { key: 'Cache-Control', value: 'public, max-age=86400' },
        ],
      },
    ];
  },
};

export default nextConfig;
