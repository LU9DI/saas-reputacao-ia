import { serializeJsonLd } from '../lib/safeJsonLd';
import IndiceLinks from './IndiceLinks';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { SeoPageHeader } from './SeoPageHeader';

type Section = { heading: string; body: ReactNode };
type ContextLink = { href: string; title: string; description: string };
type FaqItem = { question: string; answer: string };

const UI = {
  home: 'Início',
  deep: 'Aprofunde sua análise de reputação',
  deepBody: 'Continue por estes caminhos para entender feedback, avaliações, reputação e diagnóstico.',
  cta: 'Começar teste gratuito (7 dias)',
};

const CONTEXT_LINKS_BY_PATH: Record<string, ContextLink[]> = {
  '/filtra-ai': [
    { href: '/gestao-de-reputacao-online', title: 'Gestão de reputação online', description: 'Acompanhe avaliações, feedback e evolução da reputação.' },
    { href: '/avaliacoes-google', title: 'Avaliações Google', description: 'Transforme avaliações em uma rotina de gestão.' },
    { href: '/analise-de-avaliacoes-com-ia', title: 'Análise de avaliações com IA', description: 'Encontre padrões e temas recorrentes com IA.' },
    { href: '/gestao-de-feedback', title: 'Feedback de clientes', description: 'Organize a voz do cliente antes que os sinais se percam.' },
    { href: '/monitoramento-reputacao-online', title: 'Monitoramento de reputação online', description: 'Acompanhe mudanças e sinais relevantes ao longo do tempo.' },
    { href: '/auditoria-gratuita', title: 'Auditoria gratuita', description: 'Faça um diagnóstico inicial da reputação.' },
  ],
  '/gestao-de-reputacao-online': [
    { href: '/monitoramento-reputacao-online', title: 'Monitoramento de reputação online', description: 'Detecte mudanças, padrões e sinais que pedem atenção.' },
    { href: '/avaliacoes-google', title: 'Reputação no Google', description: 'Conecte avaliações públicas à gestão da reputação.' },
    { href: '/avaliacoes-google', title: 'Avaliações Google', description: 'Estruture o acompanhamento das avaliações.' },
    { href: '/calculadora-nota-google', title: 'Calculadora de nota do Google', description: 'Simule metas de avaliação sem confundir nota média com garantia de ranking.' },
    { href: '/analise-de-avaliacoes-com-ia', title: 'Análise de avaliações com IA', description: 'Transforme comentários em temas e prioridades.' },
    { href: '/gestao-de-feedback', title: 'Gestão de feedback', description: 'Leve sinais da experiência até a equipe responsável.' },
    { href: '/auditoria-gratuita', title: 'Auditoria gratuita', description: 'Identifique pontos de atenção e oportunidades.' },
  ],
  '/avaliacoes-google': [
    { href: '/como-melhorar-avaliacoes-google', title: 'Como melhorar avaliações Google', description: 'Crie uma rotina sustentável para aumentar a qualidade das avaliações.' },
    { href: '/avaliacoes-google', title: 'Reputação no Google', description: 'Entenda os sinais por trás da percepção pública.' },
    { href: '/gestao-de-reputacao-online', title: 'Gestão de reputação online', description: 'Conecte avaliações a monitoramento e melhoria contínua.' },
    { href: '/analise-de-avaliacoes-com-ia', title: 'Análise de avaliações com IA', description: 'Encontre padrões em grandes volumes de comentários.' },
    { href: '/gestao-de-feedback', title: 'Feedback de clientes', description: 'Transforme opiniões em informação acionável.' },
    { href: '/gerador-qr-code-avaliacao-google', title: 'Gerador gratuito de QR Code de avaliação', description: 'Cole o link do Perfil da Empresa e baixe o QR para o balcão, sem cadastro.' },
    { href: '/calculadora-nota-google', title: 'Calculadora de nota do Google', description: 'Estime quantas avaliações seriam necessárias para atingir uma nota desejada.' },
  ],
  '/analise-de-avaliacoes-com-ia': [
    { href: '/avaliacoes-google', title: 'Avaliações Google', description: 'Aplique análise aos sinais que chegam pelas avaliações.' },
    { href: '/gestao-de-feedback', title: 'Feedback de clientes', description: 'Una avaliações públicas e feedback estruturado.' },
    { href: '/gestao-de-reputacao-online', title: 'Gestão de reputação online', description: 'Converta padrões em decisões de reputação.' },
    { href: '/monitoramento-reputacao-online', title: 'Monitoramento de reputação online', description: 'Observe tendências e mudanças nos temas.' },
    { href: '/avaliacoes-google', title: 'Reputação no Google', description: 'Relacione temas de avaliações com percepção pública.' },
    { href: '/ia', title: 'IA para reputação', description: 'Veja como a inteligência artificial entra no fluxo.' },
  ],
  '/gestao-de-feedback': [
    { href: '/gestao-de-feedback', title: 'Gestão de feedback', description: 'Estruture coleta, triagem, responsáveis e acompanhamento.' },
    { href: '/analise-de-avaliacoes-com-ia', title: 'Análise de avaliações com IA', description: 'Encontre padrões em comentários e avaliações.' },
    { href: '/avaliacoes-google', title: 'Avaliações Google', description: 'Conecte feedback à reputação pública.' },
    { href: '/gestao-de-reputacao-online', title: 'Gestão de reputação online', description: 'Transforme sinais da experiência em gestão contínua.' },
    { href: '/monitoramento-reputacao-online', title: 'Monitoramento de reputação online', description: 'Acompanhe tendências e problemas recorrentes.' },
    { href: '/auditoria-gratuita', title: 'Auditoria gratuita', description: 'Comece com um diagnóstico da reputação.' },
  ],
  '/como-melhorar-avaliacoes-google': [
    { href: '/avaliacoes-google', title: 'Avaliações Google', description: 'Estruture a rotina de avaliações da empresa.' },
    { href: '/avaliacoes-google', title: 'Reputação no Google', description: 'Entenda como a percepção pública evolui.' },
    { href: '/gestao-de-feedback', title: 'Feedback de clientes', description: 'Use feedback para descobrir pontos de atrito.' },
    { href: '/gestao-de-reputacao-online', title: 'Gestão de reputação online', description: 'Conecte experiência, avaliação e gestão.' },
    { href: '/analise-de-avaliacoes-com-ia', title: 'Análise de avaliações com IA', description: 'Identifique temas recorrentes com IA.' },
    { href: '/blog/gestao-reputacao-online-guia', title: 'Guia de gestão de reputação online', description: 'Regras do Google, fluxo pós-atendimento e indicadores em um processo só.' },
  ],
  '/monitoramento-reputacao-online': [
    { href: '/gestao-de-reputacao-online', title: 'Gestão de reputação online', description: 'Transforme monitoramento em processo de gestão.' },
    { href: '/avaliacoes-google', title: 'Reputação no Google', description: 'Acompanhe a percepção pública da marca.' },
    { href: '/avaliacoes-google', title: 'Avaliações Google', description: 'Acompanhe volume, temas e evolução das avaliações.' },
    { href: '/analise-de-avaliacoes-com-ia', title: 'Análise de avaliações com IA', description: 'Acelere a descoberta de padrões.' },
    { href: '/gestao-de-feedback', title: 'Gestão de feedback', description: 'Conecte sinais públicos e privados.' },
    { href: '/auditoria-gratuita', title: 'Auditoria gratuita', description: 'Comece identificando os sinais mais importantes.' },
  ],
  '/auditoria-gratuita': [
    { href: '/filtra-ai', title: 'Filtra.AI', description: 'Conheça a plataforma e o fluxo completo.' },
    { href: '/avaliacoes-google', title: 'Avaliações Google', description: 'Veja como organizar a gestão das avaliações.' },
    { href: '/gestao-de-reputacao-online', title: 'Gestão de reputação online', description: 'Entenda o processo contínuo de reputação.' },
    { href: '/analise-de-avaliacoes-com-ia', title: 'Análise de avaliações com IA', description: 'Aprofunde o diagnóstico dos comentários.' },
    { href: '/gestao-de-feedback', title: 'Feedback de clientes', description: 'Entenda os sinais que não aparecem só na nota.' },
    { href: '/como-melhorar-avaliacoes-google', title: 'Como melhorar avaliações Google', description: 'Transforme diagnóstico em melhoria contínua.' },
  ],
};

const DEFAULT_CONTEXT_LINKS: ContextLink[] = [
  { href: '/filtra-ai', title: 'Filtra.AI — gestão de reputação', description: 'Conheça a plataforma de gestão de reputação, avaliações Google e feedback com IA.' },
  { href: '/avaliacoes-google', title: 'Avaliações Google', description: 'Entenda como transformar avaliações Google e feedback em uma rotina de gestão.' },
  { href: '/gestao-de-feedback', title: 'Feedback de clientes', description: 'Transforme opiniões em informação útil para o negócio.' },
  { href: '/analise-de-avaliacoes-com-ia', title: 'Análise de avaliações com IA', description: 'Identifique padrões e temas recorrentes nas avaliações.' },
  { href: '/gestao-de-reputacao-online', title: 'Gestão de reputação online', description: 'Organize monitoramento, respostas e evolução da reputação.' },
  { href: '/auditoria-gratuita', title: 'Auditoria gratuita', description: 'Faça um diagnóstico inicial e descubra pontos de atenção.' },
  { href: '/blog/seo-local-avaliacoes-local-pack', title: 'SEO local e avaliações', description: 'Entenda como presença local, avaliações e reputação trabalham juntas.' },
];

const COMERCIAL_LOTE_A = new Set([
  '/restaurantes/atendimento-whatsapp',
  '/restaurantes/recuperar-cliente-insatisfeito',
  '/clinicas/atendimento-whatsapp',
  '/clinicas/confirmacao-consulta-whatsapp',
  '/saloes/atendimento-whatsapp',
  '/saloes/pedir-avaliacao-google',
  '/atendimento-whatsapp-fora-do-horario',
  '/pendencias-whatsapp-clientes',
  '/api-oficial-whatsapp-vs-qr-code',
  '/como-pedir-avaliacao-google-sem-review-gating',
]);

export function SeoLanding({
  h1,
  lead,
  sections,
  ctaHref = '/preview/teste',
  ctaLabel,
  breadcrumbHref,
  contextLinks,
  mcpEndpoint,
  faq,
  afterSections,
}: {
  h1: string;
  lead: string;
  sections: Section[];
  ctaHref?: string;
  ctaLabel?: string;
  breadcrumbHref?: string;
  contextLinks?: ContextLink[];
  mcpEndpoint?: string;
  faq?: FaqItem[];
  afterSections?: ReactNode;
}) {
  const resolvedContextLinks = contextLinks || (breadcrumbHref ? CONTEXT_LINKS_BY_PATH[breadcrumbHref] : undefined) || DEFAULT_CONTEXT_LINKS;
  return (
    <div className="min-h-screen bg-black text-zinc-100 font-sans">
      <SeoPageHeader />

      {breadcrumbHref && (
        <>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: serializeJsonLd({
                '@context': 'https://schema.org',
                '@type': 'WebPage',
                name: h1,
                description: lead,
                url: `https://filtraai.com${breadcrumbHref}`,
                isPartOf: {
                  '@type': 'WebSite',
                  name: 'Filtra.AI',
                  url: 'https://filtraai.com/',
                },
              }),
            }}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: serializeJsonLd({
                '@context': 'https://schema.org',
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: UI.home, item: 'https://filtraai.com/' },
                  { '@type': 'ListItem', position: 2, name: h1, item: `https://filtraai.com${breadcrumbHref}` },
                ],
              }),
            }}
          />
        </>
      )}

      <main className="mx-auto max-w-3xl space-y-8 px-4 pb-16">
        <nav aria-label="Breadcrumb" className="pt-2 text-xs text-zinc-500">
          <Link href="/">{UI.home}</Link>
          <span className="mx-2">/</span>
          <span>{h1}</span>
        </nav>

        <div className="space-y-3">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50 sm:text-3xl">{h1}</h1>
          <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">{lead}</p>
        </div>

        {sections.map((section) => (
          <section key={section.heading} className="space-y-2">
            <h2 className="text-lg font-semibold text-zinc-100">{section.heading}</h2>
            <p className="text-sm leading-relaxed text-zinc-300">{section.body}</p>
          </section>
        ))}

        {afterSections}

        {breadcrumbHref && COMERCIAL_LOTE_A.has(breadcrumbHref) && (
          <section className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
            <h2 className="text-lg font-semibold text-zinc-100">Quanto custa e como começar</h2>
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-zinc-300">
              <li>Comece o teste gratuito de 7 dias, sem cartão, e conecte o WhatsApp oficial da empresa.</li>
              <li>O Filtra Dot organiza pendências e conversas de clientes para resolução, com a equipe no controle.</li>
              <li>Convide todos os clientes a avaliar no Google por QR Code ou link, igual para qualquer nota, sem review gating.</li>
            </ol>
            <p className="text-sm leading-relaxed text-zinc-300">
              Os planos mensais começam em R$ 69,90 no Inicial e vão até R$ 999,90 no Enterprise, conforme o volume de feedbacks. Veja valores, limites e opções anuais na{' '}
              <Link href="/planos" data-ga-cta="view_plans" data-ga-placement={breadcrumbHref} className="text-indigo-300 underline underline-offset-4 hover:text-indigo-200">página de planos e preços</Link>.
            </p>
          </section>
        )}

        {faq && faq.length > 0 && (
          <section className="space-y-3">
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{
                __html: serializeJsonLd({
                  '@context': 'https://schema.org',
                  '@type': 'FAQPage',
                  mainEntity: faq.map((item) => ({
                    '@type': 'Question',
                    name: item.question,
                    acceptedAnswer: { '@type': 'Answer', text: item.answer },
                  })),
                }),
              }}
            />
            <h2 className="text-lg font-semibold text-zinc-100">Perguntas frequentes</h2>
            <div className="space-y-3">
              {faq.map((item) => (
                <details key={item.question} className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
                  <summary className="cursor-pointer text-sm font-medium text-zinc-100">{item.question}</summary>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">{item.answer}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        {mcpEndpoint && (
          <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
            <h2 className="text-lg font-semibold text-zinc-100">Endpoint MCP</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Use este endereço no cliente compatível com MCP. Você pode selecionar e copiar o endereço abaixo.
            </p>
            <div className="mt-4 overflow-x-auto rounded-xl border border-zinc-800 bg-black px-4 py-3">
              <code className="whitespace-nowrap text-sm text-zinc-100">{mcpEndpoint}</code>
            </div>
          </section>
        )}

        <section className="border-t border-zinc-800 pt-8">
          <h2 className="text-lg font-semibold">{UI.deep}</h2>
          <p className="mt-2 text-sm text-zinc-400">{UI.deepBody}</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {resolvedContextLinks.map((link) => (
              <Link key={link.href} href={link.href} className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 transition hover:border-zinc-700">
                <span className="font-medium">{link.title}</span>
                <span className="mt-1 block text-xs text-zinc-500">{link.description}</span>
              </Link>
            ))}
          </div>
        </section>

        <div className="pt-4">
          <Link href={ctaHref} data-ga-cta="trial_start" data-ga-placement={breadcrumbHref || 'seo_landing'} className="inline-flex rounded-xl bg-indigo-600 px-5 py-3 text-sm font-medium text-white">
            {ctaLabel || UI.cta}
          </Link>
        </div>

        <nav className="flex flex-wrap gap-x-4 gap-y-2 border-t border-zinc-800 pt-6 text-xs text-zinc-500">
          {resolvedContextLinks.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-zinc-300">{link.title}</Link>
          ))}
          <IndiceLinks className="contents" />
        </nav>
      </main>
    </div>
  );
}
