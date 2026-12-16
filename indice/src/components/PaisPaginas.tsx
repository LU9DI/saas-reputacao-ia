// Páginas dos países genéricos (FR/IE/SG): um único renderizador parametrizado
// por país, espelhando as páginas do UK. Canonical autorreferente em todas e
// nenhum hreflang cruzado: as edições não são traduções umas das outras.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  PAISES_GENERICOS,
  caminhoMetodologiaPais,
  configPais,
  lojaPais,
  temDadosPais,
  type CodigoPaisGenerico,
  type LojaPais,
  type SeriePais,
} from '@/lib/paises';
import { corta } from '@/lib/format';
import { ate } from '@/lib/rotulos';
import { SITE, OG_IMAGE, JsonLd, datasetDoRecortePais, urlAbsoluta } from '@/lib/seo';
import { BrandMark } from '@/components/BrandMark';
import { AnalyticsConsent } from '@/components/AnalyticsConsent';
import { Faq } from '@/components/Faq';
import { Migalhas } from '@/components/Migalhas';

const ehFr = (codigo: CodigoPaisGenerico) => codigo === 'fr';

function fmt(loja: LojaPais) {
  const locale = loja.config.locale;
  const inteiro = new Intl.NumberFormat(locale);
  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return {
    n: (x: number) => inteiro.format(x),
    media: (x: number) => decimal.format(x),
    pct: (parte: number, total: number) =>
      total > 0
        ? new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(parte / total)
        : '0%',
    ord: (x: number) => {
      if (ehFr(loja.config.codigo)) return x === 1 ? '1er' : `${inteiro.format(x)}e`;
      const r100 = x % 100;
      if (r100 >= 11 && r100 <= 13) return `${inteiro.format(x)}th`;
      return `${inteiro.format(x)}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[x % 10] ?? 'th'}`;
    },
    competencia: () => {
      const c = loja.meta.competencia;
      const m = /^(\d{4})-(\d{2})$/.exec(c);
      if (!m) return c;
      return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
        new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)),
      );
    },
  };
}

function tecnica(loja: LojaPais): string {
  const { meta, config } = loja;
  return ehFr(config.codigo)
    ? `Comptage de ${meta.unidade} par ${config.regiaoSingular} et segment, à partir de ${meta.fonte.nome} (${meta.competencia}). Seules les cellules publiables (au moins ${meta.minimo}) sont affichées ; totaux nationaux et moyennes portent sur les ${config.regiaoPlural} publiées.`
    : `Count of ${meta.unidade} by ${config.regiaoSingular} and segment, from ${meta.fonte.nome} (${meta.competencia}). Only publishable cells (at least ${meta.minimo}) are shown; national totals and means cover published ${config.regiaoPlural} only.`;
}

function metaBase(loja: LojaPais, caminho: string, titulo: string, descricao: string, tipo: 'website' | 'article'): Metadata {
  const url = urlAbsoluta(caminho);
  return {
    title: { absolute: titulo },
    description: descricao,
    // Canonical autorreferente, sem hreflang: não há página equivalente
    // traduzida nos outros países para declarar alternates de idioma.
    alternates: { canonical: url },
    openGraph: {
      title: titulo,
      description: descricao,
      url,
      type: tipo,
      locale: loja.config.ogLocale,
      siteName: 'Filtra.AI',
      images: [{ url: OG_IMAGE, width: 1200, height: 630 }],
    },
    twitter: { card: 'summary_large_image', title: titulo, description: descricao, images: [OG_IMAGE] },
  };
}

export function metadataLayoutPais(codigo: CodigoPaisGenerico): Metadata {
  const loja = lojaPais(codigo);
  if (!loja) return { robots: { index: false, follow: false } };
  return {
    metadataBase: new URL(SITE),
    applicationName: loja.config.nomeIndice,
    authors: [{ name: 'Filtra.AI' }],
    publisher: 'Filtra.AI',
    openGraph: {
      type: 'website',
      locale: loja.config.ogLocale,
      siteName: 'Filtra.AI',
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: 'Filtra.AI' }],
    },
    twitter: { card: 'summary_large_image', images: [OG_IMAGE] },
    robots: loja.meta.sintetico ? { index: false, follow: false } : { index: true, follow: true },
  };
}

export function PaisLayout({ codigo, children }: { codigo: CodigoPaisGenerico; children: React.ReactNode }) {
  const config = configPais(codigo);
  const loja = lojaPais(codigo);
  const fr = ehFr(codigo);
  const metodologia = caminhoMetodologiaPais(codigo);
  // Hubs irmãos só entram com dados publicados (sem data-*, a rota é 404).
  const outros = PAISES_GENERICOS.filter((c) => c !== codigo && temDadosPais(c)).map(configPais);
  return (
    <html lang={config.locale}>
      <body>
        <AnalyticsConsent />
        {loja?.meta.sintetico && (
          <div className="amostra">
            {fr
              ? 'DONNÉES SYNTHÉTIQUES DE DÉVELOPPEMENT. NE PAS PUBLIER. LES NOMBRES NE SONT PAS RÉELS.'
              : 'SYNTHETIC DEVELOPMENT DATA. DO NOT PUBLISH. NUMBERS ARE NOT REAL.'}
          </div>
        )}
        <header className="topo">
          <div className="wrap topo-in">
            <div className="topo-marca">
              <BrandMark uid="topo" />
              <Link className="topo-secao" href={`/${codigo}`}>{config.nomeIndice}</Link>
            </div>
            <nav aria-label={fr ? 'Principal' : 'Main'}>
              <Link href={`/${codigo}`}>{fr ? 'Accueil' : 'Home'}</Link>
              <Link href={metodologia}>{fr ? 'Méthodologie' : 'Methodology'}</Link>
              <Link href="/" hrefLang="pt-BR" lang="pt-BR">Índice Brasil</Link>
              <a
                className="botao botao-sm"
                href={`https://filtraai.com/en/free-review-audit?utm_source=indice&utm_medium=seo&utm_campaign=top-${codigo}`}
              >
                {fr ? 'Audit gratuit des avis' : 'Free review audit'}
              </a>
            </nav>
          </div>
        </header>
        <div className="wrap">
          <main>{children}</main>
        </div>
        <footer className="rodape">
          <div className="wrap rodape-in">
            <BrandMark size="sm" uid="rodape" />
            <div className="rodape-texto">
              {loja && (
                <p>
                  {config.nomeIndice}: {fr ? `comptages de ${loja.meta.unidade} par ${config.regiaoSingular} et segment, à partir de ` : `counts of ${loja.meta.unidade} by ${config.regiaoSingular} and segment, from `}
                  <a href={loja.meta.fonte.url} rel="noopener">{loja.meta.fonte.nome}</a> ({loja.meta.competencia}).
                  {loja.meta.licenca ? ` ${fr ? 'Licence' : 'Licence'}: ${loja.meta.licencaUrl ? <a href={loja.meta.licencaUrl} rel="noopener">{loja.meta.licenca}</a> : loja.meta.licenca}.` : ''}{' '}
                  <Link href={metodologia}>{fr ? 'Comment nous calculons' : 'How we calculate'}</Link>.
                </p>
              )}
              <p>
                <a href="https://filtraai.com/en">Filtra.AI</a> ·{' '}
                <a href="https://filtraai.com/en/free-review-audit">{fr ? 'Audit gratuit des avis (en anglais)' : 'Free review audit'}</a>
              </p>
              <p>
                {fr ? 'Édition Brésil : ' : 'Brazil edition: '}
                <Link href="/" hrefLang="pt-BR" lang="pt-BR">Índice Filtra.AI</Link>
                {outros.map((o) => (
                  <span key={o.codigo}>
                    {' · '}
                    <Link href={`/${o.codigo}`} hrefLang={o.locale} lang={o.locale}>{o.nomeIndice}</Link>
                  </span>
                ))}
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}

function CtaPais({ loja, campanha, texto }: { loja: LojaPais; campanha: string; texto: string }) {
  const fr = ehFr(loja.config.codigo);
  return (
    <aside className="cta">
      <p>{texto}</p>
      <a
        className="botao"
        href={`https://filtraai.com/en/free-review-audit?utm_source=indice&utm_medium=seo&utm_campaign=${encodeURIComponent(campanha)}`}
      >
        {fr ? 'Audit gratuit des avis (en anglais)' : 'Run a free review audit'}
      </a>
    </aside>
  );
}

function FonteNota({ loja }: { loja: LojaPais }) {
  const fr = ehFr(loja.config.codigo);
  const { meta } = loja;
  return (
    <p className="nota">
      {fr ? 'Source : ' : 'Source: '}
      <a href={meta.fonte.url} rel="noopener">{meta.fonte.nome}</a>, {meta.competencia}
      {meta.licenca ? (
        <>
          {' · '}
          {fr ? 'Licence : ' : 'Licence: '}
          {meta.licencaUrl ? <a href={meta.licencaUrl} rel="noopener">{meta.licenca}</a> : meta.licenca}
        </>
      ) : null}
      {' · '}
      <Link href={caminhoMetodologiaPais(loja.config.codigo)}>{fr ? 'Méthodologie et limites' : 'Methodology and limits'}</Link>.
    </p>
  );
}

// --- Home -------------------------------------------------------------------

export function metadataPaisHome(codigo: CodigoPaisGenerico): Metadata {
  const loja = lojaPais(codigo);
  if (!loja) return { robots: { index: false } };
  const f = fmt(loja);
  const fr = ehFr(codigo);
  const { config, meta, resumo } = loja;
  const titulo = ate(
    60,
    fr
      ? `${config.nomeIndice} : ${meta.unidade} par ${config.regiaoSingular} et segment`
      : `${config.nomeIndice}: ${meta.unidade} by ${config.regiaoSingular} and segment`,
    config.nomeIndice,
  );
  const descricao = corta(
    fr
      ? `${f.n(resumo.total)} ${meta.unidade} dans ${f.n(resumo.regioes)} ${config.regiaoPlural} et ${resumo.porSegmento.length} segments en ${config.nomePais} (${f.competencia()}), à partir de ${meta.fonte.nome}.`
      : `${f.n(resumo.total)} ${meta.unidade} across ${f.n(resumo.regioes)} ${config.regiaoPlural} and ${resumo.porSegmento.length} segments in ${config.nomePais} (${f.competencia()}), from ${meta.fonte.nome}.`,
    158,
  );
  return metaBase(loja, `/${codigo}`, titulo, descricao, 'website');
}

export function PaisHome({ codigo }: { codigo: CodigoPaisGenerico }) {
  const loja = lojaPais(codigo);
  if (!loja) notFound();
  const f = fmt(loja);
  const fr = ehFr(codigo);
  const { config, meta, resumo } = loja;
  return (
    <>
      <JsonLd
        data={datasetDoRecortePais({
          url: urlAbsoluta(`/${codigo}`),
          name: config.nomeIndice,
          description: tecnica(loja),
          espacial: config.nomePais,
          locale: config.locale,
          meta,
          tecnica: tecnica(loja),
          variaveis: [
            { nome: fr ? 'Total publié' : 'Published total', valor: resumo.total, unidade: meta.unidade },
            { nome: fr ? `${config.regiaoPlural} publiés` : `Published ${config.regiaoPlural}`, valor: resumo.regioes, unidade: config.regiaoPlural },
            { nome: fr ? 'Segments suivis' : 'Segments tracked', valor: resumo.porSegmento.length },
          ],
        })}
      />
      <Migalhas indice caminhoAtual={`/${codigo}`} rotulo={fr ? 'Vous êtes ici' : 'You are here'} itens={[{ nome: config.nomeIndice }]} />
      <h1>
        {fr
          ? `${config.nomeIndice} : combien de ${meta.unidade} par ${config.regiaoSingular} et segment ?`
          : `${config.nomeIndice}: how many ${meta.unidade} by ${config.regiaoSingular} and segment?`}
      </h1>
      <p className="lead">
        {fr
          ? `Comptages de ${meta.unidade} dans ${resumo.porSegmento.length} segments et ${f.n(resumo.regioes)} ${config.regiaoPlural} de ${config.nomePais}, à partir de ${meta.fonte.nome} (${f.competencia()}) : ${f.n(resumo.total)} au total dans les cellules publiées. Chiffres agrégés uniquement, sans noms d'entreprises. `
          : `Counts of ${meta.unidade} in ${resumo.porSegmento.length} segments across ${f.n(resumo.regioes)} ${config.regiaoPlural} of ${config.nomePais}, from ${meta.fonte.nome} (${f.competencia()}): ${f.n(resumo.total)} in published cells. Aggregated numbers only, no company names. `}
        <Link href={caminhoMetodologiaPais(codigo)}>{fr ? 'Voir la méthodologie' : 'See how we calculate'}</Link>.
      </p>
      <h2>{fr ? `Choisir une ${config.regiaoSingular}` : `Choose a ${config.regiaoSingular}`}</h2>
      <ul className="grade">
        {loja.regioes.map(({ regiao, total, segmentos }) => (
          <li key={regiao.slug}>
            <Link href={`/${codigo}/${regiao.slug}`}>
              {regiao.nome}
              <small>
                {f.n(total)} {meta.unidade} · {segmentos.length} {fr ? 'segments' : 'segments'}
              </small>
            </Link>
          </li>
        ))}
      </ul>
      {resumo.porSegmento.map(({ segmento, total, regioes, media, top }) => (
        <section key={segmento.slug}>
          <h2>
            {fr
              ? `${segmento.nome} : ${f.n(total)} ${meta.unidade} en ${config.nomePais}`
              : `${segmento.nome}: ${f.n(total)} ${meta.unidade} in ${config.nomePais}`}
          </h2>
          <p className="nota">
            {fr
              ? `Moyenne de ${f.media(media)} par ${config.regiaoSingular} publiée (${f.n(regioes)} ${config.regiaoPlural}).`
              : `Mean of ${f.media(media)} per published ${config.regiaoSingular} (${f.n(regioes)} ${config.regiaoPlural}).`}
          </p>
          <ul className="lista">
            {top.slice(0, 5).map(({ regiao, e }) => (
              <li key={regiao.slug}>
                <Link href={`/${codigo}/${regiao.slug}/${segmento.slug}`}>{regiao.nome}</Link>
                <span>{f.n(e)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <CtaPais
        loja={loja}
        campanha={`${codigo}-home`}
        texto={
          fr
            ? 'Les clients comparent les entreprises du même segment à partir de leurs avis Google. Voyez à quoi ressemble la vôtre.'
            : 'Customers compare businesses in the same category by their Google reviews. See how yours looks.'
        }
      />
      <FonteNota loja={loja} />
    </>
  );
}

// --- Metodologia --------------------------------------------------------------

export function metadataPaisMetodologia(codigo: CodigoPaisGenerico): Metadata {
  const loja = lojaPais(codigo);
  if (!loja) return { robots: { index: false } };
  const fr = ehFr(codigo);
  const { config, meta } = loja;
  const titulo = ate(
    60,
    fr ? `Méthodologie — ${config.nomeIndice}` : `${config.nomeIndice} methodology: source and limits`,
    fr ? 'Méthodologie' : 'Methodology',
  );
  const descricao = corta(
    fr
      ? `Comment le ${config.nomeIndice} compte les ${meta.unidade} par ${config.regiaoSingular} et segment à partir de ${meta.fonte.nome}, et ce que les chiffres ne montrent pas.`
      : `How the ${config.nomeIndice} counts ${meta.unidade} by ${config.regiaoSingular} and segment from ${meta.fonte.nome}, and what the numbers do not show.`,
    158,
  );
  return metaBase(loja, caminhoMetodologiaPais(codigo), titulo, descricao, 'article');
}

export function PaisMetodologia({ codigo }: { codigo: CodigoPaisGenerico }) {
  const loja = lojaPais(codigo);
  if (!loja) notFound();
  const f = fmt(loja);
  const fr = ehFr(codigo);
  const { config, meta, resumo } = loja;
  const faq = fr
    ? [
        {
          pergunta: "D'où viennent les chiffres ?",
          resposta: `De ${meta.fonte.nome}, compétence ${meta.competencia}, traités le ${meta.geradoEm.slice(0, 10)}. Filtra.AI agrège uniquement : les cellules ${config.regiaoSingular} × segment publiables sont comptées telles quelles, sans imputation.`,
        },
        {
          pergunta: `Pourquoi certains ${config.regiaoPlural} ou segments sont-ils absents ?`,
          resposta: `Seules les combinaisons avec au moins ${f.n(meta.minimo)} ${meta.unidade} sont publiées. Une absence signifie « sous le seuil ou hors du périmètre de la source », jamais zéro.`,
        },
        {
          pergunta: 'Comment sont calculés part nationale, moyenne et rang ?',
          resposta: `Sur les seules cellules publiées du segment : la part est le comptage de la ${config.regiaoSingular} divisé par le total national publié, la moyenne est ce total divisé par le nombre de ${config.regiaoPlural} publiées, et les égalités partagent le même rang.`,
        },
      ]
    : [
        {
          pergunta: 'Where do the numbers come from?',
          resposta: `From ${meta.fonte.nome}, reference period ${meta.competencia}, processed on ${meta.geradoEm.slice(0, 10)}. Filtra.AI only aggregates: publishable ${config.regiaoSingular} × segment cells are counted as published, with no imputation.`,
        },
        {
          pergunta: `Why are some ${config.regiaoPlural} or segments missing?`,
          resposta: `Only combinations with at least ${f.n(meta.minimo)} ${meta.unidade} are published. A missing page means "below the threshold or outside the source scope", never zero.`,
        },
        {
          pergunta: 'How are national share, mean and rank calculated?',
          resposta: `Over the published cells of the segment only: share is the ${config.regiaoSingular} count divided by the published national total, the mean is that total divided by the number of published ${config.regiaoPlural}, and ties share the same rank.`,
        },
      ];
  return (
    <>
      <JsonLd
        data={datasetDoRecortePais({
          url: urlAbsoluta(caminhoMetodologiaPais(codigo)),
          name: fr ? `Méthodologie — ${config.nomeIndice}` : `${config.nomeIndice} methodology`,
          description: tecnica(loja),
          espacial: config.nomePais,
          locale: config.locale,
          meta,
          tecnica: tecnica(loja),
          variaveis: [
            { nome: fr ? 'Total publié' : 'Published total', valor: resumo.total, unidade: meta.unidade },
            { nome: fr ? 'Seuil de publication' : 'Publication threshold', valor: meta.minimo, unidade: meta.unidade },
          ],
        })}
      />
      <Migalhas
        indice
        caminhoAtual={caminhoMetodologiaPais(codigo)}
        rotulo={fr ? 'Vous êtes ici' : 'You are here'}
        itens={[{ nome: config.nomeIndice, href: `/${codigo}` }, { nome: fr ? 'Méthodologie' : 'Methodology' }]}
      />
      <h1>{fr ? `Méthodologie — ${config.nomeIndice}` : `${config.nomeIndice} methodology`}</h1>
      <p className="lead">
        {fr ? (
          <>
            Le {config.nomeIndice} agrège <a href={meta.fonte.url} rel="noopener">{meta.fonte.nome}</a> en comptages de {meta.unidade} par {config.regiaoSingular} et
            segment. Compétence : {f.competencia()} ({meta.competencia}). Données traitées le {meta.geradoEm.slice(0, 10)}.
          </>
        ) : (
          <>
            The {config.nomeIndice} aggregates <a href={meta.fonte.url} rel="noopener">{meta.fonte.nome}</a> into counts of {meta.unidade} by {config.regiaoSingular}{' '}
            and segment. Reference period: {f.competencia()} ({meta.competencia}). Data processed on {meta.geradoEm.slice(0, 10)}.
          </>
        )}
      </p>
      <h2>{fr ? 'Définitions' : 'Definitions'}</h2>
      <ul>
        <li>
          <strong>{fr ? 'Unité comptée :' : 'Counted unit:'}</strong> {meta.unidade}.
        </li>
        <li>
          <strong>{config.regiaoSingular} :</strong>{' '}
          {fr
            ? `unité géographique publiée par la source (${f.n(resumo.regioes)} ${config.regiaoPlural} avec au moins une cellule publiée).`
            : `geographic unit as published by the source (${f.n(resumo.regioes)} ${config.regiaoPlural} with at least one published cell).`}
        </li>
        <li>
          <strong>{fr ? 'Segment :' : 'Segment:'}</strong>{' '}
          {fr ? "défini par le code d'activité de la source, listé ci-dessous." : 'defined by the source activity code, listed below.'}
        </li>
        <li>
          <strong>{fr ? 'Seuil de publication :' : 'Publication threshold:'}</strong> {f.n(meta.minimo)} {meta.unidade}.
        </li>
      </ul>
      <h2>{fr ? 'Segments et codes' : 'Segments and codes'}</h2>
      <table>
        <thead>
          <tr>
            <th>{fr ? 'Segment' : 'Segment'}</th>
            <th>{fr ? 'Code' : 'Code'}</th>
            <th className="num">{fr ? 'Total publié' : 'Published total'}</th>
          </tr>
        </thead>
        <tbody>
          {meta.segmentos.map((s) => (
            <tr key={s.slug}>
              <td>{s.nome}</td>
              <td>{s.codigo || '—'}</td>
              <td className="num">{f.n(resumo.porSegmento.find((x) => x.segmento.slug === s.slug)?.total ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>{fr ? 'Ce que les chiffres ne montrent pas' : 'What the numbers do not show'}</h2>
      <ul>
        <li>{fr ? 'Ils ne mesurent ni chiffre d’affaires, ni qualité, ni réputation, seulement des comptages.' : 'They do not measure revenue, quality or reputation, only counts.'}</li>
        <li>
          {fr
            ? `Les cellules sous le seuil de ${f.n(meta.minimo)} sont omises : le total national et la moyenne portent sur les cellules publiées, pas sur l’ensemble du pays.`
            : `Cells below the threshold of ${f.n(meta.minimo)} are omitted: the national total and the mean cover published cells, not the whole country.`}
        </li>
        <li>{fr ? 'Une donnée absente n’est jamais traitée comme zéro et aucune valeur n’est imputée.' : 'Missing data is never treated as zero and no value is imputed.'}</li>
      </ul>
      <h2>{fr ? 'Licence et citation' : 'Licence and how to cite'}</h2>
      <p>
        {meta.licenca ? (
          <>
            {fr ? 'Licence : ' : 'Licence: '}
            {meta.licencaUrl ? <a href={meta.licencaUrl} rel="noopener">{meta.licenca}</a> : meta.licenca}.{' '}
          </>
        ) : null}
        {fr
          ? `Citer comme « ${config.nomeIndice}, à partir de ${meta.fonte.nome} (${meta.competencia}). filtraai.com/indice/${codigo} ». Voir aussi `
          : `Cite as "${config.nomeIndice}, based on ${meta.fonte.nome} (${meta.competencia}). filtraai.com/indice/${codigo}". See also `}
        <Link href={`/${codigo}`}>{fr ? "l'accueil de l'indice" : 'the index home'}</Link>.
      </p>
      <Faq titulo={fr ? 'Questions fréquentes' : 'Frequently asked questions'} itens={faq} />
    </>
  );
}

// --- Região -------------------------------------------------------------------

export function metadataPaisRegiao(codigo: CodigoPaisGenerico, regiaoSlug: string): Metadata {
  const loja = lojaPais(codigo);
  const resumoRegiao = loja?.regiaoPorSlug.get(regiaoSlug);
  if (!loja || !resumoRegiao) return { robots: { index: false } };
  const f = fmt(loja);
  const fr = ehFr(codigo);
  const { config, meta } = loja;
  const titulo = ate(
    60,
    fr
      ? `${meta.unidade} par segment à ${resumoRegiao.regiao.nome}`
      : `${meta.unidade} by segment in ${resumoRegiao.regiao.nome}`,
    resumoRegiao.regiao.nome,
  );
  const descricao = corta(
    fr
      ? `${f.n(resumoRegiao.total)} ${meta.unidade} dans ${resumoRegiao.segmentos.length} segments à ${resumoRegiao.regiao.nome}, ${config.nomePais} (${meta.fonte.nome}, ${meta.competencia}). Comptages, part nationale et rang.`
      : `${f.n(resumoRegiao.total)} ${meta.unidade} in ${resumoRegiao.segmentos.length} segments in ${resumoRegiao.regiao.nome}, ${config.nomePais} (${meta.fonte.nome}, ${meta.competencia}). Counts, national share and rank.`,
    158,
  );
  return metaBase(loja, `/${codigo}/${regiaoSlug}`, titulo, descricao, 'article');
}

export function PaisRegiao({ codigo, regiaoSlug }: { codigo: CodigoPaisGenerico; regiaoSlug: string }) {
  const loja = lojaPais(codigo);
  const resumoRegiao = loja?.regiaoPorSlug.get(regiaoSlug);
  if (!loja || !resumoRegiao) notFound();
  const f = fmt(loja);
  const fr = ehFr(codigo);
  const { config, meta, resumo } = loja;
  const { regiao, total, segmentos } = resumoRegiao;
  const maior = segmentos[0];
  const faq = fr
    ? [
        {
          pergunta: `Quel segment compte le plus de ${meta.unidade} à ${regiao.nome} ?`,
          resposta: `Parmi les ${segmentos.length} segments publiés, ${maior.segmento.nome} arrive en tête à ${regiao.nome} avec ${f.n(maior.reg.e)} ${meta.unidade} (${f.pct(maior.reg.e, maior.totalNacional)} du total national publié du segment), selon ${meta.fonte.nome} (${meta.competencia}).`,
        },
        {
          pergunta: `Combien de ${meta.unidade} y a-t-il à ${regiao.nome} dans ces segments ?`,
          resposta: `${f.n(total)}, en additionnant les ${segmentos.length} segments publiés, soit ${f.pct(total, resumo.total)} du total publié en ${config.nomePais}. Ce n'est pas le total de toutes les entreprises de la ${config.regiaoSingular}.`,
        },
      ]
    : [
        {
          pergunta: `Which segment has the most ${meta.unidade} in ${regiao.nome}?`,
          resposta: `Among the ${segmentos.length} published segments, ${maior.segmento.nome} leads in ${regiao.nome} with ${f.n(maior.reg.e)} ${meta.unidade} (${f.pct(maior.reg.e, maior.totalNacional)} of the segment's published national total), according to ${meta.fonte.nome} (${meta.competencia}).`,
        },
        {
          pergunta: `How many ${meta.unidade} are there in ${regiao.nome} across these segments?`,
          resposta: `${f.n(total)}, adding up the ${segmentos.length} published segments, or ${f.pct(total, resumo.total)} of the published total in ${config.nomePais}. This is not the total number of businesses in the ${config.regiaoSingular}.`,
        },
      ];
  return (
    <>
      <JsonLd
        data={datasetDoRecortePais({
          url: urlAbsoluta(`/${codigo}/${regiaoSlug}`),
          name: fr ? `${meta.unidade} par segment à ${regiao.nome}` : `${meta.unidade} by segment in ${regiao.nome}`,
          description: tecnica(loja),
          espacial: `${regiao.nome}, ${config.nomePais}`,
          locale: config.locale,
          meta,
          tecnica: tecnica(loja),
          variaveis: [
            { nome: fr ? 'Total publié' : 'Published total', valor: total, unidade: meta.unidade },
            { nome: fr ? 'Segments publiés' : 'Published segments', valor: segmentos.length },
          ],
        })}
      />
      <Migalhas
        indice
        caminhoAtual={`/${codigo}/${regiaoSlug}`}
        rotulo={fr ? 'Vous êtes ici' : 'You are here'}
        itens={[{ nome: config.nomeIndice, href: `/${codigo}` }, { nome: regiao.nome }]}
      />
      <h1>{fr ? `${meta.unidade} par segment à ${regiao.nome}` : `${meta.unidade} by segment in ${regiao.nome}`}</h1>
      <p className="lead">
        {fr
          ? `${regiao.nome} compte ${f.n(total)} ${meta.unidade} dans les ${segmentos.length} segments publiés du ${config.nomeIndice}, soit ${f.pct(total, resumo.total)} du total publié en ${config.nomePais} (${meta.fonte.nome}, ${f.competencia()}). Le plus grand segment est ${maior.segmento.nome}, avec ${f.n(maior.reg.e)}.`
          : `${regiao.nome} has ${f.n(total)} ${meta.unidade} in the ${segmentos.length} published segments of the ${config.nomeIndice}, or ${f.pct(total, resumo.total)} of the published total in ${config.nomePais} (${meta.fonte.nome}, ${f.competencia()}). The largest segment is ${maior.segmento.nome}, with ${f.n(maior.reg.e)}.`}
      </p>
      <p className="nota">
        {fr ? (
          <>
            Partie du <Link href={`/${codigo}`}>{config.nomeIndice}</Link> ; voir la{' '}
            <Link href={caminhoMetodologiaPais(codigo)}>méthodologie</Link>.
          </>
        ) : (
          <>
            Part of the <Link href={`/${codigo}`}>{config.nomeIndice}</Link>; see the{' '}
            <Link href={caminhoMetodologiaPais(codigo)}>methodology</Link>.
          </>
        )}
      </p>
      <table>
        <thead>
          <tr>
            <th>{fr ? 'Segment' : 'Segment'}</th>
            <th className="num">{meta.unidade}</th>
            <th className="num">{fr ? 'Part nationale' : 'National share'}</th>
            <th className="num">{fr ? 'Rang' : 'Rank'}</th>
            <th className="num">{fr ? `Moyenne par ${config.regiaoSingular}` : `Mean per ${config.regiaoSingular}`}</th>
          </tr>
        </thead>
        <tbody>
          {segmentos.map((c) => (
            <tr key={c.segmento.slug}>
              <td>
                <Link href={`/${codigo}/${regiaoSlug}/${c.segmento.slug}`}>{c.segmento.nome}</Link>
              </td>
              <td className="num">{f.n(c.reg.e)}</td>
              <td className="num">{f.pct(c.reg.e, c.totalNacional)}</td>
              <td className="num">
                {f.ord(c.rank)} / {f.n(c.regioesNoSegmento)}
              </td>
              <td className="num">{f.media(c.media)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <CtaPais
        loja={loja}
        campanha={`${codigo}-${regiaoSlug}`}
        texto={
          fr
            ? `Les clients à ${regiao.nome} comparent les entreprises à partir de leurs avis Google. Voyez à quoi ressemble la vôtre.`
            : `Customers in ${regiao.nome} compare businesses by their Google reviews. See how yours looks.`
        }
      />
      <Faq titulo={fr ? 'Questions fréquentes' : 'Frequently asked questions'} itens={faq} />
      <FonteNota loja={loja} />
    </>
  );
}

// --- Célula região × segmento ---------------------------------------------------

function TabelaSerie({
  loja,
  titulo,
  serie,
  rotuloColuna,
}: {
  loja: LojaPais;
  titulo: string;
  serie: SeriePais[];
  rotuloColuna: string;
}) {
  if (!serie.length) return null;
  const f = fmt(loja);
  const fr = ehFr(loja.config.codigo);
  const soma = serie.reduce((t, s) => t + s.valor, 0);
  return (
    <>
      <h2>{titulo}</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">{rotuloColuna}</th>
            <th scope="col" className="num">{loja.meta.unidade}</th>
            <th scope="col" className="num">{fr ? 'Part' : 'Share'}</th>
          </tr>
        </thead>
        <tbody>
          {serie.map((s) => (
            <tr key={s.rotulo}>
              <th scope="row">{s.rotulo}</th>
              <td className="num">{f.n(s.valor)}</td>
              <td className="num">{soma > 0 ? f.pct(s.valor, soma) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="nota">
        {fr
          ? `Parts calculées sur la somme de cette répartition (${f.n(soma)}), qui peut différer du total de la cellule.`
          : `Shares use the sum of this breakdown (${f.n(soma)}) as the denominator, which may differ from the cell total.`}
      </p>
    </>
  );
}

export function metadataPaisCelula(codigo: CodigoPaisGenerico, regiaoSlug: string, segmentoSlug: string): Metadata {
  const loja = lojaPais(codigo);
  const pagina = loja?.paginaPorChave.get(`${regiaoSlug}/${segmentoSlug}`);
  if (!loja || !pagina) return { robots: { index: false } };
  const f = fmt(loja);
  const fr = ehFr(codigo);
  const { config, meta } = loja;
  const titulo = ate(
    60,
    fr
      ? `${pagina.segmento.nome} à ${pagina.regiao.nome} : combien de ${meta.unidade} ?`
      : `${pagina.segmento.nome} in ${pagina.regiao.nome}: how many ${meta.unidade}?`,
    `${pagina.segmento.nome} — ${pagina.regiao.nome}`,
  );
  const descricao = corta(
    fr
      ? `${pagina.regiao.nome} compte ${f.n(pagina.reg.e)} ${meta.unidade} en ${pagina.segmento.nome} (${meta.fonte.nome}, ${meta.competencia}) : ${f.pct(pagina.reg.e, pagina.totalNacional)} du total national publié, rang ${f.ord(pagina.rank)} sur ${f.n(pagina.regioesNoSegmento)}.`
      : `${pagina.regiao.nome} has ${f.n(pagina.reg.e)} ${meta.unidade} in ${pagina.segmento.nome} (${meta.fonte.nome}, ${meta.competencia}): ${f.pct(pagina.reg.e, pagina.totalNacional)} of the published national total, ranked ${f.ord(pagina.rank)} of ${f.n(pagina.regioesNoSegmento)} in ${config.nomePais}.`,
    158,
  );
  return metaBase(loja, `/${codigo}/${regiaoSlug}/${segmentoSlug}`, titulo, descricao, 'article');
}

export function PaisCelula({
  codigo,
  regiaoSlug,
  segmentoSlug,
}: {
  codigo: CodigoPaisGenerico;
  regiaoSlug: string;
  segmentoSlug: string;
}) {
  const loja = lojaPais(codigo);
  const pagina = loja?.paginaPorChave.get(`${regiaoSlug}/${segmentoSlug}`);
  if (!loja || !pagina) notFound();
  const f = fmt(loja);
  const fr = ehFr(codigo);
  const { config, meta } = loja;
  const { regiao, segmento, reg } = pagina;
  const caminho = `/${codigo}/${regiaoSlug}/${segmentoSlug}`;
  const ecartMedia = pagina.media > 0 ? reg.e / pagina.media : 0;
  const comparacaoMedia = fr
    ? `La moyenne par ${config.regiaoSingular} publiée est de ${f.media(pagina.media)} : ${regiao.nome} est à ${f.media(ecartMedia)} fois cette moyenne.`
    : `The mean per published ${config.regiaoSingular} is ${f.media(pagina.media)}: ${regiao.nome} sits at ${f.media(ecartMedia)} times that mean.`;
  const faq = fr
    ? [
        {
          pergunta: `Combien de ${meta.unidade} en ${segmento.nome} y a-t-il à ${regiao.nome} ?`,
          resposta: `${f.n(reg.e)} ${meta.unidade} (${f.competencia()}), selon ${meta.fonte.nome}. Seules les cellules d'au moins ${f.n(meta.minimo)} sont publiées.`,
        },
        {
          pergunta: `Comment ${regiao.nome} se compare-t-elle aux autres ${config.regiaoPlural} ?`,
          resposta: `${regiao.nome} est au rang ${f.ord(pagina.rank)} sur ${f.n(pagina.regioesNoSegmento)} ${config.regiaoPlural} publiées pour ${segmento.nome}, avec ${f.pct(reg.e, pagina.totalNacional)} du total national publié (${f.n(pagina.totalNacional)}). ${comparacaoMedia}`,
        },
        ...(reg.anos.length
          ? [
              {
                pergunta: `Quelles sont les années d'ouverture en ${segmento.nome} à ${regiao.nome} ?`,
                resposta: `La répartition par année d'ouverture publiée par la source est détaillée dans le tableau ci-dessus ; l'année la plus représentée est ${[...reg.anos].sort((a, b) => b.valor - a.valor)[0].rotulo}.`,
              },
            ]
          : []),
      ]
    : [
        {
          pergunta: `How many ${meta.unidade} in ${segmento.nome} are there in ${regiao.nome}?`,
          resposta: `${f.n(reg.e)} ${meta.unidade} (${f.competencia()}), according to ${meta.fonte.nome}. Only cells of at least ${f.n(meta.minimo)} are published.`,
        },
        {
          pergunta: `How does ${regiao.nome} compare with other ${config.regiaoPlural}?`,
          resposta: `${regiao.nome} ranks ${f.ord(pagina.rank)} of ${f.n(pagina.regioesNoSegmento)} published ${config.regiaoPlural} for ${segmento.nome}, with ${f.pct(reg.e, pagina.totalNacional)} of the published national total (${f.n(pagina.totalNacional)}). ${comparacaoMedia}`,
        },
        ...(reg.anos.length
          ? [
              {
                pergunta: `What are the opening years for ${segmento.nome} in ${regiao.nome}?`,
                resposta: `The opening-year breakdown published by the source is in the table above; the largest year is ${[...reg.anos].sort((a, b) => b.valor - a.valor)[0].rotulo}.`,
              },
            ]
          : []),
      ];
  return (
    <>
      <JsonLd
        data={datasetDoRecortePais({
          url: urlAbsoluta(caminho),
          name: `${segmento.nome} — ${regiao.nome}`,
          description: tecnica(loja),
          espacial: `${regiao.nome}, ${config.nomePais}`,
          locale: config.locale,
          meta,
          tecnica: tecnica(loja),
          variaveis: [
            { nome: meta.unidade, valor: reg.e, unidade: meta.unidade },
            { nome: fr ? 'Total national publié du segment' : 'Published national total for the segment', valor: pagina.totalNacional, unidade: meta.unidade },
            { nome: fr ? 'Rang national' : 'National rank', valor: pagina.rank },
            { nome: fr ? `Moyenne par ${config.regiaoSingular} publié` : `Mean per published ${config.regiaoSingular}`, valor: Math.round(pagina.media * 100) / 100, unidade: meta.unidade },
          ],
        })}
      />
      <Migalhas
        indice
        caminhoAtual={caminho}
        rotulo={fr ? 'Vous êtes ici' : 'You are here'}
        itens={[
          { nome: config.nomeIndice, href: `/${codigo}` },
          { nome: regiao.nome, href: `/${codigo}/${regiaoSlug}` },
          { nome: segmento.nome },
        ]}
      />
      <h1>
        {fr
          ? `${segmento.nome} à ${regiao.nome} : combien de ${meta.unidade} ?`
          : `${segmento.nome} in ${regiao.nome}: how many ${meta.unidade}?`}
      </h1>
      <p className="lead">
        {fr
          ? `${regiao.nome} compte ${f.n(reg.e)} ${meta.unidade} en ${segmento.nome} (${f.competencia()}), selon ${meta.fonte.nome}. Cela représente ${f.pct(reg.e, pagina.totalNacional)} du total national publié du segment (${f.n(pagina.totalNacional)} dans ${f.n(pagina.regioesNoSegmento)} ${config.regiaoPlural}), au rang ${f.ord(pagina.rank)}. ${comparacaoMedia}`
          : `${regiao.nome} has ${f.n(reg.e)} ${meta.unidade} in ${segmento.nome} (${f.competencia()}), according to ${meta.fonte.nome}. That is ${f.pct(reg.e, pagina.totalNacional)} of the segment's published national total (${f.n(pagina.totalNacional)} across ${f.n(pagina.regioesNoSegmento)} ${config.regiaoPlural}), ranked ${f.ord(pagina.rank)}. ${comparacaoMedia}`}
      </p>
      <div className="cards">
        <div className="card">
          <strong>{f.n(reg.e)}</strong>
          <small>{meta.unidade}</small>
        </div>
        <div className="card">
          <strong>{f.pct(reg.e, pagina.totalNacional)}</strong>
          <small>{fr ? 'du total national publié' : 'of the published national total'}</small>
        </div>
        <div className="card">
          <strong>{f.ord(pagina.rank)}</strong>
          <small>
            {fr ? `sur ${f.n(pagina.regioesNoSegmento)} ${config.regiaoPlural}` : `of ${f.n(pagina.regioesNoSegmento)} ${config.regiaoPlural}`}
          </small>
        </div>
        <div className="card">
          <strong>{f.media(pagina.media)}</strong>
          <small>{fr ? `moyenne par ${config.regiaoSingular} publiée` : `mean per published ${config.regiaoSingular}`}</small>
        </div>
      </div>

      <TabelaSerie
        loja={loja}
        titulo={fr ? "Années d'ouverture" : 'Opening years'}
        serie={reg.anos}
        rotuloColuna={fr ? "Année d'ouverture" : 'Opening year'}
      />
      <TabelaSerie
        loja={loja}
        titulo={fr ? "Répartition par tranche d'effectifs" : 'Breakdown by band'}
        serie={reg.faixas}
        rotuloColuna={fr ? "Tranche d'effectifs" : 'Band'}
      />
      <TabelaSerie
        loja={loja}
        titulo={fr ? 'Principales communes' : 'Top components'}
        serie={reg.top}
        rotuloColuna={fr ? 'Commune' : 'Component'}
      />

      <h2>{fr ? `La place de ${regiao.nome} en ${config.nomePais}` : `Where ${regiao.nome} fits in ${config.nomePais}`}</h2>
      <p>
        {fr
          ? `${config.nomePais} totalise ${f.n(pagina.totalNacional)} ${meta.unidade} en ${segmento.nome} dans les ${f.n(pagina.regioesNoSegmento)} ${config.regiaoPlural} publiées ; ${regiao.nome} en concentre ${f.pct(reg.e, pagina.totalNacional)}.`
          : `${config.nomePais} totals ${f.n(pagina.totalNacional)} ${meta.unidade} in ${segmento.nome} across the ${f.n(pagina.regioesNoSegmento)} published ${config.regiaoPlural}; ${regiao.nome} holds ${f.pct(reg.e, pagina.totalNacional)} of them.`}
      </p>
      <p className="nota">
        {fr ? (
          <>
            Voir la <Link href={`/${codigo}/${regiaoSlug}`}>{config.regiaoSingular} {regiao.nome}</Link>, le{' '}
            <Link href={`/${codigo}`}>{config.nomeIndice}</Link> ou la{' '}
            <Link href={caminhoMetodologiaPais(codigo)}>méthodologie</Link>.
          </>
        ) : (
          <>
            See the <Link href={`/${codigo}/${regiaoSlug}`}>{regiao.nome} hub</Link>, the{' '}
            <Link href={`/${codigo}`}>{config.nomeIndice}</Link> or the{' '}
            <Link href={caminhoMetodologiaPais(codigo)}>methodology</Link>.
          </>
        )}
      </p>
      {pagina.topRegioes.length ? (
        <>
          <h3>{fr ? `Autres ${config.regiaoPlural} en ${segmento.nome}` : `Other ${config.regiaoPlural} in ${segmento.nome}`}</h3>
          <ul className="lista">
            {pagina.topRegioes.filter(({ e }) => e >= 50).slice(0, 6).map(({ regiao: outra, e }) => (
              <li key={outra.slug}>
                <Link href={`/${codigo}/${outra.slug}/${segmentoSlug}`}>{segmento.nome} — {outra.nome}</Link>
                <span>{f.n(e)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {pagina.outros.length ? (
        <>
          <h3>{fr ? `Autres segments à ${regiao.nome}` : `Other segments in ${regiao.nome}`}</h3>
          <ul className="lista">
            {pagina.outros.filter((c) => c.reg.e >= 50).slice(0, 6).map((c) => (
              <li key={c.segmento.slug}>
                <Link href={`/${codigo}/${regiaoSlug}/${c.segmento.slug}`}>{c.segmento.nome} — {regiao.nome}</Link>
                <span>{f.n(c.reg.e)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <CtaPais
        loja={loja}
        campanha={`${codigo}-${regiaoSlug}-${segmentoSlug}`}
        texto={
          fr
            ? `Les clients choisissent en ${segmento.nome} à ${regiao.nome} en comparant les notes et avis Google. Voyez à quoi ressemble votre entreprise.`
            : `Customers choose ${segmento.nome} in ${regiao.nome} by comparing Google ratings and reviews. See how your business looks.`
        }
      />
      <Faq titulo={fr ? 'Questions fréquentes' : 'Frequently asked questions'} itens={faq} />
      <FonteNota loja={loja} />
      {segmento.codigo ? (
        <p className="nota">
          {fr ? 'Code du segment : ' : 'Segment code: '}
          {segmento.codigo}.
        </p>
      ) : null}
    </>
  );
}
