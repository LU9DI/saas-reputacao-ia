import type { Metadata } from 'next';
import { OG_IMAGE_META } from '../lib/socialMetadata';

export const metadata: Metadata = {
  title: 'Exclusão de dados',
  description:
    'Instruções para solicitar a exclusão de dados pessoais tratados pela Filtra.AI, incluindo dados relacionados ao WhatsApp.',
  alternates: { canonical: '/exclusao-de-dados' },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'article',
    title: 'Exclusão de dados | Filtra.AI',
    description: 'Como solicitar a exclusão de dados pessoais tratados pela Filtra.AI.',
    url: '/exclusao-de-dados',
    siteName: 'Filtra.AI',
    images: [OG_IMAGE_META],
  },
};

export default function ExclusaoDeDadosLayout({ children }: { children: React.ReactNode }) {
  return children;
}
