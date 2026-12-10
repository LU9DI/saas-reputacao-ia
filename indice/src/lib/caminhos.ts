import { getLastmod, iterarCaminhos } from './data';
import { temDadosUS, usCaminhos, usMeta } from './us';
import { temDadosUK, ukCaminhos, ukMeta } from './uk';
import { PAISES_GENERICOS, caminhosPais, lojaPais, type CodigoPaisGenerico } from './paises';

export type Item = { caminho: string; lastmod: string };

/** Brasil + EUA + Reino Unido + FR/IE/SG, sem alocar a lista inteira. BR: lastmod por página; demais: data de geração da base. */
export function* iterarItens(): Generator<Item> {
  for (const caminho of iterarCaminhos()) yield { caminho, lastmod: getLastmod(caminho).toISOString() };
  if (temDadosUS()) {
    const us = usMeta().geradoEm;
    for (const caminho of usCaminhos()) yield { caminho, lastmod: us };
  }
  if (temDadosUK()) {
    const uk = ukMeta().geradoEm;
    for (const caminho of ukCaminhos()) yield { caminho, lastmod: uk };
  }
  for (const codigo of PAISES_GENERICOS) {
    const loja = lojaPais(codigo);
    if (!loja) continue;
    for (const caminho of caminhosPais(codigo)) yield { caminho, lastmod: loja.meta.geradoEm };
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
/** Nomes dos shards por país (10 mil URLs; limite do Google é 50 mil). */
export function nomesShards(porArquivo = 10000): string[] {
  const contagens = Object.fromEntries(PAISES.map((pais) => [pais, 0])) as Record<Pais, number>;
  for (const { caminho } of iterarItens()) contagens[paisDoCaminho(caminho)] += 1;
  const nomes: string[] = [];
  for (const pais of PAISES) {
    for (let i = 0; i < contagens[pais]; i += porArquivo) nomes.push(`${pais}-${i / porArquivo}`);
  }
  return nomes.length ? nomes : ['br-0'];
}
export function itensDoShard(nome: string, porArquivo = 10000): Item[] {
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
