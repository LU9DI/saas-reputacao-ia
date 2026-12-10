// Países genéricos do Índice (França, Irlanda e Singapura).
//
// Espelha o desenho do Reino Unido (`uk.ts`), mas com um único loader para os
// três países: os dados chegam num único `indice/data-{fr,ie,sg}/meta.json`
// com o schema
//
//   { country, locale, geradoEm, competencia, fonte: { nome, url }, licenca,
//     unidade, minimo, segmentos: [{ slug, nome, codigo }],
//     regioes: [{ slug, nome }],
//     stats: { [regiao]: { [segmento]: { e, anos, faixas?, top? } } } }
//
// contendo só células publicáveis. Sem o arquivo, as rotas do país respondem
// 404 e ele sai do sitemap (mesma regra de US/UK). `anos`, `faixas` e `top`
// são séries opcionais: aceitam mapa rótulo -> valor, lista de números ou
// lista de objetos { rotulo|nome|faixa|ano, e|n|valor }, e são normalizadas
// para `{ rotulo, valor }[]` antes de qualquer renderização.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export type CodigoPaisGenerico = 'fr' | 'ie' | 'sg';
export const PAISES_GENERICOS: CodigoPaisGenerico[] = ['fr', 'ie', 'sg'];

export type ConfigPais = {
  codigo: CodigoPaisGenerico;
  locale: string;
  ogLocale: string;
  /** Nome do país no idioma da edição. */
  nomePais: string;
  nomeIndice: string;
  metodologiaSlug: string;
  regiaoSingular: string;
  regiaoPlural: string;
};

export const CONFIG_PAISES: Record<CodigoPaisGenerico, ConfigPais> = {
  fr: {
    codigo: 'fr',
    locale: 'fr-FR',
    ogLocale: 'fr_FR',
    nomePais: 'France',
    nomeIndice: 'Indice Filtra.AI France',
    metodologiaSlug: 'methodologie',
    regiaoSingular: 'département',
    regiaoPlural: 'départements',
  },
  ie: {
    codigo: 'ie',
    locale: 'en-IE',
    ogLocale: 'en_IE',
    nomePais: 'Ireland',
    nomeIndice: 'Filtra.AI Ireland Index',
    metodologiaSlug: 'methodology',
    regiaoSingular: 'county',
    regiaoPlural: 'counties',
  },
  sg: {
    codigo: 'sg',
    locale: 'en-SG',
    ogLocale: 'en_SG',
    nomePais: 'Singapore',
    nomeIndice: 'Filtra.AI Singapore Index',
    metodologiaSlug: 'methodology',
    regiaoSingular: 'postal district',
    regiaoPlural: 'postal districts',
  },
};

export const ehPaisGenerico = (valor: string): valor is CodigoPaisGenerico =>
  (PAISES_GENERICOS as string[]).includes(valor);
export const configPais = (codigo: CodigoPaisGenerico): ConfigPais => CONFIG_PAISES[codigo];
export const caminhoMetodologiaPais = (codigo: CodigoPaisGenerico): string =>
  `/${codigo}/${CONFIG_PAISES[codigo].metodologiaSlug}`;

export type SeriePais = { rotulo: string; valor: number };
export type SegmentoPais = { slug: string; nome: string; codigo: string };
export type RegiaoPais = { slug: string; nome: string };
export type RegistroPais = { e: number; anos: SeriePais[]; faixas: SeriePais[]; top: SeriePais[] };

export type MetaPais = {
  country: string;
  locale: string;
  geradoEm: string;
  competencia: string;
  fonte: { nome: string; url: string };
  licenca: string;
  licencaUrl?: string;
  unidade: string;
  minimo: number;
  segmentos: SegmentoPais[];
  regioes: RegiaoPais[];
  stats: Record<string, Record<string, RegistroPais>>;
  sintetico?: boolean;
};

type Objeto = Record<string, unknown>;
const objeto = (valor: unknown): Objeto => (valor && typeof valor === 'object' && !Array.isArray(valor) ? (valor as Objeto) : {});
const texto = (valor: unknown): string => (typeof valor === 'string' ? valor : valor == null ? '' : String(valor));
const numero = (valor: unknown): number | null =>
  typeof valor === 'number' && Number.isFinite(valor) ? valor : null;

/** Normaliza `anos`/`faixas`/`top` (mapa, lista de números ou de objetos). */
/**
 * Ordem de `faixas` da França: trancheEffectifsEtablissement da base SIRENE
 * (NN, 00, 01, 02, 03, 11, 12, 21, 22, 31, 32, 41, 42, 51, 52, 53).
 */
export const FAIXAS_EFETIVOS_FR = [
  'Non renseigné',
  '0 salarié',
  '1 à 2 salariés',
  '3 à 5 salariés',
  '6 à 9 salariés',
  '10 à 19 salariés',
  '20 à 49 salariés',
  '50 à 99 salariés',
  '100 à 199 salariés',
  '200 à 249 salariés',
  '250 à 499 salariés',
  '500 à 999 salariés',
  '1 000 à 1 999 salariés',
  '2 000 à 4 999 salariés',
  '5 000 à 9 999 salariés',
  '10 000 salariés ou plus',
];

export function normalizarSeriePais(
  valor: unknown,
  tipo: 'anos' | 'faixas' | 'top',
  locale = 'en',
  codigo?: CodigoPaisGenerico,
): SeriePais[] {
  const rotuloPadrao = (i: number) => {
    if (tipo === 'faixas' && codigo === 'fr' && Array.isArray(valor) && valor.length === FAIXAS_EFETIVOS_FR.length) {
      return FAIXAS_EFETIVOS_FR[i];
    }
    return tipo === 'faixas' ? `${locale.startsWith('fr') ? 'Tranche' : 'Band'} ${i + 1}` : `#${i + 1}`;
  };
  let serie: SeriePais[] = [];
  if (Array.isArray(valor)) {
    serie = valor.flatMap((item, i) => {
      const direto = numero(item);
      if (direto !== null) return direto >= 0 ? [{ rotulo: rotuloPadrao(i), valor: direto }] : [];
      const o = objeto(item);
      const v = numero(o.e ?? o.n ?? o.valor ?? o.value ?? o.total ?? o.count ?? o.quantidade);
      if (v === null || v < 0) return [];
      const rotulo = texto(o.rotulo ?? o.nome ?? o.faixa ?? o.ano ?? o.label ?? o.name ?? o.slug ?? o.codigo) || rotuloPadrao(i);
      return [{ rotulo, valor: v }];
    });
  } else if (valor && typeof valor === 'object') {
    serie = Object.entries(valor as Objeto).flatMap(([rotulo, v]) => {
      const n = numero(v);
      return n !== null && n >= 0 ? [{ rotulo, valor: n }] : [];
    });
  }
  if (tipo === 'anos') serie.sort((a, b) => a.rotulo.localeCompare(b.rotulo, undefined, { numeric: true }));
  if (tipo === 'top') serie.sort((a, b) => b.valor - a.valor || a.rotulo.localeCompare(b.rotulo));
  return serie;
}

/** Valida/normaliza o `meta.json` bruto. Lança com mensagem clara se o schema quebrar. */
export function normalizarMetaPais(codigo: CodigoPaisGenerico, bruto: unknown): MetaPais {
  const config = CONFIG_PAISES[codigo];
  const raw = objeto(bruto);
  const fonte = objeto(raw.fonte);
  const licencaBruta = raw.licenca;
  const licencaObj = objeto(licencaBruta);
  const licenca = texto(typeof licencaBruta === 'string' ? licencaBruta : licencaObj.nome ?? licencaObj.name);
  const licencaUrl =
    texto(licencaObj.url) || (/^https?:\/\//.test(licenca) ? licenca : undefined);
  const minimoBruto = numero(raw.minimo ?? raw.minimoParaIndexar);
  const segmentos: SegmentoPais[] = (Array.isArray(raw.segmentos) ? raw.segmentos : []).flatMap((item) => {
    const s = objeto(item);
    const slug = texto(s.slug);
    if (!slug) return [];
    const codigoSeg = Array.isArray(s.codigo) ? s.codigo.map(texto).filter(Boolean).join(', ') : texto(s.codigo ?? s.code);
    return [{ slug, nome: texto(s.nome ?? s.name) || slug, codigo: codigoSeg }];
  });
  const regioes: RegiaoPais[] = (Array.isArray(raw.regioes) ? raw.regioes : []).flatMap((item) => {
    const r = objeto(item);
    const slug = texto(r.slug);
    return slug ? [{ slug, nome: texto(r.nome ?? r.name) || slug }] : [];
  });
  if (!segmentos.length) throw new Error(`data-${codigo}/meta.json sem segmentos`);
  if (!regioes.length) throw new Error(`data-${codigo}/meta.json sem regioes`);
  const geradoEm = texto(raw.geradoEm);
  const stats: MetaPais['stats'] = {};
  for (const [regiao, porSegmento] of Object.entries(objeto(raw.stats))) {
    stats[regiao] = {};
    for (const [segmento, registro] of Object.entries(objeto(porSegmento))) {
      const reg = objeto(registro);
      const e = numero(reg.e);
      if (e === null) continue;
      stats[regiao][segmento] = {
        e,
        anos: normalizarSeriePais(reg.anos, 'anos', config.locale),
        faixas: normalizarSeriePais(reg.faixas, 'faixas', config.locale, codigo),
        top: normalizarSeriePais(reg.top, 'top', config.locale),
      };
    }
  }
  return {
    country: texto(raw.country) || codigo,
    locale: texto(raw.locale) || config.locale,
    geradoEm,
    competencia: texto(raw.competencia) || geradoEm.slice(0, 7),
    fonte: { nome: texto(fonte.nome ?? fonte.name), url: texto(fonte.url) },
    licenca,
    licencaUrl,
    unidade: texto(raw.unidade) || (config.locale.startsWith('fr') ? 'établissements' : 'establishments'),
    minimo: minimoBruto !== null && minimoBruto >= 1 ? minimoBruto : 1,
    segmentos,
    regioes,
    stats,
    sintetico: raw.sintetico === true,
  };
}

export type CelulaPais = { regiao: RegiaoPais; segmento: SegmentoPais; reg: RegistroPais };
export type SegmentoDaRegiao = CelulaPais & {
  rank: number;
  regioesNoSegmento: number;
  totalNacional: number;
  media: number;
  participacao: number;
};
export type RegiaoResumo = {
  regiao: RegiaoPais;
  total: number;
  segmentos: SegmentoDaRegiao[];
};
export type SegmentoResumo = {
  segmento: SegmentoPais;
  total: number;
  regioes: number;
  media: number;
  top: { regiao: RegiaoPais; e: number }[];
};
export type PaginaPais = SegmentoDaRegiao & {
  outros: SegmentoDaRegiao[];
  topRegioes: { regiao: RegiaoPais; e: number }[];
};
export type ResumoPais = {
  regioes: number;
  celulas: number;
  total: number;
  porSegmento: SegmentoResumo[];
};
export type LojaPais = {
  config: ConfigPais;
  meta: MetaPais;
  resumo: ResumoPais;
  regioes: RegiaoResumo[];
  regiaoPorSlug: Map<string, RegiaoResumo>;
  paginaPorChave: Map<string, PaginaPais>;
  caminhos: string[];
};

/**
 * Deriva rankings, médias e caminhos de um meta já normalizado.
 * Só células de região/segmento conhecidos com `e >= minimo` são publicáveis;
 * total nacional e média usam apenas essas células publicadas.
 */
export function criarLojaPais(codigo: CodigoPaisGenerico, meta: MetaPais): LojaPais {
  const config = CONFIG_PAISES[codigo];
  const regiaoPorSlugBruta = new Map(meta.regioes.map((r) => [r.slug, r]));
  const segmentoPorSlug = new Map(meta.segmentos.map((s) => [s.slug, s]));

  const celulas: CelulaPais[] = [];
  for (const [regiaoSlug, porSegmento] of Object.entries(meta.stats)) {
    const regiao = regiaoPorSlugBruta.get(regiaoSlug);
    if (!regiao) continue;
    for (const [segmentoSlug, reg] of Object.entries(porSegmento)) {
      const segmento = segmentoPorSlug.get(segmentoSlug);
      if (!segmento || !Number.isInteger(reg.e) || reg.e < meta.minimo) continue;
      celulas.push({ regiao, segmento, reg });
    }
  }

  // Ranking por segmento (empates dividem a posição), total e média nacionais.
  const enriquecidas = new Map<string, SegmentoDaRegiao>();
  const porSegmento: SegmentoResumo[] = [];
  for (const segmento of meta.segmentos) {
    const doSegmento = celulas
      .filter((c) => c.segmento.slug === segmento.slug)
      .sort((a, b) => b.reg.e - a.reg.e || a.regiao.slug.localeCompare(b.regiao.slug));
    if (!doSegmento.length) continue;
    const total = doSegmento.reduce((t, c) => t + c.reg.e, 0);
    const media = total / doSegmento.length;
    let ultimo = -1;
    let posicao = 0;
    doSegmento.forEach((c, i) => {
      if (c.reg.e !== ultimo) {
        posicao = i + 1;
        ultimo = c.reg.e;
      }
      enriquecidas.set(`${c.regiao.slug}/${segmento.slug}`, {
        ...c,
        rank: posicao,
        regioesNoSegmento: doSegmento.length,
        totalNacional: total,
        media,
        participacao: total > 0 ? c.reg.e / total : 0,
      });
    });
    porSegmento.push({
      segmento,
      total,
      regioes: doSegmento.length,
      media,
      top: doSegmento.slice(0, 9).map((c) => ({ regiao: c.regiao, e: c.reg.e })),
    });
  }
  porSegmento.sort((a, b) => b.total - a.total || a.segmento.slug.localeCompare(b.segmento.slug));

  const regioes: RegiaoResumo[] = meta.regioes
    .map((regiao) => {
      const segmentos = meta.segmentos
        .flatMap((s) => {
          const celula = enriquecidas.get(`${regiao.slug}/${s.slug}`);
          return celula ? [celula] : [];
        })
        .sort((a, b) => b.reg.e - a.reg.e || a.segmento.slug.localeCompare(b.segmento.slug));
      return { regiao, total: segmentos.reduce((t, c) => t + c.reg.e, 0), segmentos };
    })
    .filter((r) => r.segmentos.length > 0)
    .sort((a, b) => b.total - a.total || a.regiao.slug.localeCompare(b.regiao.slug));

  const paginaPorChave = new Map<string, PaginaPais>();
  for (const celula of enriquecidas.values()) {
    const daRegiao = regioes.find((r) => r.regiao.slug === celula.regiao.slug);
    paginaPorChave.set(`${celula.regiao.slug}/${celula.segmento.slug}`, {
      ...celula,
      outros: (daRegiao?.segmentos ?? []).filter((c) => c.segmento.slug !== celula.segmento.slug),
      topRegioes: (porSegmento.find((s) => s.segmento.slug === celula.segmento.slug)?.top ?? [])
        .filter((t) => t.regiao.slug !== celula.regiao.slug)
        .slice(0, 8),
    });
  }

  // Hubs primeiro (home, metodologia, regiões por total), células depois por
  // contagem: os primeiros shards concentram as páginas fortes, como no BR.
  const caminhos = [`/${codigo}`, caminhoMetodologiaPais(codigo)];
  for (const { regiao } of regioes) caminhos.push(`/${codigo}/${regiao.slug}`);
  const celulasOrdenadas = [...enriquecidas.values()].sort(
    (a, b) => b.reg.e - a.reg.e || `${a.regiao.slug}/${a.segmento.slug}`.localeCompare(`${b.regiao.slug}/${b.segmento.slug}`),
  );
  for (const c of celulasOrdenadas) caminhos.push(`/${codigo}/${c.regiao.slug}/${c.segmento.slug}`);

  return {
    config,
    meta,
    resumo: {
      regioes: regioes.length,
      celulas: celulas.length,
      total: celulas.reduce((t, c) => t + c.reg.e, 0),
      porSegmento,
    },
    regioes,
    regiaoPorSlug: new Map(regioes.map((r) => [r.regiao.slug, r])),
    paginaPorChave,
    caminhos: regioes.length ? caminhos : [],
  };
}

/** Caminhos publicáveis a partir do meta bruto (sem o prefixo /indice). */
export function caminhosDoMetaPais(codigo: CodigoPaisGenerico, bruto: unknown): string[] {
  if (!bruto) return [];
  return criarLojaPais(codigo, normalizarMetaPais(codigo, bruto)).caminhos;
}

const dirPais = (codigo: CodigoPaisGenerico) =>
  path.resolve(
    /*turbopackIgnore: true*/ process.env[`INDICE_${codigo.toUpperCase()}_DATA_DIR`] ||
      path.join(/*turbopackIgnore: true*/ process.cwd(), `data-${codigo}`),
  );

export const temDadosPais = (codigo: CodigoPaisGenerico): boolean =>
  existsSync(path.join(dirPais(codigo), 'meta.json'));

const cache = new Map<CodigoPaisGenerico, LojaPais | null>();

/** Loja do país, ou `null` sem `data-{codigo}/meta.json` (rotas 404, fora do sitemap). */
export function lojaPais(codigo: CodigoPaisGenerico): LojaPais | null {
  if (!cache.has(codigo)) {
    if (!temDadosPais(codigo)) {
      cache.set(codigo, null);
    } else {
      const bruto = JSON.parse(readFileSync(path.join(dirPais(codigo), 'meta.json'), 'utf8')) as unknown;
      const loja = criarLojaPais(codigo, normalizarMetaPais(codigo, bruto));
      cache.set(codigo, loja.caminhos.length ? loja : null);
    }
  }
  return cache.get(codigo) ?? null;
}

export const metaPais = (codigo: CodigoPaisGenerico): MetaPais | null => lojaPais(codigo)?.meta ?? null;
export const caminhosPais = (codigo: CodigoPaisGenerico): string[] => lojaPais(codigo)?.caminhos ?? [];
export const regiaoPais = (codigo: CodigoPaisGenerico, slug: string): RegiaoResumo | null =>
  lojaPais(codigo)?.regiaoPorSlug.get(slug) ?? null;
export const paginaPais = (
  codigo: CodigoPaisGenerico,
  regiao: string,
  segmento: string,
): PaginaPais | null => lojaPais(codigo)?.paginaPorChave.get(`${regiao}/${segmento}`) ?? null;
