import Link from 'next/link';
import { ATENDENTE_WHATSAPP, GESTAO_REPUTACAO, verticalDoSegmento, verticaisDosSegmentos } from '@/lib/verticais';

/**
 * Bloco discreto nos hubs BR do Índice ligando à vertical comercial do
 * segmento e à página do atendente no WhatsApp. Linguagem simples, sem
 * promessa de resultado: o Índice conta estabelecimentos e não mede
 * reputação (ver /metodologia).
 */
export function VerticalDoSegmento({ segmento }: { segmento: string }) {
  const vertical = verticalDoSegmento(segmento) ?? {
    destino: GESTAO_REPUTACAO,
    rotulo: 'Gestão de reputação online na Filtra.AI',
    segmento: 'negócio',
  };
  return (
    <aside className="cta">
      <h2>Tem um {vertical.segmento}?</h2>
      <p>
        O Filtra Dot é um atendente de IA no WhatsApp oficial da sua empresa: responde o cliente,
        ajuda a resolver pendências e, no fim, todo cliente recebe o mesmo convite para avaliar
        no Google.
      </p>
      <p>
        <a href={`https://filtraai.com${vertical.destino}`}>{vertical.rotulo}</a>
        {vertical.destino !== ATENDENTE_WHATSAPP && (
          <>
            {' · '}
            <a href={`https://filtraai.com${ATENDENTE_WHATSAPP}`}>Como funciona o atendente no WhatsApp</a>
          </>
        )}
      </p>
      <p className="nota">
        Este Índice conta estabelecimentos com CNPJ ativo; ele não mede reputação nem qualidade do
        atendimento. <Link href="/metodologia">Metodologia e limites</Link>.
      </p>
    </aside>
  );
}

/** Versão do hub de município: um link por vertical presente, sem repetir. */
export function VerticaisDoMunicipio({ segmentos }: { segmentos: string[] }) {
  const verticais = verticaisDosSegmentos(segmentos);
  if (verticais.length === 0) return null;
  return (
    <aside className="cta">
      <h2>Tem um negócio na cidade?</h2>
      <p>
        O Filtra Dot é um atendente de IA no WhatsApp oficial da sua empresa: responde o cliente,
        ajuda a resolver pendências e, no fim, todo cliente recebe o mesmo convite para avaliar
        no Google. Veja como funciona para o seu segmento:
      </p>
      <ul className="lista">
        {verticais.map((vertical) => (
          <li key={vertical.destino}>
            <a href={`https://filtraai.com${vertical.destino}`}>{vertical.rotulo}</a>
          </li>
        ))}
        {!verticais.some((vertical) => vertical.destino === ATENDENTE_WHATSAPP) && (
          <li>
            <a href={`https://filtraai.com${ATENDENTE_WHATSAPP}`}>Como funciona o atendente no WhatsApp</a>
          </li>
        )}
      </ul>
      <p className="nota">
        Este Índice conta estabelecimentos com CNPJ ativo; ele não mede reputação nem qualidade do
        atendimento. <Link href="/metodologia">Metodologia e limites</Link>.
      </p>
    </aside>
  );
}
