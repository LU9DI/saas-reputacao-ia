import type { Metadata } from 'next';
import Link from 'next/link';
import { PlanCards } from '../components/PlanCards';
import { serializeJsonLd } from '../lib/safeJsonLd';

const planRows = [
  ['Inicial', 'R$ 69,90/mês', '100 feedbacks/ciclo', 'R$ 0,70'],
  ['Pro', 'R$ 109,90/mês', '300 feedbacks/ciclo', 'R$ 0,37'],
  ['Ultra', 'R$ 199,90/mês', '800 feedbacks/ciclo', 'R$ 0,25'],
  ['Corporativo', 'R$ 499,90/mês', '2.500 feedbacks/ciclo', 'R$ 0,20'],
  ['Enterprise', 'R$ 999,90/mês', '8.000 feedbacks/ciclo', 'R$ 0,12'],
];
const faq = [
  { question: 'Quanto custa a Filtra.AI?', answer: 'Os planos mensais começam em R$ 69,90 no Inicial e vão até R$ 999,90 no Enterprise. Há teste gratuito de 7 dias e opções anuais com valores menores por mês.' },
  { question: 'Qual plano da Filtra.AI escolher?', answer: 'Escolha pelo volume de feedback por ciclo e pela complexidade da operação: Inicial até 100, Pro até 300, Ultra até 800, Corporativo até 2.500 e Enterprise até 8.000 feedbacks.' },
  { question: 'A Filtra.AI tem teste grátis?', answer: 'Sim, o teste é de 7 dias. Confira na contratação as condições vigentes e os recursos incluídos.' },
  { question: 'Quanto custa cada feedback na Filtra.AI?', answer: 'Dividindo a mensalidade pelo limite do plano: Inicial R$ 0,70 por feedback, Pro R$ 0,37, Ultra R$ 0,25, Corporativo R$ 0,20 e Enterprise R$ 0,12. Nos planos anuais, o custo por feedback é menor.' },
  { question: 'O plano Inicial inclui resposta da IA?', answer: 'Não. O Inicial organiza o feedback e inclui outras funcionalidades de IA, mas a resposta sugerida pela IA está nos planos superiores, como marcado nos cartões acima.' },
];

export const metadata: Metadata = {
  title: { absolute: 'Planos e preços | Filtra.AI' },
  description:
    'Planos do Filtra.AI a partir de R$ 69,90/mês, todos com Filtra Dot no WhatsApp oficial, recuperação de pendências e convite neutro ao Google. Teste de 7 dias.',
  alternates: {
    canonical: 'https://filtraai.com/planos',
  },
  openGraph: {
    type: 'website',
    url: 'https://filtraai.com/planos',
    siteName: 'Filtra.AI',
    locale: 'pt_BR',
    title: 'Planos e preços | Filtra.AI',
    description:
      'Planos do Filtra.AI a partir de R$ 69,90/mês, todos com Filtra Dot no WhatsApp oficial, recuperação de pendências e convite neutro ao Google. Teste de 7 dias.',
    images: [
      {
        url: 'https://filtraai.com/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Planos e preços da Filtra.AI',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Planos e preços | Filtra.AI',
    description:
      'Planos do Filtra.AI a partir de R$ 69,90/mês, todos com Filtra Dot no WhatsApp oficial, recuperação de pendências e convite neutro ao Google. Teste de 7 dias.',
    images: ['https://filtraai.com/og-image.png'],
  },
};

export default function PlanosPage() {
  return (
    <main className="min-h-screen bg-black text-zinc-100">
      <header className="border-b border-zinc-800">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link href="/" className="font-semibold tracking-tight text-white">Filtra.AI</Link>
          <nav aria-label="Navegação principal" className="hidden items-center gap-5 text-sm text-zinc-300 sm:flex">
            <Link href="/#como-funciona" className="hover:text-white">Como funciona</Link>
            <Link href="/blog" className="hover:text-white">Blog</Link>
            <Link href="/#planos" className="hover:text-white">Planos na página inicial</Link>
          </nav>
        </div>
      </header>
      <section className="mx-auto max-w-5xl px-6 pb-12 pt-16 text-center sm:pt-20">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-400">Planos Filtra.AI</p>
        <h1 className="mx-auto mt-4 max-w-4xl text-4xl font-bold tracking-tight text-white sm:text-6xl">
          Escolha o plano certo para transformar avaliações em ação
        </h1>
        <p className="mx-auto mt-6 max-w-3xl text-lg leading-8 text-zinc-300">
          Resposta direta: os planos mensais começam em R$ 69,90, com teste gratuito de 7 dias. Compare abaixo valores, limites de feedback e recursos para organizar feedback, analisar avaliações com inteligência artificial e acompanhar oportunidades de melhoria da reputação.
        </p>
      </section>
      <section aria-labelledby="pricing-heading" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <h2 id="pricing-heading" className="sr-only">Comparação de planos e preços</h2>
        <PlanCards />
      </section>
      <section className="mx-auto max-w-4xl px-6 pb-12">
        <h2 className="text-2xl font-semibold text-white">Tabela de preços e limites</h2>
        <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[32rem] border-collapse text-left text-sm"><caption className="pb-2 text-left text-xs text-zinc-500">Valores mensais publicados; custo por feedback é a mensalidade dividida pelo limite do plano. Opções anuais, mais baratas por mês, e recursos completos estão nos cartões acima.</caption><thead><tr className="border-b border-zinc-800 text-zinc-400"><th className="py-2 pr-3">Plano</th><th className="py-2 pr-3">Preço mensal</th><th className="py-2">Limite</th></tr></thead><tbody>{planRows.map(([plan, price, limit, perFeedback]) => <tr key={plan} className="border-b border-zinc-900"><th className="py-3 pr-3 font-medium text-white">{plan}</th><td className="py-3 pr-3 text-zinc-300">{price}</td><td className="py-3 pr-3 text-zinc-300">{limit}</td><td className="py-3 text-zinc-300">{perFeedback}</td></tr>)}</tbody></table></div>
      </section>
      <section className="mx-auto max-w-4xl px-6 pb-20">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6 sm:p-8">
          <h2 className="text-2xl font-semibold text-white">Custo por feedback: a conta simples</h2>
          <p className="mt-3 leading-7 text-zinc-300">
            No Inicial, R$ 69,90 por até 100 feedbacks são R$ 0,70 por feedback. No Pro, R$ 0,37; no Ultra, R$ 0,25; no Corporativo, R$ 0,20; no Enterprise, R$ 0,12. Quanto maior o volume, menor o custo unitário, e nos planos anuais ele cai ainda mais. Compare com o tempo de coletar, ler e organizar esse feedback na planilha ou com uma agência, e veja a análise completa no <Link className="text-indigo-300 underline underline-offset-4 hover:text-indigo-200" href="/blog/quanto-custa-gestao-de-reputacao-online">guia de quanto custa gestão de reputação</Link>.
          </p>
          <p className="mt-4 text-sm leading-6 text-zinc-400">
            Ferramentas gratuitas para começar: <Link className="text-indigo-300 underline underline-offset-4 hover:text-indigo-200" href="/gerador-qr-code-avaliacao-google">gerador de QR Code de avaliação</Link> e <Link className="text-indigo-300 underline underline-offset-4 hover:text-indigo-200" href="/calculadora-nota-google">calculadora de nota do Google</Link>.
          </p>
          <h2 className="mt-8 text-2xl font-semibold text-white">Como escolher</h2>
          <p className="mt-3 leading-7 text-zinc-300">
            Considere o volume mensal de feedbacks, a quantidade de unidades e o nível de análise e acompanhamento que sua operação precisa. Planos superiores incluem recursos para equipes e operações com maior complexidade; confira os recursos listados em cada opção antes de contratar.
          </p>
          <p className="mt-4 text-sm leading-6 text-zinc-400">
            Precisa conhecer a plataforma primeiro? <Link className="text-indigo-300 underline underline-offset-4 hover:text-indigo-200" href="/como-funciona">Veja como funciona</Link>, compare <Link className="text-indigo-300 underline underline-offset-4 hover:text-indigo-200" href="/comparativo-software-gestao-reputacao">alternativas de software de reputação</Link> ou volte para a <Link className="text-indigo-300 underline underline-offset-4 hover:text-indigo-200" href="/">página inicial</Link>.
          </p>
        </div>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd({ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Filtra.AI', applicationCategory: 'BusinessApplication', operatingSystem: 'Web', url: 'https://filtraai.com/planos', offers: planRows.map(([plan, price]) => ({ '@type': 'Offer', name: `Plano ${plan}`, price: price.replace('R$ ', '').replace('/mês', '').replace('.', '').replace(',', '.'), priceCurrency: 'BRL' })) }) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((item) => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })) }) }} />
        <h2 className="mt-10 text-2xl font-semibold text-white">Perguntas frequentes sobre preços</h2>
        <div className="mt-4 space-y-3">{faq.map((item) => <details key={item.question} className="rounded-xl border border-zinc-800 bg-zinc-950 p-4"><summary className="cursor-pointer font-medium text-white">{item.question}</summary><p className="mt-2 leading-7 text-zinc-300">{item.answer}</p></details>)}</div>
      </section>
    </main>
  );
}
