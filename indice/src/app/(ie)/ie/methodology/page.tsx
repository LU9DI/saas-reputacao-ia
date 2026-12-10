import type { Metadata } from 'next';
import { PaisMetodologia, metadataPaisMetodologia } from '@/components/PaisPaginas';

export const revalidate = 86400;
export function generateMetadata(): Metadata {
  return metadataPaisMetodologia('ie');
}
export default function Page() {
  return <PaisMetodologia codigo="ie" />;
}
