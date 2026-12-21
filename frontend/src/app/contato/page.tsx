import { serializeJsonLd } from '../lib/safeJsonLd';
import type { Metadata } from 'next';
import { SeoLanding } from '../components/SeoLanding';
import { OG_IMAGE_META } from '../lib/socialMetadata';
import { CONTACT_EMAIL, FOUNDER } from '../lib/founder';

const url = 'https://filtraai.com/contato';
const title = 'Contato Filtra.AI: fale com a equipe';
const description =
  'Fale com a Filtra.AI pelo e-mail corporativo para dúvidas sobre a plataforma, planos, suporte e correções de conteúdo. Empresa fundada por Lucas Bessa de Araujo.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: {
    title: `${title} | Filtra.AI`,
    description,
    url,
    type: 'website',
    siteName: 'Filtra.AI',
    locale: 'pt_BR',
    images: [OG_IMAGE_META],
  },
  twitter: { card: 'summary_large_image', title, description, images: [OG_IMAGE_META.url] },
};

const contactPage = {
  '@context': 'https://schema.org',
  '@type': 'ContactPage',
  '@id': `${url}#contact`,
  url,
  name: title,
  inLanguage: 'pt-BR',
  mainEntity: {
    '@type': 'Organization',
    '@id': 'https://filtraai.com/#organization',
    name: 'Filtra.AI',
    url: 'https://filtraai.com',
    email: CONTACT_EMAIL,
    founder: FOUNDER,
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: CONTACT_EMAIL,
      availableLanguage: ['pt-BR'],
    },
  },
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(contactPage) }} />
      <SeoLanding
        h1="Contato Filtra.AI"
        lead="Fale com a equipe pelo e-mail corporativo. Respondemos dúvidas sobre a plataforma, planos, suporte e correções de conteúdo."
        breadcrumbHref="/contato"
        contextLinks={[
          { href: '/sobre', title: 'Sobre a Filtra.AI', description: 'Quem somos, quem fundou e de onde vêm os dados.' },
          { href: '/suporte', title: 'Suporte', description: 'Ajuda com conta, avaliações, relatórios e cobrança.' },
          { href: '/planos', title: 'Planos', description: 'Preços e custo por feedback de cada plano.' },
          { href: '/auditoria-gratuita', title: 'Auditoria gratuita', description: 'Comece com um diagnóstico.' },
        ]}
        sections={[
          {
            heading: 'E-mail corporativo',
            body: (
              <>
                Escreva para{' '}
                <a href={`mailto:${CONTACT_EMAIL}`} className="text-indigo-400 underline">
                  {CONTACT_EMAIL}
                </a>
                . Para suporte, inclua o contexto do problema e, quando possível, a página ou a mensagem de erro.
                Para pedir correção de conteúdo, informe a URL e o que está diferente.
              </>
            ),
          },
          {
            heading: 'Quem responde',
            body: 'A Filtra.AI foi fundada por Lucas Bessa de Araujo. O atendimento é feito por e-mail, sem abordagem comercial por telefone ou mensagem direta.',
          },
        ]}
      />
    </>
  );
}
