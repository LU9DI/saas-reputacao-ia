import type { Metadata } from 'next';
import Link from 'next/link';
import { BlogArticle, H2 } from '../../components/BlogArticle';
import { BlogSchema } from '../../components/BlogSchema';
import { OG_IMAGE_META, buildTwitter } from '../../lib/blogSchema';

export const metadata: Metadata = {
  title: 'QR Code no balcão para avaliações Google: guia prático',
  description:
    'Onde colocar o QR Code, como pedir avaliações honestas sem pressão e como transformar feedback em melhoria para restaurantes, clínicas e varejo.',
  alternates: { canonical: '/blog/qr-code-balcao-reviews' },
  openGraph: {
    type: 'article',
    url: 'https://filtraai.com/blog/qr-code-balcao-reviews',
    title: 'QR Code no balcão para avaliações Google: guia prático',
    description:
      'Onde colocar o QR Code, como pedir avaliações honestas sem pressão e como transformar feedback em melhoria para restaurantes, clínicas e varejo.',
    images: [OG_IMAGE_META],
  },
  twitter: buildTwitter(
    'QR Code no balcão para avaliações Google: guia prático',
    'Onde colocar o QR Code, como pedir avaliações honestas sem pressão e como transformar feedback em melhoria para restaurantes, clínicas e varejo.',
  ),
};

export default function Page() {
  return (
    <>
      <BlogSchema
        headline="QR Code no balcão para avaliações Google: guia prático"
        description="Onde colocar o QR Code, como pedir avaliações honestas sem pressão e como transformar feedback em melhoria para restaurantes, clínicas e varejo."
        canonical="https://filtraai.com/blog/qr-code-balcao-reviews"
        datePublished="2026-09-23"
        dateModified="2026-10-07"
      />
      <BlogArticle
        datePublished="2026-09-23"
        dateModified="2026-10-07"
      kicker="Implementação"
      title="QR Code no balcão para avaliações Google: guia prático"
      lead="O melhor convite para avaliação é fácil de encontrar, aparece perto da experiência e deixa o cliente decidir o que quer publicar."
    >
      <H2>Onde colocar</H2>
      <p>
        Mesa, cardápio, totem de fila, embalagem de delivery ou mensagem após o atendimento. Um único QR bem
        posicionado vale mais que cinco CTAs escondidos. Para começar, você pode{' '}
        <Link href="/gerador-qr-code-avaliacao-google" className="text-indigo-400 underline">
          gerar o QR Code de avaliação grátis
        </Link>{' '}
        a partir do link do seu Perfil da Empresa.
      </p>
      <H2>O que a equipe diz</H2>
      <p>
        Frase curta: “Se puder compartilhar sua experiência, ajuda muito.” Evite pressionar por uma nota
        específica ou oferecer vantagem em troca de avaliação. O objetivo é facilitar uma opinião genuína e{' '}
        <Link href="/como-pedir-avaliacao-google-sem-review-gating" className="text-indigo-400 underline">
          pedir avaliação sem review gating
        </Link>
        , com o mesmo convite para todo cliente.
      </p>
      <H2>O que acontece depois do toque</H2>
      <p>
        Com o Filtra.AI, o cliente pode <Link href="/gestao-de-feedback" className="text-indigo-400 underline">registrar feedback</Link> próximo à experiência e receber um convite para
        compartilhar uma avaliação genuína no Google. Quem preferir falar diretamente com a empresa também
        pode deixar feedback privado para acompanhamento.
      </p>
      <p>
        Para explorar o contexto do setor, veja também o <Link href="/blog/panorama-estabelecimentos-ativos-brasil-2026" className="text-indigo-400 underline">ranking nacional de restaurantes</Link>.
      </p>
      <H2>Piloto de 7 dias</H2>
      <p>
        Escolha uma mesa ou um turno, meça quantos scans viram feedback e acompanhe quais temas aparecem.
        Ajuste o posicionamento do QR antes de escalar para toda a operação.
      </p>
      <H2>Como o QR entra em um pacote de SEO local</H2>
      <p>
        O QR é uma peça operacional, não uma estratégia isolada. Para definir frequência, entregáveis e métricas
        junto de avaliações, reputação e presença local, veja o guia de{' '}
        <Link href="/blog/seo-local-avaliacoes-local-pack" className="text-indigo-400 underline">
          pacotes de SEO local
        </Link>
        .
      </p>
      <p>
        Para conectar o convite a uma operação contínua, veja também a{' '}
        <Link href="/avaliacoes-google" className="text-indigo-400 underline">
          gestão de avaliações Google
        </Link>{' '}
        e a{' '}
        <Link href="/como-melhorar-avaliacoes-google" className="text-indigo-400 underline">
          rotina para melhorar avaliações
        </Link>
        .
      </p>
      </BlogArticle>
    </>
  );
}
