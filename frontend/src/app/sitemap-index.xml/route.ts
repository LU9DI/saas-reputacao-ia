import snapshot from '../../generated/indice-snapshot.json';

// Índice central de descoberta do domínio canônico.
//
// Por que existe: o site principal publica /sitemap.xml (leaf de <urlset>) e o Índice
// Filtra.AI é um app separado, servido em /indice, que publica o próprio sitemap.
// Sem este arquivo o domínio tem dois pontos de descoberta independentes e nenhum
// artefato único que represente "todas as URLs publicadas em filtraai.com".
// O número de URLs do leaf principal não é fixado aqui de propósito: a única
// contagem que este arquivo precisa conhecer é a do Índice (snapshot abaixo).
//
// Regras do Google que este arquivo respeita (Search Central, sitemap index):
//   1. Todo sitemap referenciado precisa estar no mesmo site do índice.
//   2. Todo sitemap referenciado precisa estar no mesmo diretório do índice ou
//      abaixo na hierarquia do site.
//   3. O índice pode listar até 50.000 sitemaps e ter até 50 MB.
// Verificado em produção: as URLs do Índice já são publicadas em
// https://filtraai.com/indice/... (mesmo host), então as condições 1 e 2 valem
// sem cross-site submission. O total de URLs vem do snapshot gerado de
// indice/data; ele inclui base, UFs, municípios, células e rankings.
//
// Decisões deliberadas:
//   - /sitemap.xml continua sendo um <urlset> (leaf). Não é convertido em índice:
//     scripts/submit-indexnow.mjs e consumidores externos leem exatamente essa URL.
//   - Aponta diretamente para os leaves /indice/sitemap/<n>.xml, nunca para o
//     índice do próprio Índice (índice dentro de índice não é documentado).
//   - O Índice usa shards de 10.000 URLs para reduzir o tamanho de cada resposta e
//     diminuir a superfície para timeouts/502 em proxies e crawlers.
//   - Sem <lastmod> no índice. O lastmod do índice se refere à última modificação
//     do ARQUIVO de sitemap, não da página. Cada URL já carrega seu lastmod real
//     dentro dos leaves, que é o que o Google usa.
//   - Nenhuma URL de página aparece aqui: o índice só lista sitemaps, para não
//     duplicar URLs entre o índice central e os leaves.

const base = 'https://filtraai.com';

export const dynamic = 'force-static';

// O número de shards vem do snapshot gerado a partir de indice/data
// (scripts/sync-indice-snapshot.mjs). Não hardcode a lista: quando o Índice
// crescer além de 10.000 URLs por shard, o índice central precisa declarar o
// novo /indice/sitemap/<n>.xml na mesma publicação.
const POR_ARQUIVO = 10000;
const urlsUS = snapshot.urls.eua ?? 0;
const urlsUK = (snapshot.urls as { uk?: number; reinoUnido?: number }).uk ?? (snapshot.urls as { reinoUnido?: number }).reinoUnido ?? 0;
// Países genéricos FR/IE/SG: a chave só existe no snapshot quando há dados.
const urlsGenericos = (['fr', 'ie', 'sg'] as const).map(
  (pais) => [pais, (snapshot.urls as Record<string, number | undefined>)[pais] ?? 0] as const,
);
const urlsBR = Math.max(
  0,
  snapshot.urls.total - urlsUS - urlsUK - urlsGenericos.reduce((t, [, total]) => t + total, 0),
);
const nomesShards = ([['br', urlsBR], ['us', urlsUS], ['uk', urlsUK], ...urlsGenericos] as const).flatMap(([pais, total]) =>
  Array.from({ length: Math.ceil(total / POR_ARQUIVO) }, (_, id) => `${pais}-${id}`),
);
// Folhas segmentadas de descoberta do Índice (hubs-core/entities-tier1/longtail):
// partição exata das mesmas URLs dos shards por país, sem remover nenhuma deles.
// A contagem de folhas é derivada do total do snapshot (hubs-core fecha em 1.000,
// tier1 é o top 12,5% das células); o índice do próprio Índice é a declaração
// autoritativa gerada em runtime. Pós-poda lote 1 (20/12/2026) o snapshot só
// conta BR (28.853): shards br-0..2 + hubs-core-0 + entities-tier1-0 +
// longtail-0..2, sem shard estrangeiro.
const folhasSegmentadas = [
  'hubs-core-0',
  ...Array.from({ length: Math.max(1, Math.ceil((snapshot.urls.total * 0.125) / POR_ARQUIVO)) }, (_, i) => `entities-tier1-${i}`),
  ...Array.from(
    { length: Math.max(1, Math.ceil((snapshot.urls.total - 1000 - Math.ceil(snapshot.urls.total * 0.125)) / POR_ARQUIVO)) },
    (_, i) => `longtail-${i}`,
  ),
];
const SITEMAPS = [
  `${base}/sitemap.xml`,
  // Lote A comercial: leaf segmentado p/ medição isolada no GSC (28d).
  `${base}/sitemap-comercial.xml`,
  ...(nomesShards.length ? nomesShards : ['br-0']).map((nome) => `${base}/indice/sitemap/${nome}.xml`),
  ...folhasSegmentadas.map((nome) => `${base}/indice/sitemap/${nome}.xml`),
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
