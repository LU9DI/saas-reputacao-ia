import type { MetadataRoute } from 'next';

const base = 'https://filtraai.com';

// Next 16 + `output: export` exigem rota explicitamente estática.
export const dynamic = 'force-static';

// Crawlers de busca/resposta e de treinamento/corpus que declaramos explicitamente.
// Motivo: um crawler que encontra um grupo com o próprio nome obedece SÓ a esse
// grupo e ignora `User-agent: *`. Sem o grupo explícito, o comportamento fica
// implícito e pode divergir entre provedores. Aqui a decisão é deliberada:
// permitimos rastreamento e citação, e mantemos /api/ bloqueado em todos.
const AI_CRAWLERS = [
  // Busca e respostas em assistentes
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'Claude-SearchBot',
  'Claude-User',
  'DuckAssistBot',
  'MistralAI-User',
  // Treinamento / corpus (inclui grounding de Gemini e Common Crawl)
  'GPTBot',
  'ClaudeBot',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'meta-externalagent',
  'Amazonbot',
];

// Páginas privadas levam noindex no HTML; continuam rastreáveis para que o
// crawler consiga observar a diretiva. Não bloqueamos rotas privadas aqui.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/'],
      },
      ...AI_CRAWLERS.map((userAgent) => ({
        userAgent,
        allow: '/',
        disallow: ['/api/'],
      })),
    ],
    // O Índice Filtra.AI é um app separado em /indice e mantém o próprio sitemap.
    // O sitemap principal não deve listar essas URLs. O índice central em
    // /sitemap-index.xml é o ponto único de descoberta do domínio e lista os dois leaves.
    // Índice central (lista todos os leaves) + leaf principal exigido pelo CI
    // atual (.github/workflows/ci.yml faz grep dele; sem permissão workflows
    // para atualizar o workflow). Comercial e Índice não são redeclarados:
    // redeclarar leaves fazia o GSC contar as mesmas URLs várias vezes.
    sitemap: [`${base}/sitemap-index.xml`, `${base}/sitemap.xml`],
  };
}
