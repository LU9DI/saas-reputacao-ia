// Poda do /indice/ — configuração central, reversível, sem deletar dados.
//
// Decisão do usuário (20/12/2026): podar em lotes, mantendo só hubs agregados
// brasileiros. Contexto medido: 158.736 URLs publicadas (BR 28.853, US 91.497,
// UK 31.335, FR 5.323, IE 784, SG 944) e 127.337 URLs "detectada, mas não
// indexada" no GSC — orçamento de rastreamento gasto em folha estrangeira e
// município×segmento sem sinal.
//
// LOTE 1 (ATIVO): tudo de /us, /uk, /fr, /ie e /sg (129.883 URLs) sai do
// sitemap/export e responde 410. Os dados (data-us/, data-uk/, data-fr/,
// data-ie/, data-sg/) ficam intactos no repo: reverter é desligar a flag.
//
// LOTE 2 (MECANISMO PRONTO, DESLIGADO): folhas BR município e
// município×segmento + rankings de ativos por UF fracos responderiam 410,
// mantendo ~138 hubs (/, /metodologia, /rankings/ativos, /rankings/aberturas,
// 27 aberturas segmento×ano, 9 ativos por segmento, 71 ativos segmento×UF com
// >= 100 municípios publicados e as 27 UFs; capitais ficam fora para não
// estourar o teto de ~150 — a capital continua coberta pela página da UF e
// pelos rankings, e pode voltar como exceção). NÃO ativar sem a lista
// explícita de exceções do GSC: em 28 dias (21/11–18/12/2026) o /indice/
// somou 195 cliques e 19.565 impressões (posição 9,7; 195 dos 197 cliques do
// domínio), com 184 páginas com clique e pelo menos 1.000 com impressão — o
// topo é página de supermercados por cidade. Ativar o lote 2 sem preservar
// essas páginas apagaria justamente o que tem sinal. Critério aprovado para
// exceção: clique, >= 50 impressões/90 dias ou backlink.
//
// EXCECOES_PODA está VAZIA de propósito: a lista completa das páginas com
// sinal ainda não foi exportada do GSC. Não inventar exceção aqui.
//
// Reversão de qualquer lote: desligar a flag abaixo (e republicar sitemaps/
// fatias/proxy). Nenhum dado é apagado por esta poda.
//
// Espelhos obrigatórios (mesma regra, unidades de deploy distintas; o teste
// scripts/lib/poda.test.mjs trava a sincronia entre todos):
//   - indice/src/lib/poda.ts        (app Next: sitemap, export, proxy, llms)
//   - indice/scripts/lib/poda.mjs   (artefato estático de sitemaps e testes)
//   - indice/cloudflare/indice-hub-worker.mjs  (410 no hub estático)
//   - infra/cloudflare/filtra-indice-proxy.js  (410 antes de cache/KV)

export const PODA_LOTE1_ATIVA = true;
export const PODA_LOTE2_ATIVA = false;

/** Caminhos (relativos ao basePath /indice) preservados mesmo se podados. Vazia aguardando export do GSC. */
export const EXCECOES_PODA: string[] = [];

/** Países do lote 1. */
export const PAISES_PODADOS = ['us', 'uk', 'fr', 'ie', 'sg'];

/** Slugs de UF do Brasil (página /<uf> é hub mantido; /<uf>/<município> é folha do lote 2). */
export const UFS_SLUGS = [
  'ac', 'al', 'ap', 'am', 'ba', 'ce', 'df', 'es', 'go', 'ma', 'mt', 'ms', 'mg',
  'pa', 'pb', 'pr', 'pe', 'pi', 'rj', 'rn', 'rs', 'ro', 'rr', 'sc', 'sp', 'se', 'to',
];

/** Segmentos acompanhados (mesmos slugs de data/meta.json). */
export const SEGMENTOS_BR = [
  'restaurantes', 'hoteis', 'clinicas', 'profissionais-de-saude',
  'saloes-de-beleza', 'academias', 'farmacias', 'oficinas', 'supermercados',
];

/**
 * Recorte estadual de ranking mantido no lote 2: só segmento×UF com pelo menos
 * 100 municípios publicados (71 dos 208 atuais). Com o limiar antigo (10)
 * seriam 208 e o total mantido passaria de 275 hubs, acima do teto de ~150.
 * A lista é explícita porque a regra precisa ser pura (proxy/Worker não leem
 * a base); poda.test.mjs recomputa a lista dos dados e falha se divergir —
 * numa nova competência, regenerar a lista é parte da publicação.
 */
export const MIN_MUNICIPIOS_RANKING_UF_MANTIDO = 100;
export const RANKINGS_UF_MANTIDOS: string[] = [
  '/rankings/ativos/restaurantes/ba',
  '/rankings/ativos/restaurantes/ce',
  '/rankings/ativos/restaurantes/go',
  '/rankings/ativos/restaurantes/ma',
  '/rankings/ativos/restaurantes/mg',
  '/rankings/ativos/restaurantes/mt',
  '/rankings/ativos/restaurantes/pa',
  '/rankings/ativos/restaurantes/pb',
  '/rankings/ativos/restaurantes/pe',
  '/rankings/ativos/restaurantes/pi',
  '/rankings/ativos/restaurantes/pr',
  '/rankings/ativos/restaurantes/rn',
  '/rankings/ativos/restaurantes/rs',
  '/rankings/ativos/restaurantes/sc',
  '/rankings/ativos/restaurantes/sp',
  '/rankings/ativos/hoteis/mg',
  '/rankings/ativos/hoteis/sp',
  '/rankings/ativos/clinicas/ba',
  '/rankings/ativos/clinicas/go',
  '/rankings/ativos/clinicas/mg',
  '/rankings/ativos/clinicas/pr',
  '/rankings/ativos/clinicas/rs',
  '/rankings/ativos/clinicas/sc',
  '/rankings/ativos/clinicas/sp',
  '/rankings/ativos/profissionais-de-saude/ba',
  '/rankings/ativos/profissionais-de-saude/go',
  '/rankings/ativos/profissionais-de-saude/mg',
  '/rankings/ativos/profissionais-de-saude/pr',
  '/rankings/ativos/profissionais-de-saude/rs',
  '/rankings/ativos/profissionais-de-saude/sc',
  '/rankings/ativos/profissionais-de-saude/sp',
  '/rankings/ativos/saloes-de-beleza/ba',
  '/rankings/ativos/saloes-de-beleza/ce',
  '/rankings/ativos/saloes-de-beleza/go',
  '/rankings/ativos/saloes-de-beleza/mg',
  '/rankings/ativos/saloes-de-beleza/mt',
  '/rankings/ativos/saloes-de-beleza/pa',
  '/rankings/ativos/saloes-de-beleza/pe',
  '/rankings/ativos/saloes-de-beleza/pr',
  '/rankings/ativos/saloes-de-beleza/rn',
  '/rankings/ativos/saloes-de-beleza/rs',
  '/rankings/ativos/saloes-de-beleza/sc',
  '/rankings/ativos/saloes-de-beleza/sp',
  '/rankings/ativos/academias/mg',
  '/rankings/ativos/academias/rs',
  '/rankings/ativos/academias/sp',
  '/rankings/ativos/farmacias/ba',
  '/rankings/ativos/farmacias/ce',
  '/rankings/ativos/farmacias/go',
  '/rankings/ativos/farmacias/ma',
  '/rankings/ativos/farmacias/mg',
  '/rankings/ativos/farmacias/pa',
  '/rankings/ativos/farmacias/pe',
  '/rankings/ativos/farmacias/pr',
  '/rankings/ativos/farmacias/rs',
  '/rankings/ativos/farmacias/sc',
  '/rankings/ativos/farmacias/sp',
  '/rankings/ativos/oficinas/ba',
  '/rankings/ativos/oficinas/ce',
  '/rankings/ativos/oficinas/go',
  '/rankings/ativos/oficinas/mg',
  '/rankings/ativos/oficinas/mt',
  '/rankings/ativos/oficinas/pe',
  '/rankings/ativos/oficinas/pr',
  '/rankings/ativos/oficinas/rs',
  '/rankings/ativos/oficinas/sc',
  '/rankings/ativos/oficinas/sp',
  '/rankings/ativos/supermercados/mg',
  '/rankings/ativos/supermercados/pr',
  '/rankings/ativos/supermercados/rs',
  '/rankings/ativos/supermercados/sp',
];

export type OpcoesPoda = { lote1?: boolean; lote2?: boolean; excecoes?: string[] };

/** Normaliza para o caminho relativo ao /indice, sem gêmea Markdown nem barra final. */
export function normalizarCaminhoPoda(caminho: string): string {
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
 * 1 = estrangeiro, 2 = folha BR, 0 = hub mantido ou caminho desconhecido
 * (desconhecido continua 404, não vira 410).
 */
export function loteDoCaminho(caminho: string): 0 | 1 | 2 {
  const p = normalizarCaminhoPoda(caminho);
  const partes = p.split('/').filter(Boolean);
  if (partes.length === 0) return 0;
  if (PAISES_PODADOS.includes(partes[0])) return 1;
  if (partes[0] === 'rankings') {
    if (
      partes.length === 4 &&
      partes[1] === 'ativos' &&
      SEGMENTOS_BR.includes(partes[2]) &&
      UFS_SLUGS.includes(partes[3]) &&
      !RANKINGS_UF_MANTIDOS.includes(p)
    ) {
      return 2;
    }
    return 0;
  }
  if (partes[0] === 'metodologia') return 0;
  if (UFS_SLUGS.includes(partes[0])) {
    if (partes.length === 1) return 0;
    if (partes.length === 2) return 2;
    if (partes.length === 3 && SEGMENTOS_BR.includes(partes[2])) return 2;
    return 0;
  }
  return 0;
}

/** Exceção sempre vence a poda (página com sinal no GSC continua 200). */
export function ehExcecaoPoda(caminho: string, excecoes: string[] = EXCECOES_PODA): boolean {
  const p = normalizarCaminhoPoda(caminho);
  return excecoes.some((e) => normalizarCaminhoPoda(e) === p);
}

/** True se o caminho deve sair do sitemap/export e responder 410. */
export function ehCaminhoPodado(caminho: string, opcoes: OpcoesPoda = {}): boolean {
  if (ehExcecaoPoda(caminho, opcoes.excecoes ?? EXCECOES_PODA)) return false;
  const lote = loteDoCaminho(caminho);
  if (lote === 1) return opcoes.lote1 ?? PODA_LOTE1_ATIVA;
  if (lote === 2) return opcoes.lote2 ?? PODA_LOTE2_ATIVA;
  return false;
}

/** Shard de sitemap de país podado (us-0.xml etc.): também 410, não 404. */
export function ehShardSitemapPodado(caminho: string, opcoes: OpcoesPoda = {}): boolean {
  const p = normalizarCaminhoPoda(caminho);
  const m = p.match(/^\/sitemap\/(us|uk|fr|ie|sg)-\d+\.xml$/);
  return Boolean(m) && (opcoes.lote1 ?? PODA_LOTE1_ATIVA);
}
