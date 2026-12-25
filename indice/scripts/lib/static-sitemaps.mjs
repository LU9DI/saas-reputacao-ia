// Sitemaps do Índice como ARTEFATOS ESTÁTICOS.
//
// Por que existe: o sitemap do Índice era servido por um processo Node no Render
// (renderizado a cada requisição, com ISR). Quando esse processo fica
// indisponível — suspensão por billing, cold start, 429/502 — o sitemap inteiro
// deixa de ser servido, mesmo sendo um arquivo imutável até a próxima ingestão.
// Um XML de sitemap não precisa de runtime: ele precisa existir.
//
// Este módulo calcula o mesmo conjunto de URLs que o app
// (`src/lib/data.ts: iterarCaminhos`) e o serializa em XML, para que o artefato
// possa ser servido por um host estático (Pages/R2/KV) sem depender do Render.
//
// Escopo: só geração e validação. Nada aqui publica, apaga ou altera dados.
//
// Poda (lib/poda.mjs, espelho de src/lib/poda.ts): caminho podado não entra no
// artefato. Lote 1 ativo => só BR; lote 2 ativo desde 23/12/2026, lote 3 desligado; hubs finais 39, exceção só com backlink verificado.

import { ehCaminhoPodado } from './poda.mjs';

const semPodados = (caminhos, opcoesPoda) => caminhos.filter((c) => !ehCaminhoPodado(c, opcoesPoda));

export const BASE = 'https://filtraai.com/indice';
export const POR_ARQUIVO = 10_000;
export const LIMITE_GOOGLE_POR_ARQUIVO = 50_000;
export const IDIOMA_POR_PAIS = { br: 'pt-BR', us: 'en-US', uk: 'en-GB', fr: 'fr-FR', ie: 'en-IE', sg: 'en-SG' };
export const PAISES = ['br', 'us', 'uk', 'fr', 'ie', 'sg'];
/** Países genéricos (um único meta.json por país) e o slug da metodologia de cada um. */
export const PAISES_GENERICOS = ['fr', 'ie', 'sg'];
export const METODOLOGIA_POR_PAIS = { fr: 'methodologie', ie: 'methodology', sg: 'methodology' };

// Mesma regra de src/lib/data.ts (MIN_MUNICIPIOS_RANKING_UF): um ranking por UF
// só é publicado quando há municípios suficientes para comparação.
export const MIN_MUNICIPIOS_RANKING_UF = 10;

const esc = (valor) =>
  String(valor)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

const compararPtBr = (a, b) => a.localeCompare(b, 'pt-BR');
const caminho = (p) => (p === '/' ? BASE : `${BASE}${p}`);

/**
 * Lista determinística dos caminhos indexáveis, na mesma regra de publicação do app:
 * base, UFs com dados, municípios com ao menos uma célula publicada, células com
 * `ativos >= minimoParaIndexar`, rankings de aberturas de anos fechados e
 * rankings de ativos (nacional e por UF com pelo menos 10 municípios).
 * Ordem de prioridade (mesma de src/lib/data.ts: iterarCaminhos): hubs e
 * rankings, UFs, municípios por total de estabelecimentos e células por
 * ativos, do maior para o menor. Os primeiros shards concentram as páginas
 * fortes; células finas ficam no fim.
 */
export function caminhosIndexaveis({ meta, municipios, stats, rankings, opcoesPoda }) {
  const minimo = meta.minimoParaIndexar;
  const nomeDoMunicipio = new Map(municipios.map((m) => [`${m.uf}/${m.slug}`, m.nome]));
  const caminhos = ['/', '/metodologia', '/rankings/aberturas', '/rankings/ativos'];

  const temCelula = (sigla, mun) =>
    meta.segmentos.some((seg) => (stats[sigla][mun][seg.slug]?.a ?? 0) >= minimo);

  // Rankings de aberturas: apenas anos fechados com base suficiente.
  for (const seg of meta.segmentos) {
    const anos = rankings
      .anosPublicados(meta, stats, seg.slug)
      .filter((ano) => rankings.podePublicar(rankings.calcularRanking(stats, seg.slug, ano)));
    for (const ano of anos) caminhos.push(`/rankings/aberturas/${seg.slug}/${ano}`);
  }

  // Rankings de ativos: nacional por segmento + UF com pelo menos 10 municípios.
  for (const seg of meta.segmentos) {
    const porUF = new Map();
    let municipiosNoSegmento = 0;
    for (const sigla of Object.keys(stats).sort()) {
      for (const mun of Object.keys(stats[sigla])) {
        if ((stats[sigla][mun][seg.slug]?.a ?? 0) < minimo) continue;
        municipiosNoSegmento += 1;
        porUF.set(sigla, (porUF.get(sigla) ?? 0) + 1);
      }
    }
    if (!municipiosNoSegmento) continue;
    caminhos.push(`/rankings/ativos/${seg.slug}`);
    for (const sigla of [...porUF.keys()].sort()) {
      if (porUF.get(sigla) >= MIN_MUNICIPIOS_RANKING_UF) {
        caminhos.push(`/rankings/ativos/${seg.slug}/${sigla.toLowerCase()}`);
      }
    }
  }

  const ufsComDados = Object.keys(stats)
    .sort()
    .filter((sigla) => Object.keys(stats[sigla]).some((mun) => temCelula(sigla, mun)));

  const municipiosPublicados = [];
  const celulas = [];
  for (const sigla of ufsComDados) {
    const uf = sigla.toLowerCase();
    caminhos.push(`/${uf}`);
    for (const mun of Object.keys(stats[sigla])) {
      if (!nomeDoMunicipio.has(`${sigla}/${mun}`) || !temCelula(sigla, mun)) continue;
      let total = 0;
      for (const seg of meta.segmentos) {
        const a = stats[sigla][mun][seg.slug]?.a ?? 0;
        if (a >= minimo) {
          total += a;
          celulas.push({ caminho: `/${uf}/${mun}/${seg.slug}`, a });
        }
      }
      municipiosPublicados.push({ caminho: `/${uf}/${mun}`, total });
    }
  }
  municipiosPublicados.sort((a, b) => b.total - a.total || a.caminho.localeCompare(b.caminho));
  for (const m of municipiosPublicados) caminhos.push(m.caminho);
  celulas.sort((a, b) => b.a - a.a || a.caminho.localeCompare(b.caminho));
  for (const c of celulas) caminhos.push(c.caminho);
  return semPodados(caminhos, opcoesPoda);
}

/** Divide os caminhos em shards de até `porArquivo` URLs, preservando a ordem. */
export function dividirShards(caminhos, porArquivo = POR_ARQUIVO) {
  if (!Number.isInteger(porArquivo) || porArquivo < 1) throw new Error('porArquivo inválido');
  const shards = [];
  for (let i = 0; i < caminhos.length; i += porArquivo) shards.push(caminhos.slice(i, i + porArquivo));
  return shards.length ? shards : [[]];
}

export function paisDoCaminho(caminhoUrl) {
  if (caminhoUrl === '/us' || caminhoUrl.startsWith('/us/')) return 'us';
  if (caminhoUrl === '/uk' || caminhoUrl.startsWith('/uk/')) return 'uk';
  for (const codigo of PAISES_GENERICOS) {
    if (caminhoUrl === `/${codigo}` || caminhoUrl.startsWith(`/${codigo}/`)) return codigo;
  }
  return 'br';
}
export function idiomaDoCaminho(caminhoUrl) { return IDIOMA_POR_PAIS[paisDoCaminho(caminhoUrl)]; }

/** Shards nomeados por país, até 10 mil URLs (limite Google: 50 mil). */
export function dividirShardsPorPais(caminhos, porArquivo = POR_ARQUIVO) {
  if (!Number.isInteger(porArquivo) || porArquivo < 1 || porArquivo > LIMITE_GOOGLE_POR_ARQUIVO) throw new Error('porArquivo inválido');
  const porPais = new Map();
  for (const caminhoUrl of caminhos) {
    const pais = paisDoCaminho(caminhoUrl);
    if (!porPais.has(pais)) porPais.set(pais, []);
    porPais.get(pais).push(caminhoUrl);
  }
  const shards = [];
  for (const pais of PAISES) {
    const lista = porPais.get(pais) ?? [];
    for (let i = 0; i < lista.length; i += porArquivo) {
      shards.push({ nome: `${pais}-${i / porArquivo}`, pais, idioma: IDIOMA_POR_PAIS[pais], caminhos: lista.slice(i, i + porArquivo) });
    }
  }
  return shards.length ? shards : [{ nome: 'br-0', pais: 'br', idioma: 'pt-BR', caminhos: [] }];
}

/** XML de um shard (`<urlset>`) com `lastmod` por URL. */
export function xmlUrlset(caminhos, lastmodDe) {
  const urls = caminhos
    .map((p) => `  <url><loc>${esc(caminho(p))}</loc><lastmod>${esc(lastmodDe(p))}</lastmod></url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** XML do índice (`<sitemapindex>`) com os shards deste artefato. */
export function xmlSitemapIndex(quantidadeOuNomes, lastmod) {
  const nomes = Array.isArray(quantidadeOuNomes)
    ? quantidadeOuNomes.map((item) => (typeof item === 'string' ? item : item.nome))
    : Array.from({ length: quantidadeOuNomes }, (_, id) => String(id));
  const itens = nomes
    .map((nome) => `  <sitemap><loc>${esc(`${BASE}/sitemap/${nome}.xml`)}</loc><lastmod>${esc(lastmod)}</lastmod></sitemap>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${itens}\n</sitemapindex>\n`;
}

/** `lastmod` de uma página: valor real de lastmod.json ou a data de geração da base. */
export function criarLastmodDe(mapaLastmod, geradoEm) {
  return (p) => {
    const entrada = mapaLastmod?.[p];
    const data = entrada ? entrada.split('|')[1] : undefined;
    return data || geradoEm;
  };
}
/**
 * Checagens de integridade de um artefato já serializado.
 * Devolve a lista de erros; vazia significa íntegro.
 */
export function validarArtefato({ caminhos, shards, xmlIndex, porArquivo = POR_ARQUIVO, lastmodDe, folhasSegmentadas = [] }) {
  const erros = [];
  const totalShards = Number((xmlIndex.match(/<sitemap>/g) ?? []).length);
  // Com folhas segmentadas, elas são o único conjunto declarado: os shards por
  // país cobrem as mesmas URLs e listá-los duplicaria a contagem no GSC.
  const declaradosEsperados = caminhos.length === 0 ? 0 : folhasSegmentadas.length ? folhasSegmentadas.length : shards.length; // remoção total: índice vazio
  if (totalShards !== declaradosEsperados)
    erros.push(`índice declara ${totalShards} shards, esperado ${declaradosEsperados} (${folhasSegmentadas.length ? 'só folhas segmentadas' : 'shards do artefato'})`);
  for (const nome of folhasSegmentadas) {
    if (!xmlIndex.includes(`${BASE}/sitemap/${nome}.xml`)) erros.push(`índice não declara a folha segmentada ${nome}`);
  }
  if (folhasSegmentadas.length) {
    for (const shard of shards) {
      const nome = Array.isArray(shard) ? null : shard.nome;
      if (nome && xmlIndex.includes(`${BASE}/sitemap/${nome}.xml`))
        erros.push(`índice declara o shard por país ${nome} junto das folhas segmentadas (URL duplicada no GSC)`);
    }
  }

  const normalizados = shards.map((shard, i) => Array.isArray(shard) ? { nome: String(i), caminhos: shard } : shard);
  const urls = normalizados.flatMap((shard) => shard.caminhos);
  if (urls.length !== caminhos.length) erros.push(`artefato tem ${urls.length} URLs, esperado ${caminhos.length}`);

  const vistos = new Set();
  for (const url of urls) {
    if (vistos.has(url)) erros.push(`URL duplicada: ${url}`);
    vistos.add(url);
    if (!url.startsWith('/')) erros.push(`caminho relativo inválido: ${url}`);
    if (/[?#]/.test(url)) erros.push(`URL com parâmetro ou fragmento: ${url}`);
    if (url !== '/' && url.endsWith('/')) erros.push(`URL com barra final: ${url}`);
  }

  for (const [i, { nome, pais, caminhos: shard }] of normalizados.entries()) {
    if (shard.length > porArquivo) erros.push(`shard ${nome} tem ${shard.length} URLs (limite ${porArquivo})`);
    if (shard.length > LIMITE_GOOGLE_POR_ARQUIVO) erros.push(`shard ${nome} excede 50.000 URLs do Google`);
    if (pais && shard.some((url) => paisDoCaminho(url) !== pais)) erros.push(`shard ${nome} mistura países/idiomas`);
    if (shard.length === 0 && caminhos.length > 0) erros.push(`shard ${nome} está vazio`);
    const xml = xmlUrlset(shard, lastmodDe);
    if (Buffer.byteLength(xml) > 50 * 1024 * 1024) erros.push(`shard ${nome} excede 50 MB`);
    const ocorrencias = (xml.match(/<loc>/g) ?? []).length;
    if (ocorrencias !== shard.length) erros.push(`shard ${nome}: ${ocorrencias} <loc> para ${shard.length} URLs`);
    if (caminhos.length > 0 && !folhasSegmentadas.length && !xmlIndex.includes(`${BASE}/sitemap/${nome}.xml`))
      erros.push(`índice não declara o shard ${nome}`);
  }
  return erros;
}

/**
 * Mapa sigla -> nome dos estados dos EUA, lido da MESMA fonte do app
 * (`src/lib/us-states.ts`), em vez de duplicar 51 nomes aqui.
 */
export function lerEstadosUS(fonteTs) {
  const pares = [...fonteTs.matchAll(/([A-Z]{2}):\s*'([^']+)'/g)].map((m) => [m[1], m[2]]);
  if (pares.length < 51) throw new Error(`esperava 51 estados dos EUA, encontrei ${pares.length}`);
  return Object.fromEntries(pares);
}

/**
 * Caminhos do piloto dos EUA. Espelha `src/lib/us.ts: usCaminhos()`:
 * `/us`, `/us/methodology`, um por estado com condado publicável, um por condado
 * e um por célula condado x segmento com `e >= minimoParaIndexar`.
 */
export function caminhosUS({ meta, counties, stats, estados, opcoesPoda }) {
  if (!meta || !counties?.length || !estados) return [];
  const minimo = meta.minimoParaIndexar;
  const nomePorChave = new Map(counties.map((c) => [`${c.state}/${c.slug}`, c.nome]));

  const segmentosDoCondado = (sigla, county) => {
    const porSeg = stats[sigla]?.[county] ?? {};
    return meta.segmentos
      .map((seg) => ({ slug: seg.slug, e: porSeg[seg.slug]?.e }))
      .filter((x) => typeof x.e === 'number' && x.e >= minimo)
      .sort((a, b) => b.e - a.e);
  };

  const caminhos = ['/us', '/us/methodology'];
  for (const sigla of Object.keys(estados)) {
    const slug = estados[sigla].toLowerCase().replace(/\s+/g, '-');
    const condados = Object.keys(stats[sigla] ?? {})
      .map((slugCondado) => {
        const nome = nomePorChave.get(`${sigla}/${slugCondado}`);
        const segs = segmentosDoCondado(sigla, slugCondado);
        if (!nome || !segs.length) return null;
        return { slug: slugCondado, nome, total: segs.reduce((t, x) => t + x.e, 0), segs };
      })
      .filter(Boolean)
      .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));

    if (!condados.length) continue;
    caminhos.push(`/us/${slug}`);
    for (const condado of condados) {
      caminhos.push(`/us/${slug}/${condado.slug}`);
      for (const seg of condado.segs) caminhos.push(`/us/${slug}/${condado.slug}/${seg.slug}`);
    }
  }
  return semPodados(caminhos, opcoesPoda);
}

/** Ordem das nações: espelha `Object.keys(NACOES_UK)` em src/lib/uk-nations.ts. */
export const NACOES_UK_ORDEM = ['england', 'scotland', 'wales', 'northern-ireland'];

/**
 * Caminhos do piloto do Reino Unido. Espelha `src/lib/uk.ts: ukCaminhos()`:
 * `/uk`, `/uk/methodology`, uma por nação com autoridade publicável, uma por autoridade
 * e uma por célula autoridade x categoria com `e >= minimoParaIndexar`.
 */
export function caminhosUK({ meta, authorities, stats, opcoesPoda }) {
  if (!meta || !authorities?.length) return [];
  const minimo = meta.minimoParaIndexar;
  const nomePorChave = new Map(authorities.map((a) => [`${a.nation}/${a.slug}`, a.nome]));
  const caminhos = ['/uk', '/uk/methodology'];
  for (const nacao of NACOES_UK_ORDEM) {
    const autoridades = Object.keys(stats[nacao] ?? {})
      .map((slug) => {
        const nome = nomePorChave.get(`${nacao}/${slug}`);
        const porSeg = stats[nacao][slug];
        const segs = meta.segmentos
          .map((seg) => ({ slug: seg.slug, e: porSeg[seg.slug]?.e ?? 0 }))
          .filter((x) => x.e >= minimo)
          .sort((a, b) => b.e - a.e);
        if (!nome || !segs.length) return null;
        return { slug, nome, total: segs.reduce((t, x) => t + x.e, 0), segs };
      })
      .filter(Boolean)
      .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));
    if (!autoridades.length) continue;
    caminhos.push(`/uk/${nacao}`);
    for (const a of autoridades) {
      caminhos.push(`/uk/${nacao}/${a.slug}`);
      for (const seg of a.segs) caminhos.push(`/uk/${nacao}/${a.slug}/${seg.slug}`);
    }
  }
  return semPodados(caminhos, opcoesPoda);
}

/**
 * Caminhos de um país genérico (FR/IE/SG) a partir do meta.json único.
 * Espelha `src/lib/paises.ts: criarLojaPais().caminhos`: home, metodologia,
 * regiões por total publicado e células região x segmento por contagem,
 * só com região/segmento conhecidos e `e >= minimo`.
 */
export function caminhosPais(codigo, meta, opcoesPoda) {
  if (!PAISES_GENERICOS.includes(codigo) || !meta?.segmentos?.length || !meta?.regioes?.length) return [];
  const minimo = meta.minimo ?? meta.minimoParaIndexar ?? 1;
  const regioesConhecidas = new Set(meta.regioes.map((r) => r.slug));
  const segmentosConhecidos = new Set(meta.segmentos.map((s) => s.slug));
  const celulas = [];
  const totalPorRegiao = new Map();
  for (const [regiao, porSegmento] of Object.entries(meta.stats ?? {})) {
    if (!regioesConhecidas.has(regiao)) continue;
    for (const [segmento, reg] of Object.entries(porSegmento ?? {})) {
      if (!segmentosConhecidos.has(segmento) || !Number.isInteger(reg?.e) || reg.e < minimo) continue;
      celulas.push({ caminho: `/${codigo}/${regiao}/${segmento}`, regiao, e: reg.e });
      totalPorRegiao.set(regiao, (totalPorRegiao.get(regiao) ?? 0) + reg.e);
    }
  }
  if (!celulas.length) return [];
  const regioes = [...totalPorRegiao.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([slug]) => `/${codigo}/${slug}`);
  celulas.sort((a, b) => b.e - a.e || a.caminho.localeCompare(b.caminho));
  return semPodados([`/${codigo}`, `/${codigo}/${METODOLOGIA_POR_PAIS[codigo]}`, ...regioes, ...celulas.map((c) => c.caminho)], opcoesPoda);
}
