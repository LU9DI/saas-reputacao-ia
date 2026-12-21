import Link from 'next/link';
import { FOUNDER } from '../lib/founder';

function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

// Autor e datas visíveis, batendo com datePublished/dateModified do schema.
export function ArticleByline({
  datePublished,
  dateModified,
}: {
  datePublished: string;
  dateModified: string;
}) {
  return (
    <p className="text-xs text-zinc-500">
      Por{' '}
      <Link href="/sobre" className="text-indigo-400 underline">
        {FOUNDER.name}
      </Link>
      , fundador da Filtra.AI · Publicado em{' '}
      <time dateTime={datePublished}>{formatDate(datePublished)}</time>
      {dateModified !== datePublished ? (
        <>
          {' '}
          · Atualizado em <time dateTime={dateModified}>{formatDate(dateModified)}</time>
        </>
      ) : null}
    </p>
  );
}
