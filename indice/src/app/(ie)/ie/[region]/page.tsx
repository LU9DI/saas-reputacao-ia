import type { Metadata } from 'next';
import { paramsRegiaoPais } from '@/lib/export-params';
import { PaisRegiao, metadataPaisRegiao } from '@/components/PaisPaginas';

type Props = { params: Promise<{ region: string }> };
export const revalidate = 86400;
export async function generateStaticParams() {
  return paramsRegiaoPais('ie');
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { region } = await params;
  return metadataPaisRegiao('ie', region);
}
export default async function Page({ params }: Props) {
  const { region } = await params;
  return <PaisRegiao codigo="ie" regiaoSlug={region} />;
}
