import type { Metadata } from 'next';
import { SeoLanding } from '../../components/SeoLanding';
import { OG_IMAGE_META } from '../../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Pedir avaliação no Google no salão, do jeito certo',
    description: 'QR no balcão e convite neutro fora do WhatsApp: peça avaliação no Google a todas as clientes do salão, sem incentivo e sem review gating.',
    alternates: { canonical: 'https://filtraai.com/saloes/pedir-avaliacao-google' },
    openGraph: {
      type: 'website',
      url: 'https://filtraai.com/saloes/pedir-avaliacao-google',
      siteName: 'Filtra.AI',
      locale: 'pt_BR',
      title: 'Pedir avaliação no Google no salão, do jeito certo',
      description: 'QR no balcão e convite neutro fora do WhatsApp: peça avaliação no Google a todas as clientes do salão, sem incentivo e sem review gating.',
      images: [OG_IMAGE_META],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Pedir avaliação no Google no salão, do jeito certo',
      description: 'QR no balcão e convite neutro fora do WhatsApp: peça avaliação no Google a todas as clientes do salão, sem incentivo e sem review gating.',
      images: [OG_IMAGE_META.url],
    },
  };
}

const faq = [
  { question: 'Posso pedir avaliação só para cliente que elogiou?', answer: 'Não. Ofereça o convite a todas, do mesmo jeito. Selecionar pela satisfação esperada é review gating, proibido pelo Google.' },
  { question: 'O convite vai pelo WhatsApp?', answer: 'Não. O convite é neutro e igual para todas por QR no balcão ou link; o WhatsApp fica exclusivamente para recuperação e resolução de pendências de quem teve problema.' },
  { question: 'Posso oferecer desconto para quem avaliar?', answer: 'Não condicione benefício à avaliação. Incentivo em troca de nota viola as regras do Google e pode custar as avaliações do perfil.' },
  { question: 'O Filtra importa as avaliações do Google?', answer: 'Não importa nem monitora automaticamente avaliações públicas. A plataforma organiza o feedback que as clientes enviam à empresa e o fluxo de convite neutro.' },
  { question: 'Qual é o melhor momento para pedir avaliação no Google para a cliente do salão?', answer: 'Logo depois do atendimento, quando a experiência está fresca: QR no balcão, link no comprovante ou convite igual para todas ao final do serviço. O momento importa menos que a regra: o convite é o mesmo para quem elogiou e para quem reclamou.' },
  { question: 'Posso pedir avaliação no Google pelo WhatsApp para as clientes do meu salão?', answer: 'No fluxo do Filtra, não: o convite de avaliação é neutro e igual para todas por QR ou link, e o WhatsApp fica exclusivamente para recuperação e resolução de pendências de quem teve problema. Misturar convite e conversa de resolução confunde o cliente e o processo.' },
  { question: 'O que fazer quando a cliente avalia mal o salão no Google depois do atendimento?', answer: 'Responda publicamente com respeito, sem discutir detalhes pessoais, e ofereça o caminho de resolução. Se ela deixou contato e consentiu, trate a pendência no WhatsApp até resolver. Avaliação legítima não se apaga nem se compra: resolve-se o problema que gerou a nota.' },
];

export default function SaloesPedirAvaliacaoGooglePage() {
  return (
    <SeoLanding
      h1="Pedir avaliação no Google no salão, igual para todas as clientes"
      lead="Resposta direta: peça avaliação no Google a todas as clientes do salão, do mesmo jeito — QR no balcão ou link, fora do WhatsApp — sem desconto em troca de nota e sem selecionar quem está satisfeita. Selecionar é review gating, proibido pelo Google."
      breadcrumbHref="/saloes/pedir-avaliacao-google"
      contextLinks={[
        { href: '/gerador-qr-code-avaliacao-google', title: 'Crie agora o QR Code de avaliação do seu salão', description: 'Ferramenta gratuita, sem cadastro, pronta para imprimir.' },
        { href: '/saloes/atendimento-whatsapp', title: 'Atendimento no WhatsApp do salão', description: 'Serviço, preço e remarcação sem parar o atendimento.' },
        { href: '/avaliacoes-google', title: 'Avaliações no Google', description: 'Convite igual para todos os clientes, sem filtrar por nota.' },
        { href: '/planos', title: 'Planos e preços', description: 'Dot no WhatsApp em todos os planos, de R$ 69,90 a R$ 999,90/mês, com 7 dias de teste.' },
        { href: '/como-pedir-avaliacao-google-sem-review-gating', title: 'Review gating: o que é e como evitar', description: 'A regra do Google e o checklist do fluxo conforme.' },
      ]}
      sections={[
        { heading: 'O momento certo é o fim do atendimento', body: 'A cliente avalia melhor quando acabou de se olhar no espelho. Um QR visível no balcão e no espelho, com uma frase curta — sua opinião ajuda outras clientes a conhecer o salão — reduz a fricção sem discurso longo da equipe. O convite não vai pelo WhatsApp: esse canal fica só para recuperação e resolução de pendências.' },
        { heading: 'O convite é o mesmo para todas', body: 'Satisfeita ou não, toda cliente recebe o mesmo convite, com o mesmo texto e o mesmo link. Nada de perguntar a nota antes e só mandar o link para quem deu nota alta: isso é review gating, e o Google pode remover avaliações e punir o perfil.' },
        { heading: 'Sem incentivo em troca de avaliação', body: 'Desconto, brinde ou ponto de fidelidade em troca de avaliação — ou de avaliação positiva — viola as regras do Google. Você pode agradecer quem avaliou, responder com carinho e usar o feedback para melhorar. O que não pode é pagar, em qualquer moeda, pela nota.' },
        { heading: 'Quando a cliente não gostou', body: 'Resultado que não agradou vira pendência no WhatsApp: o Dot registra, chama sua equipe e vocês resolvem — retoque, conversa, o que for justo. A avaliação pública continua sendo escolha dela, e o convite não é retirado por causa da reclamação.' },
        { heading: 'O que fazer com as avaliações que chegam', body: 'Responda todas, agradeça pelo nome e leve os temas repetidos para a operação: espera, preço, profissional, duração do resultado. Avaliação respondida com respeito convence quem está escolhendo salão tanto quanto a nota média.' },
        { heading: 'Preço e quotas', body: 'O fluxo de convite (fora do WhatsApp) e o Dot de recuperação no WhatsApp estão em todos os planos, de R$ 69,90 a R$ 999,90 por mês, com 7 dias de teste. Não prometemos nota nem quantidade de avaliações: prometemos um convite conforme, igual para todas.' },
      ]}
      faq={faq}
    />
  );
}
