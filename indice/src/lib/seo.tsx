import type { ReactNode } from 'react';

export const SITE = 'https://filtraai.com';
export const BASE = `${SITE}/indice`;
export const ORG_ID = `${SITE}/#organization`;
export const OG_IMAGE = `${SITE}/og-image.png`;
export const FONTE_URL = 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/dados-abertos/cadastros/cnpj';
export const FONTE_DADOS_ABERTOS_URL = 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/dados-abertos';
export const SUPORTE_URL = 'https://filtraai.com/suporte';
export const CONSUMIDOR_URL = 'https://www.consumidor.gov.br/';
export const INDEX_DATASET_ID = `${BASE}/#dataset`;
export const INDEX_DATASET_NAME = 'Índice Filtra.AI: estabelecimentos ativos por município e segmento';

// O Next usa trailingSlash: false. /indice/ responde 308 para /indice; por isso
// canonical, sitemap, Open Graph e breadcrumbs usam sempre a forma sem barra final.
export const urlAbsoluta = (caminho: string) => `${BASE}${caminho === '/' ? '' : caminho}`;

export function JsonLd({ data }: { data: object }): ReactNode {
  // "<" escapado para que nenhum texto de dado feche a tag <script>.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}

export function breadcrumb(itens: { nome: string; caminho: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Filtra.AI', item: `${SITE}/` },
      ...itens.map((it, i) => ({ '@type': 'ListItem', position: i + 2, name: it.nome, item: urlAbsoluta(it.caminho) })),
    ],
  };
}

export function faqLd(itens: { pergunta: string; resposta: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: itens.map((i) => ({ '@type': 'Question', name: i.pergunta, acceptedAnswer: { '@type': 'Answer', text: i.resposta } })),
  };
}

// ItemList do ranking real exibido na página (municípios do segmento na UF),
// para rich result e leitura por IA sem inventar posição: ordem = a da lista.
export function itemListLd(nome: string, itens: { nome: string; caminho: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: nome,
    numberOfItems: itens.length,
    itemListElement: itens.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.nome,
      url: urlAbsoluta(it.caminho),
    })),
  };
}

// Entidade editorial identificável: organização, sem inventar pessoa física.
export const organization = {
  '@type': 'Organization',
  '@id': ORG_ID,
  name: 'Filtra.AI',
  url: SITE,
};

export const publisher = organization;

/**
 * Fonte dos dados: CNPJ aberto da Receita Federal.
 *
 * Fica como URL, não como objeto `Dataset` aninhado. Motivo (verificado no
 * Search Console em 26/10/2026): um `Dataset` embutido em `isBasedOn` é lido
 * pelo Google como um conjunto de dados SEPARADO e validado por conta própria.
 * Era exatamente esse item — "Cadastro Nacional da Pessoa Jurídica (CNPJ) —
 * Dados Abertos" — que aparecia como entidade inválida, com `publisher` do tipo
 * `GovernmentOrganization` recusado. `isBasedOn` aceita URL ou `CreativeWork`;
 * a URL comunica a mesma procedência sem criar uma entidade fantasma.
 */
export const FONTE_DATASET_URL = FONTE_URL;

type MetaResumo = {
  competencia: string;
  geradoEm: string;
  janela: { inicio: string; fim: string };
};

const TECNICA =
  'Contagem de estabelecimentos por situação cadastral, atividade econômica principal (CNAE) e município. Aberturas usam a data de início de atividade; baixas usam a data da situação cadastral, na janela de 12 meses fechada antes da competência.';

/**
 * Dataset do Índice inteiro. Home e metodologia compartilham o mesmo @id e o mesmo conteúdo.
 *
 * Sem `license`: a Filtra.AI não concedeu uma licença explícita sobre as
 * contagens derivadas, e inventar uma URL de licença seria pior do que omitir.
 * O Search Console trata `license` como aviso ("melhorar o aspecto"), não como
 * erro crítico. Só volte a declarar o campo quando houver licença real.
 */
export function datasetDoIndice(meta: MetaResumo) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    '@id': INDEX_DATASET_ID,
    name: INDEX_DATASET_NAME,
    description:
      'Contagens agregadas de estabelecimentos ativos, aberturas e baixas por município e segmento, derivadas do cadastro aberto de CNPJ da Receita Federal. Cobre os segmentos acompanhados e os municípios com pelo menos 10 estabelecimentos ativos no segmento; não é o total de empresas brasileiras e não mede reputação.',
    url: BASE,
    inLanguage: 'pt-BR',
    isAccessibleForFree: true,
    creator: organization,
    publisher,
    isBasedOn: FONTE_DATASET_URL,
    dateModified: meta.geradoEm,
    temporalCoverage: `${meta.janela.inicio}/${meta.competencia}`,
    spatialCoverage: {
      '@type': 'Place',
      name: 'Brasil',
      address: { '@type': 'PostalAddress', addressCountry: 'BR' },
    },
    measurementTechnique: TECNICA,
    variableMeasured: ['Estabelecimentos ativos', 'Aberturas em 12 meses', 'Baixas de CNPJ em 12 meses'],
  };
}

export type VariavelDataset = {
  nome: string;
  valor: number;
  unidade?: string;
  descricao?: string;
};

/**
 * Dataset de um recorte do Índice dos EUA (home, estado ou condado).
 *
 * Mesma forma do Dataset das células dos EUA: fonte Census CBP por URL, ano de
 * referência em `temporalCoverage` e apenas variáveis contadas na página.
 */
export function datasetDoRecorteUS({
  url,
  name,
  description,
  espacial,
  meta,
  variaveis,
}: {
  url: string;
  name: string;
  description: string;
  espacial: string;
  meta: { ano: string; geradoEm: string; fonte: { url: string } };
  variaveis: VariavelDataset[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    '@id': `${url}#data`,
    name,
    description,
    url,
    inLanguage: 'en',
    isAccessibleForFree: true,
    creator: organization,
    publisher,
    isBasedOn: meta.fonte.url,
    dateModified: meta.geradoEm,
    temporalCoverage: meta.ano,
    spatialCoverage: { '@type': 'Place', name: espacial },
    measurementTechnique:
      'Count of establishments with paid employees by county and industry category, from the U.S. Census Bureau County Business Patterns. Businesses with no paid employees are not counted.',
    variableMeasured: variaveis.map((v) => ({
      '@type': 'PropertyValue',
      name: v.nome,
      value: v.valor,
      ...(v.unidade ? { unitText: v.unidade } : {}),
      ...(v.descricao ? { description: v.descricao } : {}),
    })),
  };
}

export function datasetDoRecorteUK({
  url,
  name,
  description,
  espacial,
  meta,
  variaveis,
}: {
  url: string;
  name: string;
  description: string;
  espacial: string;
  meta: { ano: string; geradoEm: string; fonte: { url: string } };
  variaveis: VariavelDataset[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    '@id': `${url}#data`,
    name,
    description,
    url,
    inLanguage: 'en-GB',
    license: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
    isAccessibleForFree: true,
    creator: organization,
    publisher,
    isBasedOn: meta.fonte.url,
    dateModified: meta.geradoEm,
    temporalCoverage: meta.ano,
    spatialCoverage: { '@type': 'Place', name: espacial },
    measurementTechnique:
      'Count of local business units (VAT and/or PAYE registered) by local authority and industry category (UK SIC 2007), from the Office for National Statistics UK Business Counts, rounded to the nearest 5. Unregistered businesses are not counted.',
    variableMeasured: variaveis.map((v) => ({
      '@type': 'PropertyValue',
      name: v.nome,
      value: v.valor,
      ...(v.unidade ? { unitText: v.unidade } : {}),
      ...(v.descricao ? { description: v.descricao } : {}),
    })),
  };
}

/**
 * Dataset de um recorte dos países genéricos (FR/IE/SG: home, metodologia,
 * região ou célula). `license` só entra quando a fonte declara uma URL de
 * licença; texto de licença sem URL fica no corpo da página, não inventa URL.
 */
export function datasetDoRecortePais({
  url,
  name,
  description,
  espacial,
  locale,
  meta,
  variaveis,
  tecnica,
}: {
  url: string;
  name: string;
  description: string;
  espacial: string;
  locale: string;
  meta: { geradoEm: string; competencia: string; fonte: { url: string }; licencaUrl?: string };
  variaveis: VariavelDataset[];
  tecnica: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    '@id': `${url}#data`,
    name,
    description,
    url,
    inLanguage: locale,
    ...(meta.licencaUrl ? { license: meta.licencaUrl } : {}),
    isAccessibleForFree: true,
    creator: organization,
    publisher,
    isBasedOn: meta.fonte.url,
    dateModified: meta.geradoEm,
    temporalCoverage: meta.competencia,
    spatialCoverage: { '@type': 'Place', name: espacial },
    measurementTechnique: tecnica,
    variableMeasured: variaveis.map((v) => ({
      '@type': 'PropertyValue',
      name: v.nome,
      value: v.valor,
      ...(v.unidade ? { unitText: v.unidade } : {}),
      ...(v.descricao ? { description: v.descricao } : {}),
    })),
  };
}

/** Dataset de um recorte (estado, município ou célula), ligado ao Dataset principal pelo @id. */
export function datasetDoRecorte({
  url,
  name,
  description,
  espacial,
  meta,
  variaveis,
  temporal,
}: {
  url: string;
  name: string;
  description: string;
  espacial: string;
  meta: MetaResumo;
  variaveis: VariavelDataset[];
  /** Cobertura temporal específica do recorte; o padrão é a janela de 12 meses da competência. */
  temporal?: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    '@id': `${url}#dados`,
    name,
    description,
    url,
    inLanguage: 'pt-BR',
    isAccessibleForFree: true,
    isPartOf: { '@id': INDEX_DATASET_ID },
    creator: organization,
    publisher,
    isBasedOn: FONTE_DATASET_URL,
    dateModified: meta.geradoEm,
    temporalCoverage: temporal ?? `${meta.janela.inicio}/${meta.competencia}`,
    spatialCoverage: { '@type': 'Place', name: espacial },
    measurementTechnique: TECNICA,
    variableMeasured: variaveis.map((v) => ({
      '@type': 'PropertyValue',
      name: v.nome,
      value: v.valor,
      ...(v.unidade ? { unitText: v.unidade } : {}),
      ...(v.descricao ? { description: v.descricao } : {}),
    })),
  };
}
