import { SITEMAP_COMERCIAL_LASTMOD, SITEMAP_COMERCIAL_PATHS } from '../lib/sitemapComercial';

// Sitemap segmentado do lote A comercial: leaf <urlset> próprio, listado no
// índice central (/sitemap-index.xml) ao lado do core e dos shards do Índice.
// Separado do /sitemap.xml para medir indexação/impressões do lote isolado no
// GSC por 28 dias; se o lote não indexar, consolida nas páginas-mãe com 301.
const base = 'https://filtraai.com';

export const dynamic = 'force-static';

export function GET() {
  const itens = SITEMAP_COMERCIAL_PATHS.map(
    (path) =>
      `  <url><loc>${base}${path}</loc><lastmod>${SITEMAP_COMERCIAL_LASTMOD}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>`,
  ).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${itens}\n</urlset>\n`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
