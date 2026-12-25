// Poda do /indice/ — configuração central, reversível, sem deletar dados.
//
// Decisão do usuário (20/12/2026, ajuste aprovado após consulta ao Gemini):
// poda completa em 3 lotes ativáveis em sequência por configuração, para
// executar em 7 dias, mantendo só hubs agregados brasileiros ultra-enxutos.
// Contexto medido: 158.736 URLs publicadas (BR 28.853, US 91.497, UK 31.335,
// FR 5.323, IE 784, SG 944), 127.337 URLs "detectada, mas não indexada" no
// GSC e colapso site-wide de impressões desde 15/12/2026, sem ação manual e
// sem bloqueio técnico para o Googlebot — rebaixamento algorítmico do domínio
// por conteúdo programático em escala. Em 28 dias o /indice/ somou 195
// cliques sem conversão; clique/impressão NÃO é critério de exceção.
//
// HUBS FINAIS (39): núcleo de 12 (/, /metodologia, /rankings/ativos e os 9
// rankings nacionais por segmento) + 27 páginas de UF, que são multissegmento
// completas e ganharam bloco editorial ligando concorrência local a
// reputação/nota no Google. Todo o resto do BR sai: 28.814 URLs.
//
// LOTE 1 (ATIVO, dias 1–2): estrangeiras /us /uk /fr /ie /sg, 129.883 URLs,
// fora de sitemap/export e 410. Dados intactos no repo; reverter é desligar.
//
// LOTE 2 (ATIVO desde 23/12/2026, dias 3–4): 5.248 URLs BR — páginas de município
// (5.012), rankings ativos segmento×UF (208) e rankings de aberturas
// (hub + 27 segmento×ano). Ativação: PODA_LOTE2_ATIVA = true nos 4 espelhos,
// republicar sitemaps/fatias/Workers e purge de cache.
//
// REMOÇÃO TOTAL (ATIVA desde 25/12/2026, decisão Lucas: tirar o Índice do
// GSC): PODA_TOTAL_ATIVA = true nos 4 espelhos; todo /indice/* responde 410
// (hubs incluídos), fora de sitemap central/robots/llms e sem link interno.
// Sem disallow no robots: o Google precisa ler o 410 para desindexar.
// Dados intactos; reverter é desligar a flag e republicar.
//
// LOTE 3 (DESLIGADO, dias 5–7): 23.566 folhas município×segmento, inclusive
// as 184 com clique. Ativação: PODA_LOTE3_ATIVA = true nos 4 espelhos,
// republicar sitemaps/fatias/Workers, purge e reenviar sitemap limpo no
// GSC/Bing. Estado final: sitemap do /indice/ com 39 URLs (teto de 120).
//
// EXCECOES_PODA está VAZIA: exceção só com backlink externo editorial
// legítimo verificado em GSC > Links e Bing Webmaster. Sem lista verificada,
// nenhuma exceção é inventada. Exceção sempre vence a poda e responde 200.
//
// 410, sem noindex permanente, sem 301 em massa e sem bloquear podadas no
// robots.txt (o Google precisa ler o 410). Reversão de qualquer lote:
// desligar a flag e republicar. Nenhum dado é apagado por esta poda.
//
// Espelhos obrigatórios (mesma regra, unidades de deploy distintas; o teste
// scripts/lib/poda.test.mjs trava a sincronia entre todos):
//   - indice/src/lib/poda.ts        (app Next: sitemap, export, proxy, llms)
//   - indice/scripts/lib/poda.mjs   (artefato estático de sitemaps e testes)
//   - indice/cloudflare/indice-hub-worker.mjs  (410 no hub estático)
//   - infra/cloudflare/filtra-indice-proxy.js  (410 antes de cache/KV)

export const PODA_LOTE1_ATIVA = true;
export const PODA_LOTE2_ATIVA = true;
export const PODA_LOTE3_ATIVA = false;
/** Remoção total (25/12/2026, decisão Lucas: tirar o Índice do GSC): todo /indice/* responde 410, hubs incluídos, fora de sitemap. Reversível: desligar e republicar. */
export const PODA_TOTAL_ATIVA = true;

/** Caminhos (relativos ao basePath /indice) preservados mesmo se podados. Vazia: só entra URL com backlink externo editorial legítimo verificado (GSC Links/Bing). */
export const EXCECOES_PODA: string[] = [];

/** Países do lote 1. */
export const PAISES_PODADOS = ['us', 'uk', 'fr', 'ie', 'sg'];

/** Slugs de UF do Brasil (página /<uf> é hub mantido; /<uf>/<município> é lote 2; /<uf>/<município>/<segmento> é lote 3). */
export const UFS_SLUGS = [
  'ac', 'al', 'ap', 'am', 'ba', 'ce', 'df', 'es', 'go', 'ma', 'mt', 'ms', 'mg',
  'pa', 'pb', 'pr', 'pe', 'pi', 'rj', 'rn', 'rs', 'ro', 'rr', 'sc', 'sp', 'se', 'to',
];

/** Segmentos acompanhados (mesmos slugs de data/meta.json). */
export const SEGMENTOS_BR = [
  'restaurantes', 'hoteis', 'clinicas', 'profissionais-de-saude',
  'saloes-de-beleza', 'academias', 'farmacias', 'oficinas', 'supermercados',
];


export type OpcoesPoda = { lote1?: boolean; lote2?: boolean; lote3?: boolean; total?: boolean; excecoes?: string[] };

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
 * 1 = estrangeiro, 2 = município/ranking BR, 3 = folha município×segmento,
 * 0 = hub mantido ou caminho desconhecido
 * (desconhecido continua 404, não vira 410).
 */
export function loteDoCaminho(caminho: string): 0 | 1 | 2 | 3 {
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
export function ehExcecaoPoda(caminho: string, excecoes: string[] = EXCECOES_PODA): boolean {
  const p = normalizarCaminhoPoda(caminho);
  return excecoes.some((e) => normalizarCaminhoPoda(e) === p);
}

/** True se o caminho deve sair do sitemap/export e responder 410. */
export function ehCaminhoPodado(caminho: string, opcoes: OpcoesPoda = {}): boolean {
  if (ehExcecaoPoda(caminho, opcoes.excecoes ?? EXCECOES_PODA)) return false;
  if (opcoes.total ?? PODA_TOTAL_ATIVA) return true;
  const lote = loteDoCaminho(caminho);
  if (lote === 1) return opcoes.lote1 ?? PODA_LOTE1_ATIVA;
  if (lote === 2) return opcoes.lote2 ?? PODA_LOTE2_ATIVA;
  if (lote === 3) return opcoes.lote3 ?? PODA_LOTE3_ATIVA;
  return false;
}


/**
 * True se o caminho pertence a qualquer lote da poda (1, 2 ou 3), mesmo com a
 * flag do lote ainda desligada. Só para link interno dos hubs mantidos: hub
 * final não anuncia destino que vai responder 410 em 23/25/12. NÃO usar em
 * sitemap/export/410 — a página continua publicada até o lote ativar.
 * Exceção verificada continua linkável.
 */
export function ehCaminhoSeraPodado(caminho: string, excecoes: string[] = EXCECOES_PODA): boolean {
  if (ehExcecaoPoda(caminho, excecoes)) return false;
  if (PODA_TOTAL_ATIVA) return true;
  return loteDoCaminho(caminho) > 0;
}

/** Shard de sitemap de país podado (us-0.xml etc.): também 410, não 404. */
export function ehShardSitemapPodado(caminho: string, opcoes: OpcoesPoda = {}): boolean {
  const p = normalizarCaminhoPoda(caminho);
  if ((opcoes.total ?? PODA_TOTAL_ATIVA) && /^\/sitemap(-index\.xml|\/[^/]+\.xml)$/.test(p)) return true;
  const m = p.match(/^\/sitemap\/(us|uk|fr|ie|sg)-\d+\.xml$/);
  return Boolean(m) && (opcoes.lote1 ?? PODA_LOTE1_ATIVA);
}
