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
      description: 'Plataforma brasileira de atendimento no WhatsApp oficial com o Filtra Dot, recuperação de pendências, gestão de reputação e feedback de clientes com IA. O site oficial é filtraai.com.',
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
      knowsAbout: ['atendimento no WhatsApp', 'agente de IA para WhatsApp', 'gestão de reputação online', 'avaliações Google', 'feedback de clientes', 'SEO local'],
    },
    {
      '@type': 'WebSite',
      '@id': `${siteUrl}/#website`,
      url: siteUrl,
      name: 'Filtra.AI',
      description: 'Atendimento no WhatsApp com o Filtra Dot, recuperação de pendências e gestão de reputação online.',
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
      description: 'SaaS com atendente de IA no WhatsApp oficial (Filtra Dot) em todos os planos, recuperação de pendências, convite neutro ao Google igual para todos e análise de feedback com IA.',
      featureList: ['Filtra Dot: atendente de IA no WhatsApp oficial em todos os planos', 'Recuperação de pendências do cliente no WhatsApp', 'Convite neutro ao Google igual para todos os clientes', 'Análise de feedback com IA', 'Gestão de reputação online', 'QR Code e links para avaliações'],
      // O teste de 7 dias é gratuito, mas o produto tem assinatura paga. Não declarar price=0:
      // isso faria o Google e outros consumidores de dados estruturados interpretarem o software como gratuito.
      offers: [
        { '@type': 'Offer', name: 'Plano Inicial', price: '69.90', priceCurrency: 'BRL', description: '500 mensagens/mês no WhatsApp (25 proativas); teste gratuito de 7 dias sem cartão.', url: `${siteUrl}/planos` },
        { '@type': 'Offer', name: 'Plano Pro', price: '109.90', priceCurrency: 'BRL', description: '950 mensagens/mês no WhatsApp (50 proativas); teste gratuito de 7 dias sem cartão.', url: `${siteUrl}/planos` },
        { '@type': 'Offer', name: 'Plano Ultra', price: '199.90', priceCurrency: 'BRL', description: '2.250 mensagens/mês no WhatsApp (100 proativas); teste gratuito de 7 dias sem cartão.', url: `${siteUrl}/planos` },
        { '@type': 'Offer', name: 'Plano Corporativo', price: '499.90', priceCurrency: 'BRL', description: '5.000 mensagens/mês no WhatsApp (200 proativas); teste gratuito de 7 dias sem cartão.', url: `${siteUrl}/planos` },
        { '@type': 'Offer', name: 'Plano Enterprise', price: '999.90', priceCurrency: 'BRL', description: '11.000 mensagens/mês no WhatsApp (450 proativas); teste gratuito de 7 dias sem cartão.', url: `${siteUrl}/planos` },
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
