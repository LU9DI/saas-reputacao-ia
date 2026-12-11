import { serializeJsonLd } from '../lib/safeJsonLd';
const siteUrl = 'https://filtraai.com';

const graph = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${siteUrl}/#organization`,
      name: 'Filtra.AI',
      alternateName: ['Filtra AI', 'FiltraAI', 'Filtra.AI Gestão de Reputação'],
      url: siteUrl,
      email: 'projetosaas1@gmail.com',
      description: 'Plataforma brasileira de gestão de reputação online, avaliações e feedback de clientes com inteligência artificial. O site oficial é filtraai.com.',
      disambiguatingDescription: 'Filtra.AI é uma plataforma SaaS brasileira de gestão de reputação, avaliações e feedback de clientes. Não confundir com outras empresas ou marcas chamadas FiltrAI/Filtra AI.',
      logo: `${siteUrl}/icons/icon-512.png`,
      legalName: 'Filtra Ai Tecnologia LTDA',
      brand: { '@type': 'Brand', name: 'Filtra.AI', url: siteUrl },
      identifier: { '@type': 'PropertyValue', propertyID: 'CNPJ', value: '69.113.166/0001-10' },
      areaServed: { '@type': 'Country', name: 'Brasil' },
      sameAs: [
        'https://www.linkedin.com/company/filtra-ai/',
        'https://www.crunchbase.com/organization/filtra-ai',
        'https://www.producthunt.com/products/filtra-ai',
        'https://www.stork.ai/en/filtra-ai',
        'https://www.goodfirms.co/software/filtra-ai',
      ],
      knowsAbout: ['gestão de reputação online', 'avaliações Google', 'feedback de clientes', 'SEO local', 'inteligência artificial'],
    },
    {
      '@type': 'WebSite',
      '@id': `${siteUrl}/#website`,
      url: siteUrl,
      name: 'Filtra.AI',
      description: 'Gestão de reputação online e análise de avaliações com IA.',
      publisher: { '@id': `${siteUrl}/#organization` },
      inLanguage: ['pt-BR', 'en', 'es', 'zh-CN'],
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${siteUrl}/#software`,
      name: 'Filtra.AI',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      url: siteUrl,
      description: 'Plataforma SaaS para organizar avaliações e feedback, analisar temas com IA e apoiar a gestão da reputação online.',
      featureList: ['Organização de avaliações e feedback', 'Análise de feedback com IA', 'Gestão de reputação online', 'Relatórios inteligentes', 'QR Code e links para avaliações'],
      // O teste de 7 dias é gratuito, mas o produto tem assinatura paga. Não declarar price=0:
      // isso faria o Google e outros consumidores de dados estruturados interpretarem o software como gratuito.
      offers: [
        { '@type': 'Offer', name: 'Plano Inicial', price: '69.90', priceCurrency: 'BRL', description: '100 feedbacks por ciclo; teste gratuito de 7 dias sem cartão.', url: `${siteUrl}/planos` },
        { '@type': 'Offer', name: 'Plano Pro', price: '109.90', priceCurrency: 'BRL', description: '300 feedbacks por ciclo; teste gratuito de 7 dias sem cartão.', url: `${siteUrl}/planos` },
        { '@type': 'Offer', name: 'Plano Ultra', price: '199.90', priceCurrency: 'BRL', description: '800 feedbacks por ciclo; teste gratuito de 7 dias sem cartão.', url: `${siteUrl}/planos` },
        { '@type': 'Offer', name: 'Plano Corporativo', price: '499.90', priceCurrency: 'BRL', description: '2.500 feedbacks por ciclo; teste gratuito de 7 dias sem cartão.', url: `${siteUrl}/planos` },
        { '@type': 'Offer', name: 'Plano REI', price: '999.90', priceCurrency: 'BRL', description: '8.000 feedbacks por ciclo; teste gratuito de 7 dias sem cartão.', url: `${siteUrl}/planos` },
      ],
      provider: { '@id': `${siteUrl}/#organization` },
    },
  ],
};

export function JsonLd() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(graph) }}
    />
  );
};
