import { markdownDaPagina } from '@/lib/llms';
import { paramsMarkdown } from '@/lib/export-params';
import { ehCaminhoPodado } from '@/lib/poda';

type Props = { params: Promise<{ caminho?: string[] }> };

/**
 * Gêmea em Markdown de cada página do Índice, para agentes.
 *
 * A URL canônica continua sendo o HTML; o `.md` fica fora do sitemap e é
 * descoberto por /indice/llms.txt. `X-Robots-Tag: noindex` evita que o texto
 * bruto dispute indexação com a página canônica.
 */
// force-static nos dois mundos: no Render, generateStaticParams vazio gera sob
// demanda e cacheia (dynamicParams padrão); no export estático (Cloudflare),
// todas as gêmeas são pré-geradas e os headers (X-Robots-Tag, Link canonical)
// passam ao Worker fino, pois arquivo estático não carrega header.
export const dynamic = 'force-static';

export async function generateStaticParams() {
  return paramsMarkdown();
}

export async function GET(_request: Request, { params }: Props) {
  const { caminho: bruto = [] } = await params;
  // Export estático gera .../pagina.md (e md/index.md na raiz); Render, sem sufixo.
  const caminho =
    bruto.length === 1 && bruto[0] === 'index.md'
      ? []
      : bruto.map((parte, i) => (i === bruto.length - 1 ? parte.replace(/\.md$/, '') : parte));
  if (ehCaminhoPodado(`/${caminho.join('/')}`)) {
    return new Response('410 Gone — página removida do Índice Filtra.AI.\n', {
      status: 410,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' },
    });
  }
  const pagina = markdownDaPagina(caminho);
  if (!pagina) {
    return new Response('Not found\n', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' },
    });
  }
  return new Response(pagina.corpo, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      Link: `<${pagina.htmlUrl}>; rel="canonical"`,
      'X-Robots-Tag': 'noindex, follow',
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
