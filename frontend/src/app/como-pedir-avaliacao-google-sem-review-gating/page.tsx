import type { Metadata } from 'next';
import { SeoLanding } from '../components/SeoLanding';
import { OG_IMAGE_META } from '../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Como pedir avaliação no Google sem review gating',
    description: 'Review gating é proibido pelo Google. Veja o fluxo conforme: convite neutro igual para todos e recuperação do insatisfeito em paralelo.',
    alternates: { canonical: 'https://filtraai.com/como-pedir-avaliacao-google-sem-review-gating' },
    openGraph: {
      type: 'website',
      url: 'https://filtraai.com/como-pedir-avaliacao-google-sem-review-gating',
      siteName: 'Filtra.AI',
      locale: 'pt_BR',
      title: 'Como pedir avaliação no Google sem review gating',
      description: 'Review gating é proibido pelo Google. Veja o fluxo conforme: convite neutro igual para todos e recuperação do insatisfeito em paralelo.',
      images: [OG_IMAGE_META],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Como pedir avaliação no Google sem review gating',
      description: 'Review gating é proibido pelo Google. Veja o fluxo conforme: convite neutro igual para todos e recuperação do insatisfeito em paralelo.',
      images: [OG_IMAGE_META.url],
    },
  };
}

const faq = [
  { question: 'Posso pedir feedback privado antes do convite do Google?', answer: 'Pode ouvir o cliente, desde que o convite do Google seja oferecido a todos, do mesmo jeito, sem depender da nota ou da resposta privada. Se o feedback privado vira filtro, é gating.' },
  { question: 'Oferecer desconto para quem avaliar é permitido?', answer: 'Não. Benefício em troca de avaliação — ou de avaliação positiva — viola as regras do Google, mesmo que o desconto seja pequeno.' },
  { question: 'E se o cliente já deu nota baixa no meu formulário?', answer: 'Ele recebe o mesmo convite que todos e, em paralelo, o caminho de resolução do problema. Retirar o convite por causa da nota é exatamente o gating proibido.' },
  { question: 'O Filtra importa ou monitora avaliações do Google?', answer: 'Não importa nem monitora automaticamente avaliações públicas. A plataforma organiza o feedback enviado à empresa e o fluxo de convite neutro com recuperação.' },
  { question: 'Como pedir avaliação no Google para todos os clientes sem fazer review gating?', answer: 'Oferecendo o mesmo convite a todos, do mesmo jeito — QR no balcão, link no comprovante ou no pós-atendimento — sem depender da nota ou da satisfação esperada. Quem teve problema recebe, em paralelo, o caminho de resolução; o convite nunca é o filtro.' },
  { question: 'Posso ouvir o cliente em um formulário privado antes de oferecer o convite do Google?', answer: 'Pode, desde que o convite do Google seja oferecido a todos, igual, sem depender da resposta privada. Se quem avalia mal no formulário deixa de receber o convite, o formulário virou filtro — e isso é review gating, proibido pelo Google.' },
  { question: 'O que acontece se a empresa selecionar só clientes satisfeitos para pedir avaliação no Google?', answer: 'Isso é review gating: viola as políticas do Google e pode custar as avaliações do perfil da empresa. Além do risco, a nota inflada perde credibilidade. O caminho seguro é convite igual para todos e resolução de verdade para quem teve problema.' },
];

export default function SemReviewGatingPage() {
  return (
    <SeoLanding
      h1="Como pedir avaliação no Google sem review gating"
      lead="Resposta direta: peça avaliação no Google a todos os clientes, do mesmo jeito, sem perguntar a nota antes e sem oferecer benefício em troca. Selecionar quem recebe o convite pela satisfação esperada é review gating, proibido pelo Google — o caminho conforme é convite neutro mais recuperação do problema em paralelo."
      breadcrumbHref="/como-pedir-avaliacao-google-sem-review-gating"
      contextLinks={[
        { href: '/gerador-qr-code-avaliacao-google', title: 'Gerador gratuito de QR Code para avaliação no Google', description: 'O convite neutro e igual para todos, pronto para o balcão.' },
        { href: '/avaliacoes-google', title: 'Avaliações no Google', description: 'Convite igual para todos os clientes, sem filtrar por nota.' },
        { href: '/pedir-estrela-vs-filtrar', title: 'Pedir estrela ou filtrar?', description: 'Por que convite igual e recuperação é o caminho conforme.' },
        { href: '/planos', title: 'Planos e preços', description: 'Dot no WhatsApp em todos os planos, de R$ 69,90 a R$ 999,90/mês, com 7 dias de teste.' },
        { href: '/recuperar-cliente-insatisfeito-whatsapp', title: 'Recuperar cliente insatisfeito', description: 'Reclamação vira pendência resolvida, sem esconder avaliação.' },
      ]}
      sections={[
        { heading: 'O que é review gating', body: 'É qualquer fluxo que separa clientes pela nota esperada antes do convite: perguntar quantas estrelas a pessoa daria e só mostrar o link do Google para quem responde nota alta, mandando os demais para um formulário privado. A intenção é inflar a média escondendo a insatisfação — e o Google proíbe expressamente essa seleção.' },
        { heading: 'O risco de fazer do jeito errado', body: 'Além de violar as políticas do Google, o gating pode custar avaliações removidas e punição ao perfil da empresa. E há o custo invisível: a reclamação escondida nunca vira correção, então o problema continua acontecendo com o próximo cliente.' },
        { heading: 'O fluxo conforme, passo a passo', body: 'Primeiro, todo cliente recebe o mesmo convite neutro para avaliar no Google, no mesmo momento do atendimento — QR ou link, fora do WhatsApp, que fica só para recuperação e resolução de pendências. Segundo, quem relata um problema ganha, em paralelo, um caminho de resolução com sua equipe. Terceiro, nada é condicionado à nota: nem desconto, nem brinde, nem a retirada do convite.' },
        { heading: 'Recuperar em paralelo, não em troca', body: 'Cliente insatisfeito que deixou o número e não chamou a empresa pode receber um retorno do Dot após 24 horas — recurso opcional, só com consentimento explícito, em linguagem natural e desligado por padrão (gate fechado) até o template ser aprovado na Meta. A resolução nunca é moeda de troca pela avaliação.' },
        { heading: 'Checklist rápido de conformidade', body: 'Convite igual para todos, com o mesmo texto. Nenhuma pergunta de nota antes do link. Nenhum benefício em troca de avaliar ou de avaliar bem. Nenhuma pressão para mudar ou apagar avaliação. Resposta respeitosa a todas as avaliações, boas e ruins. Se algum item falhar, ajuste o fluxo antes de escalar.' },
        { heading: 'Preço e quotas', body: 'O fluxo neutro e o Dot no WhatsApp oficial estão em todos os planos, de R$ 69,90 a R$ 999,90 por mês, com 7 dias de teste. Não prometemos nota, quantidade de avaliações nem posição: prometemos um processo conforme e nenhuma reclamação sem dono.' },
      ]}
      faq={faq}
    />
  );
}
