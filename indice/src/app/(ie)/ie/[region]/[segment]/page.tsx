import type { Metadata } from 'next';
import { paramsCelulaPais } from '@/lib/export-params';
import { PaisCelula, metadataPaisCelula } from '@/components/PaisPaginas';

type Props = { params: Promise<{ region: string; segment: string }> };
export const revalidate = 86400;
export async function generateStaticParams() {
  return paramsCelulaPais('ie');
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { region, segment } = await params;
  return metadataPaisCelula('ie', region, segment);
}
export default async function Page({ params }: Props) {
  const { region, segment } = await params;
  return <PaisCelula codigo="ie" regiaoSlug={region} segmentoSlug={segment} />;
}
