import type { Metadata } from 'next';
import { PaisHome, metadataPaisHome } from '@/components/PaisPaginas';

export const revalidate = 86400;
export function generateMetadata(): Metadata {
  return metadataPaisHome('fr');
}
export default function Page() {
  return <PaisHome codigo="fr" />;
}
