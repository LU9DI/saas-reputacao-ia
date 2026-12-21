import Link from 'next/link';
import type { ReactNode } from 'react';
import { ehCaminhoSeraPodado } from '@/lib/poda';

/**
 * Link interno que vira texto puro quando o destino pertence a qualquer lote
 * da poda (lib/poda), mesmo antes de o lote ativar: hub mantido nunca aponta
 * para URL que vai responder 410. O dado continua na tabela, só some a âncora.
 */
export function LinkSePublicado({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  if (ehCaminhoSeraPodado(href)) return <span className={className}>{children}</span>;
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
