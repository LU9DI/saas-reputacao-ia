// Índice central de descoberta do domínio canônico: só produto.
// Remoção total do Índice (25/12/2026, decisão Lucas: tirar do GSC):
// nenhuma folha /indice/sitemap/*.xml é declarada aqui; todo /indice/*
// responde 410 (lib/poda do app do Índice + Workers). Sem disallow no
// robots.txt, para o Google ler o 410 e desindexar.
// /sitemap.xml continua <urlset> (leaf) para IndexNow/consumidores externos.

const base = 'https://filtraai.com';

export const dynamic = 'force-static';

const SITEMAPS = [
  `${base}/sitemap.xml`,
  // Lote A comercial: leaf segmentado p/ medição isolada no GSC (28d).
  `${base}/sitemap-comercial.xml`,
];

export function GET() {
  const itens = SITEMAPS.map((loc) => `  <sitemap><loc>${loc}</loc></sitemap>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${itens}\n</sitemapindex>\n`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
