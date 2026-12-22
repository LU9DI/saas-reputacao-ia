import { serializeJsonLd } from '../lib/safeJsonLd';
import type { Metadata } from 'next';
import Link from 'next/link';
import { QrGenerator } from './QrGenerator';
import { OG_IMAGE_META } from '../lib/socialMetadata';

const canonical = 'https://filtraai.com/gerador-qr-code-avaliacao-google';

export const metadata: Metadata = {
  title: 'Gerador de QR Code para avaliação no Google (grátis)',
  description: 'Crie grátis, sem cadastro, um QR Code que leva direto para a avaliação da sua empresa no Google. Baixe em PNG e imprima para balcão, mesa ou embalagem.',
  alternates: { canonical },
  openGraph: {
    type: 'website',
    url: canonical,
    title: 'Gerador de QR Code para avaliação no Google | Filtra.AI',
    description: 'Ferramenta gratuita: cole o link de avaliação, gere o QR Code no navegador e baixe em PNG para imprimir.',
    siteName: 'Filtra.AI',
    images: [OG_IMAGE_META],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Gerador de QR Code para avaliação no Google | Filtra.AI',
    description: 'Crie grátis um QR Code para os clientes avaliarem sua empresa no Google.',
    images: [OG_IMAGE_META.url],
  },
};

const faq = [
  {
    question: 'O gerador de QR Code de avaliação é realmente grátis?',
    answer: 'Sim. Você cola o link de avaliação da sua empresa, gera o código no navegador e baixa a imagem em PNG sem cadastro e sem pagar. O link colado não é enviado para a Filtra.AI.',
  },
  {
    question: 'Onde encontro o link de avaliação da minha empresa no Google?',
    answer: 'No Perfil da Empresa no Google, abra a opção de pedir avaliações e copie o link curto de avaliação. Ele costuma ter o formato g.page/r/.../review. Cole esse link no gerador.',
  },
  {
    question: 'Posso colocar o QR Code só para clientes satisfeitos?',
    answer: 'Não. O convite para avaliar deve ser igual para todos os clientes, sem selecionar quem parece satisfeito e sem oferecer benefício em troca de nota positiva. Selecionar clientes é review gating e viola as políticas do Google.',
  },
  {
    question: 'Onde devo colocar o QR Code de avaliação?',
    answer: 'Em pontos de contato após o atendimento: balcão, mesa, embalagem, nota, recibo ou cartão entregue a todos os clientes. Teste o código com o celular antes de imprimir e confira se abre a empresa certa.',
  },
  {
    question: 'O QR Code garante mais avaliações ou nota maior?',
    answer: 'Não garante. Ele apenas reduz o atrito para o cliente chegar à tela de avaliação. Volume e nota dependem da experiência real dos clientes e de uma rotina neutra de convite.',
  },
];

const schemas = [
  {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: 'https://filtraai.com/' },
      { '@type': 'ListItem', position: 2, name: 'Avaliações Google', item: 'https://filtraai.com/avaliacoes-google' },
      { '@type': 'ListItem', position: 3, name: 'Gerador de QR Code para avaliação no Google', item: canonical },
    ],
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Gerador de QR Code para avaliação no Google',
    url: canonical,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
    provider: { '@id': 'https://filtraai.com/#organization' },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  },
];

export default function GeradorQrCodePage() {
  return (
    <main className="min-h-screen bg-black text-zinc-100">
      {schemas.map((schema) => (
        <script key={schema['@type']} type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />
      ))}
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-8 sm:py-14">
        <nav aria-label="Breadcrumb" className="text-sm text-zinc-500">
          <Link href="/" className="hover:text-indigo-300">Início</Link>
          <span aria-hidden="true"> / </span>
          <Link href="/avaliacoes-google" className="hover:text-indigo-300">Avaliações Google</Link>
          <span aria-hidden="true"> / </span>
          <span className="text-zinc-300">Gerador de QR Code</span>
        </nav>

        <header className="max-w-3xl space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[.2em] text-indigo-400">Ferramenta gratuita · Filtra.AI</p>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">Gerador de QR Code para avaliação no Google</h1>
          <p className="text-lg leading-8 text-zinc-300">
            Cole o link de avaliação da sua empresa, gere o QR Code e baixe a imagem para imprimir. Grátis, sem cadastro, e o código é criado no seu navegador.
          </p>
        </header>

        <QrGenerator />

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold text-white">Como pegar o link de avaliação no Google</h2>
          <ol className="list-decimal space-y-2 pl-6 leading-7 text-zinc-300">
            <li>Abra o Perfil da Empresa da sua empresa no Google, com a conta que administra o perfil.</li>
            <li>Escolha a opção de pedir avaliações e copie o link curto gerado, no formato g.page/r/.../review.</li>
            <li>Cole o link no gerador acima, baixe o PNG e teste o código com a câmera do celular.</li>
            <li>Imprima e coloque onde todos os clientes veem após o atendimento: balcão, mesa, embalagem ou recibo.</li>
          </ol>
          <p className="leading-7 text-zinc-300">
            As orientações oficiais estão na ajuda do Google sobre <a className="text-indigo-300 underline" href="https://support.google.com/business/answer/3474122?hl=pt-BR" rel="noopener noreferrer" target="_blank">boas práticas para receber avaliações</a>. Para a rotina completa, veja <Link href="/como-pedir-avaliacao-google-sem-review-gating" className="text-indigo-300 underline">como pedir avaliação sem filtrar clientes</Link> e o guia de <Link href="/blog/qr-code-balcao-reviews" className="text-indigo-300 underline">QR Code no balcão</Link>.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold text-white">Use o convite igual para todos</h2>
          <p className="leading-7 text-zinc-300">
            O QR Code deve ser oferecido a todos os clientes, não só a quem demonstrou satisfação, e sem desconto ou benefício em troca de nota positiva. Filtrar quem avalia é review gating: distorce a nota, viola as políticas do Google e pode custar as avaliações do perfil. O caminho honesto é facilitar o acesso e corrigir o que os clientes apontam.
          </p>
          <p className="leading-7 text-zinc-300">
            Em salões, esse convite igual para todos entra na <Link href="/saloes/pedir-avaliacao-google" className="text-indigo-300 underline">rotina de avaliação de salões no balcão</Link>; já reclamações e casos abertos se resolvem pelo canal de <Link href="/pendencias-whatsapp-clientes" className="text-indigo-300 underline">pendências de clientes no WhatsApp</Link>, separado do convite de avaliação.
          </p>
          <p className="leading-7 text-zinc-300">
            Quer saber quantas avaliações faltam para a sua meta de nota? Use a <Link href="/calculadora-nota-google" className="text-indigo-300 underline">calculadora de nota do Google</Link>. E para organizar o feedback antes de ele virar avaliação pública, conheça a <Link href="/gestao-de-feedback" className="text-indigo-300 underline">gestão de feedback</Link> e os <Link href="/planos" className="text-indigo-300 underline">planos da Filtra.AI</Link>.
          </p>
        </section>

        <section className="space-y-5">
          <h2 className="text-2xl font-semibold text-white">Perguntas frequentes</h2>
          {faq.map((item) => (
            <div key={item.question} className="space-y-2 border-b border-zinc-800 pb-4">
              <h3 className="text-lg font-semibold text-zinc-100">{item.question}</h3>
              <p className="leading-7 text-zinc-300">{item.answer}</p>
            </div>
          ))}
        </section>

        <aside className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-xl font-semibold text-white">Do QR Code à rotina de reputação</h2>
          <p className="mt-2 leading-7 text-zinc-300">
            Com a Filtra.AI, o cliente dá feedback por link ou QR Code, a IA organiza os temas recorrentes e todo cliente recebe o mesmo convite para avaliar no Google, sem filtrar nota baixa. Planos a partir de R$ 69,90/mês.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/teste" className="inline-flex rounded-xl bg-indigo-600 px-4 py-3 font-medium text-white hover:bg-indigo-500">
              Testar 7 dias grátis
            </Link>
            <Link href="/auditoria-gratuita" className="inline-flex rounded-xl border border-zinc-700 px-4 py-3 font-medium text-zinc-100 hover:bg-zinc-900">
              Fazer auditoria gratuita
            </Link>
          </div>
        </aside>
      </div>
    </main>
  );
}
