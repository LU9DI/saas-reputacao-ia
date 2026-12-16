import { serializeJsonLd } from './lib/safeJsonLd';
import type { Metadata } from 'next';
import PreviewLanding from './preview/page';

export const metadata: Metadata = {
  title: 'Filtra.AI | Atendimento no WhatsApp e avaliações no Google',
  description:
    'O Filtra Dot atende seus clientes no WhatsApp oficial, resolve pendências; o convite para avaliar no Google é neutro, por QR Code ou link. Teste 7 dias grátis, sem cartão.',
  alternates: {
    canonical: 'https://filtraai.com/',
    languages: {
      'pt-BR': 'https://filtraai.com/',
      en: 'https://filtraai.com/en',
      es: 'https://filtraai.com/es',
      'x-default': 'https://filtraai.com/',
    },
  },
  openGraph: {
    type: 'website',
    url: 'https://filtraai.com/',
    title: 'Filtra.AI | Atendimento no WhatsApp e avaliações no Google',
    siteName: 'Filtra.AI',
    description:
      'Atendente de IA no WhatsApp oficial: responde e resolve pendências; convite neutro ao Google, igual para todos, por QR Code ou link.',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Filtra.AI — Gestão de avaliações Google' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Filtra.AI | Atendimento no WhatsApp e avaliações no Google',
    description:
      'O Dot resolve pendências dos seus clientes no WhatsApp e você acompanha tudo em um painel simples. Teste 7 dias grátis, sem cartão.',
    images: ['/og-image.png'],
  },
};

export default function Home() {
  const homepageSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': 'https://filtraai.com/#webpage',
    url: 'https://filtraai.com/',
    name: 'Filtra.AI | Atendimento no WhatsApp e avaliações no Google',
    description:
      'Organize o feedback e as avaliações que sua empresa coleta por link ou QR Code, identifique padrões com IA e apoie a gestão da reputação online. Não monitora nem importa avaliações públicas do Google automaticamente.',
    isPartOf: { '@id': 'https://filtraai.com/#website' },
    about: { '@id': 'https://filtraai.com/#organization' },
    mainEntity: { '@id': 'https://filtraai.com/#software' },
    inLanguage: 'pt-BR',
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(homepageSchema) }}
      />
      <PreviewLanding />
    </>
  );
}
