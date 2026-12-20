import Link from 'next/link';
import type { ReactNode } from 'react';
import { ehCaminhoPodado } from '@/lib/poda';

/**
 * Link interno que vira texto puro quando o destino está podado (lib/poda).
 * Hub mantido nunca deve apontar para folha 410; o dado continua na tabela,
 * só some a âncora. Com os lotes 2 e 3 desligados, comporta-se como um Link comum.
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
  if (ehCaminhoPodado(href)) return <span className={className}>{children}</span>;
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
