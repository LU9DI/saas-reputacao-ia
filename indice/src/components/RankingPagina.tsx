import Link from 'next/link';
import { getMeta, getSegmentos, MIN_MUNICIPIOS_RANKING_UF, minimo, rankingDoSegmento, type LinhaRanking } from '@/lib/data';
import { n, ord, pct } from '@/lib/format';
import { JsonLd, datasetDoRecorte, urlAbsoluta } from '@/lib/seo';
import { LIMITE_RANKING, type ModeloRanking } from '@/lib/ranking-textos';
import { ufsComRankingsDoSegmento } from '@/lib/rankings';
import { UFS } from '@/lib/ufs';
import { Citacao } from './Citacao';
import { Cta } from './Cta';
import { Faq } from './Faq';
import { FonteDados } from './FonteDados';
import { Migalhas } from './Migalhas';
import { LinkSePublicado } from './LinkSePublicado';
import { ehCaminhoPodado } from '@/lib/poda';

const href = (l: LinhaRanking, seg: string) => `/${l.mun.uf.toLowerCase()}/${l.mun.slug}/${seg}`;

export function RankingPagina({ m, caminho }: { m: ModeloRanking; caminho: string }) {
  const { seg, uf } = m;
  const meta = getMeta();
  const outros = getSegmentos().filter((s) => s.slug !== seg.slug);
  const dataset = datasetDoRecorte({
    url: urlAbsoluta(caminho),
    name: m.titulo,
    description: m.descricao,
    espacial: uf ? UFS[uf] : 'Brasil',
    meta,
    variaveis: [
      { nome: `Estabelecimentos ativos ${m.escopo}`, valor: m.totalEscopo, unidade: 'estabelecimentos' },
      { nome: 'Municípios no ranking', valor: m.totalMunicipios, unidade: 'municípios' },
    ],
  });
  return (
    <>
      <JsonLd data={dataset} />
      <Migalhas
        indice
        caminhoAtual={caminho}
        itens={[
          { nome: 'Índice', href: '/' },
          ...(uf ? [{ nome: UFS[uf], href: `/${uf.toLowerCase()}` }] : []),
          { nome: `Ranking de ${seg.curto}` },
        ]}
      />
      <span className="pilula">Competência {m.comp}</span>
      <h1>{m.titulo}</h1>
      <p className="lead">{m.lead}</p>
      <Cta
        compacto
        campanha={`ranking-topo-${seg.slug}${uf ? `-${uf.toLowerCase()}` : ''}`}
        texto={`São ${n(m.totalEscopo)} estabelecimentos de ${seg.curto} ${m.escopo}. Veja como o cliente enxerga a reputação do seu.`}
      />

      <h2>Mais estabelecimentos ativos {m.escopo}</h2>
      <ol className="podio">
        {m.porAtivos.slice(0, 3).map((l) => (
          <li key={`${l.mun.uf}/${l.mun.slug}`}>
            <span className="pos">{ord(l.pos)}</span>
            <LinkSePublicado className="cidade" href={href(l, seg.slug)}>{l.mun.nome}<small>{l.mun.uf}</small></LinkSePublicado>
            <span className="valor">{n(l.a)}</span>
            <span className="detalhe">estabelecimentos ativos · {pct(l.a, m.totalEscopo)} do segmento</span>
          </li>
        ))}
      </ol>

      <ol className="rank-barras" aria-label={`Dez primeiros municípios ${m.escopo}`}>
        {m.porAtivos.slice(0, 10).map((l) => (
          <li key={`${l.mun.uf}/${l.mun.slug}`}>
            <LinkSePublicado href={href(l, seg.slug)}>{l.mun.nome}{uf ? '' : <small> {l.mun.uf}</small>}</LinkSePublicado>
            <span className="trilho" aria-hidden="true"><i style={{ width: `${Math.max(2, (l.a / m.porAtivos[0].a) * 100)}%` }} /></span>
            <b>{n(l.a)}</b>
          </li>
        ))}
      </ol>

      <h2>Lista completa</h2>
      <div className="tabela">
      <table>
        <caption>
          {m.porAtivos.length < m.totalMunicipios ? `Os ${n(LIMITE_RANKING)} primeiros de ${n(m.totalMunicipios)} municípios` : `${n(m.totalMunicipios)} municípios`}{' '}
          com pelo menos {n(minimo())} estabelecimentos ativos de {seg.curto}, competência {m.comp}. A parcela usa como denominador todos os ativos do segmento {m.escopo} na base.
        </caption>
        <thead>
          <tr>
            <th scope="col">Posição</th>
            <th scope="col">Município</th>
            <th scope="col" className="num">Ativos<small>unidades</small></th>
            <th scope="col" className="num">Parcela<small>% do segmento {m.escopo}</small></th>
          </tr>
        </thead>
        <tbody>
          {m.porAtivos.map((l) => (
            <tr key={`${l.mun.uf}/${l.mun.slug}`}>
              <td>{ord(l.pos)}</td>
              <th scope="row"><LinkSePublicado href={href(l, seg.slug)}>{l.mun.nome}</LinkSePublicado>{uf ? '' : <small> {l.mun.uf}</small>}</th>
              <td className="num">{n(l.a)}</td>
              <td className="num">{pct(l.a, m.totalEscopo)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>

      <p>
        Este ranking é por estoque de estabelecimentos ativos.
        {!ehCaminhoPodado('/rankings/aberturas') && <> Para eventos de abertura por ano, veja os{' '}
        <Link href="/rankings/aberturas">rankings de aberturas</Link>.</>}
      </p>

      <h2>Navegue pelos hubs</h2>
      <ul className="lista">
        {uf ? (
          <li>
            <Link href={`/${uf.toLowerCase()}`}>Todos os municípios de {UFS[uf]} no Índice</Link>
            <span>hub estadual</span>
          </li>
        ) : null}
        {m.porAtivos
          .filter((l) => !ehCaminhoPodado(`/${l.mun.uf.toLowerCase()}/${l.mun.slug}`))
          .slice(0, 3)
          .map((l) => (
            <li key={`hub-${l.mun.uf}/${l.mun.slug}`}>
              <Link href={`/${l.mun.uf.toLowerCase()}/${l.mun.slug}`}>{l.mun.nome}</Link>
              <span>hub municipal</span>
            </li>
          ))}
      </ul>

      {!uf ? (
        <>
          <h2>Rankings por estado</h2>
          <ul className="lista">
            {ufsComRankingsDoSegmento(seg.slug).filter((sigla) => !ehCaminhoPodado(`/rankings/ativos/${seg.slug}/${sigla.toLowerCase()}`)).map((sigla) => (
              <li key={sigla}>
                <Link href={`/rankings/ativos/${seg.slug}/${sigla.toLowerCase()}`}>{seg.nome} em {UFS[sigla]}</Link>
                <span>ranking do estado</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <h2>Outros rankings</h2>
      <ul className="lista">
        {uf ? (
          <li><Link href={`/rankings/ativos/${seg.slug}`}>{seg.nome} no Brasil</Link><span>ranking nacional</span></li>
        ) : null}
        {outros.map((s) => {
          // Só linka o ranking de UF do segmento alvo que existe (>= 10 municípios na UF).
          const temRankingNaUF = uf ? rankingDoSegmento(s.slug, 'a').filter((l) => l.mun.uf === uf).length >= MIN_MUNICIPIOS_RANKING_UF && !ehCaminhoPodado(`/rankings/ativos/${s.slug}/${uf.toLowerCase()}`) : false;
          if (temRankingNaUF && uf) {
            return (
              <li key={s.slug}>
                <Link href={`/rankings/ativos/${s.slug}/${uf.toLowerCase()}`}>{s.nome} em {UFS[uf]}</Link>
                <span>ranking do estado</span>
              </li>
            );
          }
          return (
            <li key={s.slug}>
              <Link href={`/rankings/ativos/${s.slug}`}>{s.nome}</Link>
              <span>ranking nacional</span>
            </li>
          );
        })}
      </ul>

      <Cta
        campanha={`ranking-${seg.slug}${uf ? `-${uf.toLowerCase()}` : ''}`}
        texto={`Em um mercado com ${n(m.totalEscopo)} estabelecimentos de ${seg.curto}, entender como o cliente percebe o negócio ajuda a priorizar melhorias. Veja como está a reputação do seu negócio.`}
      />
      <Faq itens={m.faq} semJsonLd />
      <FonteDados />
      <Citacao caminho={caminho} titulo={m.titulo} />
    </>
  );
}
