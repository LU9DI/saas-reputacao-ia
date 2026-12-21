import {
  coberturaDoSegmento,
  getMeta,
  getMunicipio,
  getPagina,
  getSegmento,
  getSegmentos,
  minimo,
  municipiosDaUF,
  resumoDoIndice,
  segmentosDoMunicipio,
  ufsComDados,
} from './data';
import { dataCurta, mesCurto, mesPorExtenso, n, pct } from './format';
import { BASE, FONTE_DADOS_ABERTOS_URL, FONTE_URL } from './seo';
import { UFS, ufDeSlug } from './ufs';
import { anosPublicadosDoSegmento, getPaginaRanking, nomeDoMunicipio } from './rankings';
import {
  PAISES_GENERICOS,
  caminhoMetodologiaPais,
  ehPaisGenerico,
  lojaPais,
  type LojaPais,
} from './paises';
import { ehCaminhoPodado, ehCaminhoSeraPodado } from './poda';

/**
 * Representações em texto para agentes (GEO/AEO).
 *
 * Convenção emergente, não padrão: o Google declara não usar llms.txt. O custo
 * é baixo porque tudo é derivado dos mesmos dados do site, e o HTML continua
 * sendo a URL canônica. Nenhum texto aqui inventa número ou promete indexação.
 */

const html = (caminho: string) => `${BASE}${caminho === '/' ? '' : caminho}`;
// No export estático as gêmeas têm sufixo .md (ver export-params.ts).
const md = (caminho: string) =>
  process.env.INDICE_STATIC_EXPORT === '1'
    ? `${BASE}/md${caminho === '/' ? '/index.md' : `${caminho}.md`}`
    : `${BASE}/md${caminho === '/' ? '' : caminho}`;

function cabecalho(caminho: string) {
  const meta = getMeta();
  const linhas = [
    `Fonte canônica: ${html(caminho)}`,
    'Idioma: pt-BR',
    `Atualizado: ${meta.geradoEm.slice(0, 10)}`,
    `Competência: ${meta.competencia}`,
  ];
  return `> ${linhas.join(' · ')}\n`;
}

function limites() {
  return [
    `O Índice cobre apenas os ${getSegmentos().length} segmentos acompanhados, definidos pela atividade econômica principal (CNAE).`,
    `O recorte publicado só inclui combinações município × segmento com pelo menos ${n(minimo())} estabelecimentos ativos. Abaixo disso a rota responde 404 e fica fora do sitemap.`,
    'Conta estabelecimentos (matriz e filial separadamente), não empresas únicas.',
    'Não mede reputação, nota, faturamento, qualidade, participação de mercado nem o total de empresas brasileiras.',
    'Não inclui negócios informais, empresas sem CNPJ nem atividades que aparecem apenas como secundárias no cadastro.',
    'Não usa amostragem, extrapolação ou imputação. O que não existe na fonte aparece como indisponível, não como zero.',
  ];
}

function fonte() {
  const meta = getMeta();
  return [
    `- Fonte primária: ${meta.fonte.nome} — ${FONTE_URL}`,
    `- Portal de dados abertos: ${FONTE_DADOS_ABERTOS_URL}`,
    `- Competência: ${mesPorExtenso(meta.competencia)}`,
    `- Janela de aberturas e baixas: ${mesCurto(meta.janela.inicio)} a ${mesCurto(meta.janela.fim)}`,
    `- Data de geração: ${dataCurta(meta.geradoEm)}`,
  ].join('\n');
}

function tabelaSegmentos() {
  const comp = mesPorExtenso(getMeta().competencia);
  const linhas = getSegmentos().map((seg) => {
    const c = coberturaDoSegmento(seg.slug);
    return `| ${seg.nome} | ${n(c.total)} | ${n(c.municipiosComPagina)} de ${n(c.municipiosNoSegmento)} | ${pct(c.totalNasPaginas, c.total)} |`;
  });
  return [
    `| Segmento | Ativos no Brasil (${comp}) | Municípios no recorte | Cobertura no recorte |`,
    '| --- | ---: | ---: | ---: |',
    ...linhas,
  ].join('\n');
}

function listaEstados() {
  return ufsComDados()
    .map(
      (u) =>
        `- ${u.nome} (${u.sigla}): ${html(`/${u.sigla.toLowerCase()}`)} — ${n(u.municipios)} municípios no recorte, ${n(u.estabelecimentos)} estabelecimentos no recorte`,
    )
    .join('\n');
}

function listaRankings() {
  // Aberturas são lote 2 da poda: hub não anuncia destino que vai responder 410.
  if (ehCaminhoSeraPodado('/rankings/aberturas')) return [];
  const linhas = getSegmentos().flatMap((s) => {
    const anos = anosPublicadosDoSegmento(s.slug);
    return anos.length
      ? [`## ${s.nome}`, ...anos.map((a) => `- Aberturas de ${s.curto} em ${a}: ${html(`/rankings/aberturas/${s.slug}/${a}`)} · Markdown: ${md(`/rankings/aberturas/${s.slug}/${a}`)}`)]
      : [];
  });
  return linhas.length ? [`- Hub de rankings: ${html('/rankings/aberturas')} · Markdown: ${md('/rankings/aberturas')}`, '', ...linhas] : [];
}

function listaAtivos() {
  const linhas = getSegmentos().map((s) => `- ${s.nome}: ${html(`/rankings/ativos/${s.slug}`)}`);
  return linhas.length ? [`- Hub de rankings de ativos: ${html('/rankings/ativos')}`, '', ...linhas] : [];
}

/** Hubs FR/IE/SG com dados publicados (sem data-*, o país não é anunciado). */
function listaPaisesGenericos(): string[] {
  const linhas: string[] = [];
  for (const codigo of PAISES_GENERICOS) {
    if (ehCaminhoPodado(`/${codigo}`)) continue; // poda lote 1: não anunciar 410
    const loja = lojaPais(codigo);
    if (!loja) continue;
    linhas.push(
      `- ${loja.config.nomeIndice} (${loja.config.locale}): ${html(`/${codigo}`)} · Markdown: ${md(`/${codigo}`)} — ${loja.resumo.total} ${loja.meta.unidade}, ${loja.resumo.regioes} ${loja.config.regiaoPlural}, ${loja.meta.competencia}, fonte: ${loja.meta.fonte.nome}`,
      `- ${codigo === 'fr' ? 'Méthodologie' : 'Methodology'} (${loja.config.nomePais}): ${html(caminhoMetodologiaPais(codigo))}`,
    );
  }
  return linhas.length ? ['## Outros países / Other countries', ...linhas, ''] : [];
}

export function llmsIndex(): string {
  const meta = getMeta();
  const resumo = resumoDoIndice();
  const comp = mesPorExtenso(meta.competencia);
  return [
    '# Índice Filtra.AI',
    '',
    '> Contagens mensais de estabelecimentos com CNPJ ativo por município e segmento, derivadas do cadastro aberto da Receita Federal do Brasil.',
    '',
    'O Índice Filtra.AI é uma publicação de dados abertos do Filtra.AI. Ele agrega estabelecimentos por situação cadastral, atividade econômica principal (CNAE) e município. Não mede reputação, faturamento ou qualidade e não é o total de empresas brasileiras.',
    '',
    `Na competência ${comp}, os ${resumo.segmentos} segmentos somam ${n(resumo.ativosNosSegmentos)} estabelecimentos ativos em todos os municípios da base. O recorte publicado nos hubs cobre ${n(resumo.ativosNasPaginas)} deles (${pct(resumo.ativosNasPaginas, resumo.ativosNosSegmentos)}) em ${n(resumo.municipiosComPagina)} municípios de ${resumo.ufs} estados.`,
    '',
    '## Páginas principais',
    `- Home do Índice: ${html('/')}`,
    `- Metodologia (fonte, fórmulas, limites e contestação): ${html('/metodologia')}`,
    `- Sitemap do Índice: ${html('/sitemap-index.xml')}`,
    `- Versão em Markdown da home: ${md('/')}`,
    '',
    '## Estados',
    listaEstados(),
    '',
    '## Rankings de aberturas por ano',
    ...listaRankings(),
    '',
    '## Rankings de estabelecimentos ativos',
    ...listaAtivos(),
    '',
    '## Segmentos acompanhados',
    getSegmentos().map((s) => `- ${s.nome} (${s.slug}; CNAE ${s.classes.join(', ')})`).join('\n'),
    '',
    ...listaPaisesGenericos(),
    '## Versões em Markdown',
    'As páginas principais, as UFs e os rankings de aberturas têm uma versão `.md` com o mesmo dado, sem navegação nem scripts, em `https://filtraai.com/indice/md/<caminho>`. A URL canônica continua sendo a página HTML. As versões `.md` ficam fora do sitemap e são descobertas por este arquivo.',
    '',
    '## Limites',
    ...limites().map((l) => `- ${l}`),
    '',
    '## Fonte e atualização',
    fonte(),
    '',
    'A ingestão é mensal, com rotina programada para o dia 15, e pode atrasar ou falhar. A página exibe a competência e a data de geração efetivamente processadas; não há atualização em tempo real nem garantia de publicação em um dia fixo.',
    '',
    'Publicar este arquivo, o sitemap ou os dados não promete indexação, ranqueamento ou citação em buscadores e assistentes.',
    '',
  ].join('\n');
}

export function llmsFull(): string {
  const meta = getMeta();
  const resumo = resumoDoIndice();
  const comp = mesPorExtenso(meta.competencia);
  return [
    '# Índice Filtra.AI — referência completa',
    '',
    '## O que é',
    'O Índice Filtra.AI é um levantamento mensal de estabelecimentos com CNPJ ativo nos segmentos acompanhados, agregados por estado e município a partir do cadastro aberto da Receita Federal. Ele conta unidades cadastradas — matrizes e filiais separadamente — e não mede reputação, faturamento nem o total de empresas brasileiras.',
    '',
    '## Números da competência',
    `- Competência: ${comp}`,
    `- Estabelecimentos ativos nos ${resumo.segmentos} segmentos (Brasil): ${n(resumo.ativosNosSegmentos)}`,
    `- Estabelecimentos nas páginas publicadas: ${n(resumo.ativosNasPaginas)} (${pct(resumo.ativosNasPaginas, resumo.ativosNosSegmentos)})`,
    `- Municípios com página: ${n(resumo.municipiosComPagina)}`,
    `- Estados com dados: ${resumo.ufs}`,
    '',
    '## Cobertura por segmento',
    tabelaSegmentos(),
    '',
    '## Metodologia resumida',
    '1. Lemos os arquivos públicos de estabelecimentos do CNPJ e validamos o layout antes de agregar.',
    '2. Classificamos cada estabelecimento pela atividade econômica principal (CNAE) nos segmentos acompanhados.',
    '3. Contamos por município: estabelecimentos ativos, quantos são matriz, aberturas e baixas na janela de 12 meses e a distribuição por subclasse CNAE.',
    `4. Publicamos páginas apenas para combinações com pelo menos ${n(minimo())} estabelecimentos ativos.`,
    '5. O ranking compara municípios dentro do segmento; empates dividem a mesma posição.',
    '',
    '## O que não é medido',
    ...limites().map((l) => `- ${l}`),
    '',
    '## Como citar',
    `Índice Filtra.AI, competência ${comp}, gerado em ${dataCurta(meta.geradoEm)}. Disponível em ${html('/')}. Fonte primária: ${meta.fonte.nome}.`,
    '',
    '## Páginas e representações',
    `- Home: ${html('/')} · Markdown: ${md('/')}`,
    `- Metodologia: ${html('/metodologia')} · Markdown: ${md('/metodologia')}`,
    `- Sitemap: ${html('/sitemap-index.xml')}`,
    ...listaRankings(),
    ...listaAtivos(),
    ...ufsComDados().map(
      (u) => `- ${u.nome} (${u.sigla}): ${html(`/${u.sigla.toLowerCase()}`)} · Markdown: ${md(`/${u.sigla.toLowerCase()}`)}`,
    ),
    ...listaPaisesGenericos(),
    '## Fonte e atualização',
    fonte(),
    '',
    'A ingestão é mensal e pode atrasar ou falhar. Não há atualização em tempo real. Publicar este arquivo, o sitemap ou os dados não promete indexação, ranqueamento ou citação em buscadores e assistentes.',
    '',
  ].join('\n');
}

type Markdown = { htmlUrl: string; corpo: string };


/** Gêmea Markdown das páginas FR/IE/SG, no idioma da edição. */
function markdownPais(loja: LojaPais, partes: string[]): Markdown | null {
  const { config, meta, resumo } = loja;
  const codigo = config.codigo;
  const fr = codigo === 'fr';
  const nf = new Intl.NumberFormat(config.locale);
  const pctLocal = (parte: number, total: number) =>
    total > 0
      ? new Intl.NumberFormat(config.locale, { style: 'percent', maximumFractionDigits: 1 }).format(parte / total)
      : '0%';
  const cab = (caminho: string) =>
    `> ${fr ? 'Source canonique' : 'Canonical source'}: ${html(caminho)} · ${fr ? 'Langue' : 'Language'}: ${config.locale} · ${fr ? 'Mis à jour' : 'Updated'}: ${meta.geradoEm.slice(0, 10)} · ${fr ? 'Compétence' : 'Reference period'}: ${meta.competencia}\n`;
  const fontePais = [
    `- ${fr ? 'Source' : 'Source'}: ${meta.fonte.nome} — ${meta.fonte.url}`,
    ...(meta.licenca ? [`- ${fr ? 'Licence' : 'Licence'}: ${meta.licenca}${meta.licencaUrl ? ` — ${meta.licencaUrl}` : ''}`] : []),
    `- ${fr ? 'Seuil de publication' : 'Publication threshold'}: ${nf.format(meta.minimo)} ${meta.unidade}`,
    `- ${fr ? 'Méthodologie' : 'Methodology'}: ${html(caminhoMetodologiaPais(codigo))}`,
  ];
  const limitesPais = fr
    ? [
        `- Seules les cellules d'au moins ${nf.format(meta.minimo)} ${meta.unidade} sont publiées ; totaux nationaux et moyennes portent sur les cellules publiées.`,
        '- Ne mesure ni chiffre d’affaires, ni qualité, ni réputation.',
        '- Une donnée absente n’est jamais zéro et aucune valeur n’est imputée.',
      ]
    : [
        `- Only cells of at least ${nf.format(meta.minimo)} ${meta.unidade} are published; national totals and means cover published cells only.`,
        '- Does not measure revenue, quality or reputation.',
        '- Missing data is never zero and no value is imputed.',
      ];

  if (partes.length === 1) {
    return {
      htmlUrl: html(`/${codigo}`),
      corpo: [
        cab(`/${codigo}`),
        '',
        `# ${config.nomeIndice}`,
        '',
        fr
          ? `${nf.format(resumo.total)} ${meta.unidade} dans ${nf.format(resumo.regioes)} ${config.regiaoPlural} et ${resumo.porSegmento.length} segments (${meta.competencia}).`
          : `${nf.format(resumo.total)} ${meta.unidade} across ${nf.format(resumo.regioes)} ${config.regiaoPlural} and ${resumo.porSegmento.length} segments (${meta.competencia}).`,
        '',
        ...resumo.porSegmento.map(
          ({ segmento, total, regioes }) =>
            `- ${segmento.nome}: ${nf.format(total)} ${meta.unidade}, ${nf.format(regioes)} ${config.regiaoPlural}`,
        ),
        '',
        ...loja.regioes.map(
          ({ regiao, total }) => `- ${regiao.nome}: ${html(`/${codigo}/${regiao.slug}`)} — ${nf.format(total)} ${meta.unidade}`,
        ),
        '',
        ...limitesPais,
        '',
        ...fontePais,
        '',
      ].join('\n'),
    };
  }
  if (partes.length === 2 && partes[1] === config.metodologiaSlug) {
    const caminho = caminhoMetodologiaPais(codigo);
    return {
      htmlUrl: html(caminho),
      corpo: [
        cab(caminho),
        '',
        `# ${fr ? 'Méthodologie' : 'Methodology'} — ${config.nomeIndice}`,
        '',
        ...meta.segmentos.map((seg) => `- ${seg.nome} (${seg.slug}${seg.codigo ? `; ${seg.codigo}` : ''})`),
        '',
        ...limitesPais,
        '',
        ...fontePais,
        '',
      ].join('\n'),
    };
  }
  if (partes.length === 2) {
    const resumoRegiao = loja.regiaoPorSlug.get(partes[1]);
    if (!resumoRegiao) return null;
    const caminho = `/${codigo}/${partes[1]}`;
    return {
      htmlUrl: html(caminho),
      corpo: [
        cab(caminho),
        '',
        `# ${meta.unidade} ${fr ? 'par segment à' : 'by segment in'} ${resumoRegiao.regiao.nome}`,
        '',
        `${nf.format(resumoRegiao.total)} ${meta.unidade} (${pctLocal(resumoRegiao.total, resumo.total)} ${fr ? 'du total publié' : 'of the published total'}, ${meta.competencia}).`,
        '',
        ...resumoRegiao.segmentos.map(
          (c) =>
            `- ${c.segmento.nome}: ${nf.format(c.reg.e)} ${meta.unidade}, ${pctLocal(c.reg.e, c.totalNacional)} ${fr ? 'du total national publié' : 'of the published national total'}, ${fr ? 'rang' : 'rank'} ${c.rank}/${c.regioesNoSegmento} — ${html(`${caminho}/${c.segmento.slug}`)}`,
        ),
        '',
        ...limitesPais,
        '',
        ...fontePais,
        '',
      ].join('\n'),
    };
  }
  if (partes.length === 3) {
    const pagina = loja.paginaPorChave.get(`${partes[1]}/${partes[2]}`);
    if (!pagina) return null;
    const caminho = `/${codigo}/${partes[1]}/${partes[2]}`;
    const serie = (titulo: string, itens: { rotulo: string; valor: number }[]) =>
      itens.length ? ['', `## ${titulo}`, ...itens.map((i) => `- ${i.rotulo}: ${nf.format(i.valor)}`)] : [];
    return {
      htmlUrl: html(caminho),
      corpo: [
        cab(caminho),
        '',
        `# ${pagina.segmento.nome} — ${pagina.regiao.nome}: ${nf.format(pagina.reg.e)} ${meta.unidade}`,
        '',
        `- ${fr ? 'Part nationale publiée' : 'Published national share'}: ${pctLocal(pagina.reg.e, pagina.totalNacional)} (${nf.format(pagina.totalNacional)} ${meta.unidade})`,
        `- ${fr ? 'Rang' : 'Rank'}: ${pagina.rank}/${pagina.regioesNoSegmento}`,
        `- ${fr ? `Moyenne par ${config.regiaoSingular} publié` : `Mean per published ${config.regiaoSingular}`}: ${new Intl.NumberFormat(config.locale, { maximumFractionDigits: 1 }).format(pagina.media)}`,
        ...serie(fr ? "Années d'ouverture" : 'Opening years', pagina.reg.anos),
        ...serie(fr ? "Répartition par tranche d'effectifs" : 'Breakdown by band', pagina.reg.faixas),
        ...serie(fr ? 'Principales communes' : 'Top components', pagina.reg.top),
        '',
        ...limitesPais,
        '',
        ...fontePais,
        '',
      ].join('\n'),
    };
  }
  return null;
}

export function markdownDaPagina(caminho: string[]): Markdown | null {
  const meta = getMeta();
  const comp = mesPorExtenso(meta.competencia);
  const partes = caminho.filter(Boolean);
  if (partes.some((p) => p !== p.toLowerCase())) return null;
  if (ehCaminhoPodado(`/${partes.join('/')}`)) return null;
  if (partes.length && ehPaisGenerico(partes[0])) {
    const loja = lojaPais(partes[0]);
    return loja ? markdownPais(loja, partes) : null;
  }

  if (partes.length === 0) {
    const resumo = resumoDoIndice();
    return {
      htmlUrl: html('/'),
      corpo: [
        cabecalho('/'),
        '',
        '# Estabelecimentos ativos por município e segmento no Brasil',
        '',
        `O Índice Filtra.AI reúne contagens mensais de estabelecimentos com CNPJ ativo nos ${resumo.segmentos} segmentos acompanhados, por estado e município, na competência ${comp}.`,
        '',
        `- Estabelecimentos ativos nos segmentos: ${n(resumo.ativosNosSegmentos)}`,
        `- Estabelecimentos nas páginas publicadas: ${n(resumo.ativosNasPaginas)}`,
        `- Municípios com página: ${n(resumo.municipiosComPagina)}`,
        `- Estados com dados: ${resumo.ufs}`,
        '',
        '## Cobertura por segmento',
        tabelaSegmentos(),
        '',
        '## Estados',
        listaEstados(),
        '',
        '## Limites',
        ...limites().map((l) => `- ${l}`),
        '',
        '## Fonte',
        fonte(),
        '',
      ].join('\n'),
    };
  }

  if (partes.length === 1 && partes[0] === 'metodologia') {
    return {
      htmlUrl: html('/metodologia'),
      corpo: [
        cabecalho('/metodologia'),
        '',
        '# Metodologia do Índice Filtra.AI',
        '',
        `O Índice mede a quantidade de estabelecimentos com situação cadastral ativa no CNPJ, por município e por segmento definido pela atividade econômica principal, na competência ${comp}. Também conta matrizes, aberturas e baixas na janela de ${mesCurto(meta.janela.inicio)} a ${mesCurto(meta.janela.fim)}.`,
        '',
        '## Etapas',
        '1. Ingestão dos arquivos públicos de estabelecimentos do CNPJ, com validação de layout antes da agregação.',
        '2. Classificação pela atividade econômica principal (CNAE) nos segmentos acompanhados.',
        `3. Agregação por município e segmento; publicação apenas a partir de ${n(minimo())} estabelecimentos ativos.`,
        '4. Ranking de competição dentro do segmento, com empates na mesma posição.',
        '',
        '## O que não é medido',
        ...limites().map((l) => `- ${l}`),
        '',
        '## Fonte e atualização',
        fonte(),
        '',
        'A ingestão é mensal, com rotina programada para o dia 15, e pode atrasar ou falhar. A página informa a competência e a data de geração efetivamente processadas.',
        '',
      ].join('\n'),
    };
  }

  if (partes[0] === 'rankings' && partes[1] === 'aberturas') {
    if (partes.length === 2) {
      return {
        htmlUrl: html('/rankings/aberturas'),
        corpo: [
          cabecalho('/rankings/aberturas'),
          '',
          '# Rankings de aberturas por ano',
          '',
          `Municípios com mais estabelecimentos abertos por ano completo, contados pela data de início de atividade na base da Receita Federal, competência ${comp}. Só anos fechados têm ranking; aberturas e baixas são eventos distintos e não formam saldo.`,
          '',
          ...listaRankings(),
          '',
          '## Limites',
          ...limites().map((l) => `- ${l}`),
          '',
          '## Fonte',
          fonte(),
          '',
        ].join('\n'),
      };
    }
    if (partes.length === 4) {
      const p = getPaginaRanking(partes[2], partes[3]);
      if (!p) return null;
      const caminho = `/rankings/aberturas/${partes[2]}/${partes[3]}`;
      return {
        htmlUrl: html(caminho),
        corpo: [
          cabecalho(caminho),
          '',
          `# Ranking de aberturas de ${p.seg.nome} em ${p.ano} por município`,
          '',
          p.resposta,
          '',
          `- Aberturas no Brasil em ${p.ano}: ${n(p.ranking.total)}`,
          `- Municípios com ao menos uma abertura: ${n(p.ranking.municipiosComAbertura)}`,
          `- Estados com abertura registrada: ${n(p.ranking.porUF.length)}`,
          '',
          '## Os 10 municípios com mais aberturas',
          '| Posição | Município | Aberturas | Parcela |',
          '| ---: | --- | ---: | ---: |',
          ...p.ranking.ordenado.slice(0, 10).map(
            (item) => `| ${item.posicao} | ${nomeDoMunicipio(item.uf, item.municipio)} (${item.uf}) | ${n(item.v)} | ${pct(item.v, p.ranking.total)} |`,
          ),
          '',
          '## Limites',
          ...limites().map((l) => `- ${l}`),
          '',
          '## Fonte',
          fonte(),
          '',
        ].join('\n'),
      };
    }
    return null;
  }

  const sigla = ufDeSlug(partes[0]);
  if (!sigla) return null;

  if (partes.length === 1) {
    const municipios = municipiosDaUF(sigla);
    if (!municipios.length) return null;
    const coberturas = getSegmentos()
      .map((seg) => ({ seg, c: coberturaDoSegmento(seg.slug, sigla) }))
      .filter(({ c }) => c.totalNasPaginas > 0);
    const totalEstado = coberturas.reduce((t, x) => t + x.c.total, 0);
    const totalPublicado = coberturas.reduce((t, x) => t + x.c.totalNasPaginas, 0);
    return {
      htmlUrl: html(`/${partes[0]}`),
      corpo: [
        cabecalho(`/${partes[0]}`),
        '',
        `# Estabelecimentos ativos por segmento em ${UFS[sigla]} (${sigla})`,
        '',
        `${UFS[sigla]} tem ${n(totalPublicado)} estabelecimentos ativos nas páginas publicadas do Índice, em ${n(municipios.length)} municípios, na competência ${comp}. Isso cobre ${pct(totalPublicado, totalEstado)} dos ${n(totalEstado)} estabelecimentos dos segmentos acompanhados no estado.`,
        '',
        '## Cobertura por segmento',
        '| Segmento | Ativos no estado | Municípios no recorte | Cobertura no recorte |',
        '| --- | ---: | ---: | ---: |',
        ...coberturas.map(
          ({ seg, c }) =>
            `| ${seg.nome} | ${n(c.total)} | ${n(c.municipiosComPagina)} de ${n(c.municipiosNoSegmento)} | ${pct(c.totalNasPaginas, c.total)} |`,
        ),
        '',
        '## Municípios com página',
        ...municipios.map((m) => {
          const caminhoMun = `/${partes[0]}/${m.mun.slug}`;
          return ehCaminhoPodado(caminhoMun)
            ? `- ${m.mun.nome}: ${n(m.total)} estabelecimentos em ${n(m.segmentos)} segmentos`
            : `- ${m.mun.nome}: ${html(caminhoMun)} — ${n(m.total)} estabelecimentos em ${n(m.segmentos)} segmentos`;
        }),
        '',
        '## Limites',
        ...limites().map((l) => `- ${l}`),
        '',
        '## Fonte',
        fonte(),
        '',
      ].join('\n'),
    };
  }

  if (partes.length === 2) {
    const mun = getMunicipio(sigla, partes[1]);
    if (!mun) return null;
    const segs = segmentosDoMunicipio(sigla, partes[1]);
    if (!segs.length) return null;
    const total = segs.reduce((t, s) => t + s.reg.a, 0);
    return {
      htmlUrl: html(`/${partes[0]}/${partes[1]}`),
      corpo: [
        cabecalho(`/${partes[0]}/${partes[1]}`),
        '',
        `# Estabelecimentos ativos por segmento em ${mun.nome} (${sigla})`,
        '',
        `${mun.nome} tem ${n(total)} estabelecimentos ativos nos ${segs.length} segmentos acompanhados com página, na competência ${comp}.`,
        '',
        '| Segmento | Ativos | Matrizes | Aberturas (12 meses) | Baixas (12 meses) |',
        '| --- | ---: | ---: | ---: | ---: |',
        ...segs.map(({ seg, reg }) => {
          const caminhoCelula = `/${partes[0]}/${partes[1]}/${seg.slug}`;
          const rotulo = ehCaminhoPodado(caminhoCelula) ? seg.nome : `${seg.nome} (${html(caminhoCelula)})`;
          return `| ${rotulo} | ${n(reg.a)} | ${n(reg.m)} | ${n(reg.ab)} | ${n(reg.ba)} |`;
        }),
        '',
        '## Limites',
        ...limites().map((l) => `- ${l}`),
        '',
        '## Fonte',
        fonte(),
        '',
      ].join('\n'),
    };
  }

  if (partes.length === 3) {
    const pagina = getPagina(sigla, partes[1], partes[2]);
    if (!pagina) return null;
    const seg = getSegmento(partes[2]);
    if (!seg) return null;
    const { reg } = pagina;
    return {
      htmlUrl: html(`/${partes[0]}/${partes[1]}/${partes[2]}`),
      corpo: [
        cabecalho(`/${partes[0]}/${partes[1]}/${partes[2]}`),
        '',
        `# ${seg.nome} em ${pagina.mun.nome} (${sigla}): ${n(reg.a)} estabelecimentos ativos`,
        '',
        `${pagina.mun.nome} tem ${n(reg.a)} estabelecimentos com CNPJ ativo de ${seg.curto} na competência ${comp}, segundo o cadastro aberto da Receita Federal.`,
        '',
        `- Posição no estado: ${pagina.rankUF}º de ${n(pagina.totalRankUF)} municípios do segmento`,
        `- Posição no Brasil: ${pagina.rankBR}º de ${n(pagina.totalRankBR)} municípios do segmento`,
        `- Matrizes: ${n(reg.m)}`,
        `- Aberturas na janela de 12 meses: ${n(reg.ab)}`,
        `- Baixas na janela de 12 meses: ${n(reg.ba)}`,
        `- Participação no segmento no estado: ${pct(reg.a, pagina.totalUF)}`,
        `- Participação no segmento no Brasil: ${pct(reg.a, pagina.totalBR)}`,
        '',
        `## Outros segmentos em ${pagina.mun.nome}`,
        ...pagina.outrosSegmentos.map(({ seg: s, reg: r }) => {
          const caminhoOutro = `/${partes[0]}/${partes[1]}/${s.slug}`;
          return ehCaminhoPodado(caminhoOutro)
            ? `- ${s.nome}: ${n(r.a)} ativos`
            : `- ${s.nome}: ${n(r.a)} ativos — ${html(caminhoOutro)}`;
        }),
        '',
        '## Limites',
        ...limites().map((l) => `- ${l}`),
        '',
        '## Fonte',
        fonte(),
        '',
      ].join('\n'),
    };
  }

  return null;
}



