import { getMeta } from '@/lib/data';
import { nomesShards } from '@/lib/caminhos';
import { BASE } from '@/lib/seo';

export const dynamic = 'force-static';
const POR_ARQUIVO = 10000;

// O Next gera os sitemaps em /sitemap/[id].xml, mas não o arquivo de índice. Este é o índice.
// Mantenha POR_ARQUIVO sincronizado com src/app/sitemap.ts para declarar todos os shards.
export function GET() {
  const lastmod = getMeta().geradoEm;
  const itens = nomesShards(POR_ARQUIVO).map((nome) => `  <sitemap><loc>${BASE}/sitemap/${nome}.xml</loc><lastmod>${lastmod}</lastmod></sitemap>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${itens}\n</sitemapindex>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
