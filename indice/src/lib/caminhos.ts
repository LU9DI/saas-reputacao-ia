import { getLastmod, getRegistro, iterarCaminhos, segmentosDoMunicipio } from './data';
import { temDadosUS, usCaminhos, usMeta, usRegistro, usSegsDoCondado } from './us';
import { siglaDeSlug } from './us-states';
import { temDadosUK, ukCaminhos, ukMeta, ukRegistro, ukSegsDaAutoridade } from './uk';
import { PAISES_GENERICOS, caminhosPais, lojaPais, type CodigoPaisGenerico } from './paises';
import { ehCaminhoPodado } from './poda';

export type Item = { caminho: string; lastmod: string };

/** Brasil + EUA + Reino Unido + FR/IE/SG, sem alocar a lista inteira. BR: lastmod por página; demais: data de geração da base. Caminhos podados (lib/poda) não são publicados: fora do sitemap e 410 no proxy/Workers. */
export function* iterarItens(): Generator<Item> {
  for (const caminho of iterarCaminhos()) {
    if (!ehCaminhoPodado(caminho)) yield { caminho, lastmod: getLastmod(caminho).toISOString() };
  }
  if (temDadosUS()) {
    const us = usMeta().geradoEm;
    for (const caminho of usCaminhos()) {
      if (!ehCaminhoPodado(caminho)) yield { caminho, lastmod: us };
    }
  }
  if (temDadosUK()) {
    const uk = ukMeta().geradoEm;
    for (const caminho of ukCaminhos()) {
      if (!ehCaminhoPodado(caminho)) yield { caminho, lastmod: uk };
    }
  }
  for (const codigo of PAISES_GENERICOS) {
    const loja = lojaPais(codigo);
    if (!loja) continue;
    for (const caminho of caminhosPais(codigo)) {
      if (!ehCaminhoPodado(caminho)) yield { caminho, lastmod: loja.meta.geradoEm };
    }
  }
}

export function contarItens(): number {
  let total = 0;
  for (const _ of iterarItens()) total += 1;
  return total;
}

export function todosOsItens(): Item[] {
  return Array.from(iterarItens());
}

export type Pais = 'br' | 'us' | 'uk' | CodigoPaisGenerico;
export const PAISES: Pais[] = ['br', 'us', 'uk', ...PAISES_GENERICOS];
export const IDIOMA_POR_PAIS: Record<Pais, string> = {
  br: 'pt-BR',
  us: 'en-US',
  uk: 'en-GB',
  fr: 'fr-FR',
  ie: 'en-IE',
  sg: 'en-SG',
};
export function paisDoCaminho(caminho: string): Pais {
  if (caminho === '/us' || caminho.startsWith('/us/')) return 'us';
  if (caminho === '/uk' || caminho.startsWith('/uk/')) return 'uk';
  for (const codigo of PAISES_GENERICOS) {
    if (caminho === `/${codigo}` || caminho.startsWith(`/${codigo}/`)) return codigo;
  }
  return 'br';
}
/**
 * Nomes dos shards declarados no sitemap-index (10 mil URLs; limite do Google
 * é 50 mil): só as folhas segmentadas de descoberta
 * (hubs-core/entities-tier1/longtail), partição exata de todas as URLs
 * publicáveis. Os shards por país (br-0..2 etc.) cobrem as mesmas URLs e
 * saíram da listagem em 20/12/2026 — declarar os dois conjuntos fazia o GSC
 * contar cada URL duas vezes. itensDoShard continua servindo shard por país
 * em acesso direto; ele só não é mais declarado.
 */
export function nomesShards(porArquivo = 10000): string[] {
  const nomes: string[] = [];
  for (const segmento of SEGMENTOS_DESCOBERTA) {
    const total = segmentacaoDescoberta()[segmento].length;
    for (let i = 0; i < total; i += porArquivo) nomes.push(`${segmento}-${i / porArquivo}`);
  }
  // Remoção total (25/12/2026): sem URLs publicáveis, nenhum shard declarado.
  return nomes;
}
export function itensDoShard(nome: string, porArquivo = 10000): Item[] {
  const seg = nome.match(/^(hubs-core|entities-tier1|longtail)-(\d+)$/);
  if (seg) {
    const inicio = Number(seg[2]) * porArquivo;
    return segmentacaoDescoberta()[seg[1] as SegmentoDescoberta].slice(inicio, inicio + porArquivo);
  }
  const m = nome.match(/^(br|us|uk|fr|ie|sg)-(\d+)$/);
  if (!m) return [];
  const pais = m[1] as Pais;
  const inicio = Number(m[2]) * porArquivo;
  const itens: Item[] = [];
  let indice = 0;
  for (const item of iterarItens()) {
    if (paisDoCaminho(item.caminho) !== pais) continue;
    if (indice >= inicio + porArquivo) break;
    if (indice >= inicio) itens.push(item);
    indice += 1;
  }
  return itens;
}

// ---------------------------------------------------------------------------
// Segmentação de descoberta (fatia Gemini, 16/12/2026)
//
// Partição EXATA de todas as URLs publicáveis em três camadas, publicada como
// as folhas de sitemap declaradas (hubs-core-0, entities-tier1-N, longtail-N).
// Desde 20/12/2026 é o único conjunto listado: os shards por país, que cobrem
// as mesmas URLs, não são mais declarados (duplicação no GSC).
// Conta reconciliada após a poda lote 1 (20/12/2026): 28.853 URLs, só BR
// (estrangeiras 129.883 fora; ver lib/poda) = hubs-core 1.000 + entities-tier1
// 2.946 + longtail 24.907. Só entram caminhos canônicos já publicáveis
// (iterarItens); lastmod é o mesmo dos shards por país (alteração real/geração
// da base), sem priority/changefreq.
//
// - hubs-core (~1.000): hubs estruturais (raiz, metodologia, rankings, UF,
//   país/estado/nação/região) + hubs locais (município/condado/autoridade) mais
//   completos até fechar o alvo, por percentil dentro do país.
// - entities-tier1: top 12,5% das células (local × segmento) de cada país por
//   completude (estabelecimentos ativos), com trava anti-página-fina: célula
//   com score < LIMIAR_ANTI_FINA nunca é promovida, mesmo se couber na cota.
// - longtail: todo o resto (hubs locais restantes + células fora do tier1).
export const LIMIAR_ANTI_FINA = 50;
export const ALVO_HUBS_CORE = 1000;
export const FRACAO_TIER1 = 0.125;
export type SegmentoDescoberta = 'hubs-core' | 'entities-tier1' | 'longtail';
export const SEGMENTOS_DESCOBERTA: SegmentoDescoberta[] = ['hubs-core', 'entities-tier1', 'longtail'];

const partes = (caminho: string) => caminho.split('/').filter(Boolean);
function ehHubEstrutural(caminho: string): boolean {
  if (caminho === '/' || caminho === '/metodologia' || caminho.startsWith('/rankings/')) return true;
  const p = partes(caminho);
  if (p[0] === 'us' || p[0] === 'uk' || PAISES_GENERICOS.includes(p[0] as CodigoPaisGenerico)) return p.length <= 2;
  return p.length === 1; // /<uf>
}
function ehCelula(caminho: string): boolean {
  if (caminho.startsWith('/rankings/')) return false;
  const p = partes(caminho);
  if (p[0] === 'us' || p[0] === 'uk') return p.length === 4;
  return p.length === 3; // BR /<uf>/<municipio>/<segmento>; FR/IE/SG /<pais>/<regiao>/<segmento>
}
/** Completude da célula: estabelecimentos ativos na fonte do país (0 se ausente). */
function scoreCelula(caminho: string): number {
  const p = partes(caminho);
  if (p[0] === 'us') {
    const sigla = siglaDeSlug(p[1]);
    const e = sigla ? usRegistro(sigla, p[2], p[3])?.e : null;
    return typeof e === 'number' ? e : 0;
  }
  if (p[0] === 'uk') return ukRegistro(p[1], p[2], p[3])?.e ?? 0;
  if (PAISES_GENERICOS.includes(p[0] as CodigoPaisGenerico)) {
    return lojaPais(p[0] as CodigoPaisGenerico)?.paginaPorChave.get(`${p[1]}/${p[2]}`)?.reg.e ?? 0;
  }
  return getRegistro(p[0].toUpperCase(), p[1], p[2])?.a ?? 0;
}
/** Completude do hub local: soma das células publicáveis do local. */
function scoreHubLocal(caminho: string): number {
  const p = partes(caminho);
  if (p[0] === 'us') {
    const sigla = siglaDeSlug(p[1]);
    return sigla ? usSegsDoCondado(sigla, p[2]).reduce((t, x) => t + x.reg.e, 0) : 0;
  }
  if (p[0] === 'uk') return ukSegsDaAutoridade(p[1], p[2]).reduce((t, x) => t + x.reg.e, 0);
  return segmentosDoMunicipio(p[0].toUpperCase(), p[1]).reduce((t, x) => t + x.reg.a, 0);
}

let cacheSegmentacao: Record<SegmentoDescoberta, Item[]> | null = null;
export function segmentacaoDescoberta(): Record<SegmentoDescoberta, Item[]> {
  if (cacheSegmentacao) return cacheSegmentacao;
  const hubs: Item[] = [];
  const locais: { item: Item; pais: Pais; score: number }[] = [];
  const celulasPorPais = new Map<Pais, { item: Item; score: number }[]>();
  for (const item of iterarItens()) {
    if (ehHubEstrutural(item.caminho)) hubs.push(item);
    else if (ehCelula(item.caminho)) {
      const pais = paisDoCaminho(item.caminho);
      const lista = celulasPorPais.get(pais) ?? [];
      lista.push({ item, score: scoreCelula(item.caminho) });
      celulasPorPais.set(pais, lista);
    } else {
      locais.push({ item, pais: paisDoCaminho(item.caminho), score: scoreHubLocal(item.caminho) });
    }
  }
  // Hubs locais mais completos por percentil no país até fechar o alvo.
  const totalLocaisPorPais = new Map<Pais, number>();
  for (const l of locais) totalLocaisPorPais.set(l.pais, (totalLocaisPorPais.get(l.pais) ?? 0) + 1);
  const locaisOrdenados = [...locais].sort(
    (a, b) => b.score - a.score || a.item.caminho.localeCompare(b.item.caminho),
  );
  // Percentil exige ordenação dentro do país; calcula a posição relativa de cada um.
  const posicao = new Map<string, number>();
  for (const pais of PAISES) {
    locaisOrdenados
      .filter((l) => l.pais === pais)
      .forEach((l, i) => posicao.set(l.item.caminho, (i + 1) / (totalLocaisPorPais.get(pais) ?? 1)));
  }
  locaisOrdenados.sort(
    (a, b) =>
      (posicao.get(a.item.caminho) ?? 1) - (posicao.get(b.item.caminho) ?? 1) ||
      a.item.caminho.localeCompare(b.item.caminho),
  );
  const vagas = Math.max(0, ALVO_HUBS_CORE - hubs.length);
  const hubsLocais = locaisOrdenados.slice(0, vagas);
  const hubsSet = new Set([...hubs, ...hubsLocais.map((l) => l.item)].map((i) => i.caminho));

  const tier1: Item[] = [];
  const tier1Set = new Set<string>();
  for (const lista of celulasPorPais.values()) {
    lista.sort((a, b) => b.score - a.score || a.item.caminho.localeCompare(b.item.caminho));
    const cota = Math.round(lista.length * FRACAO_TIER1);
    for (const { item, score } of lista.slice(0, cota)) {
      if (score < LIMIAR_ANTI_FINA) continue; // trava anti-página-fina
      tier1.push(item);
      tier1Set.add(item.caminho);
    }
  }
  const longtail: Item[] = [];
  for (const item of iterarItens()) {
    if (!hubsSet.has(item.caminho) && !tier1Set.has(item.caminho)) longtail.push(item);
  }
  cacheSegmentacao = {
    'hubs-core': [...hubs, ...hubsLocais.map((l) => l.item)],
    'entities-tier1': tier1,
    longtail,
  };
  return cacheSegmentacao;
}
export function contagensSegmentosDescoberta(): Record<SegmentoDescoberta, number> {
  const s = segmentacaoDescoberta();
  return { 'hubs-core': s['hubs-core'].length, 'entities-tier1': s['entities-tier1'].length, longtail: s.longtail.length };
}
