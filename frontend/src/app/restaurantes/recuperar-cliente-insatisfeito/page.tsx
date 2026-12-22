import type { Metadata } from 'next';
import { SeoLanding } from '../../components/SeoLanding';
import { OG_IMAGE_META } from '../../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Cliente insatisfeito no restaurante: como recuperar',
    description: 'Pedido errado, atraso ou conta com erro: recupere o cliente no WhatsApp resolvendo o problema, sem esconder a avaliação no Google.',
    alternates: { canonical: 'https://filtraai.com/restaurantes/recuperar-cliente-insatisfeito' },
    openGraph: {
      type: 'website',
      url: 'https://filtraai.com/restaurantes/recuperar-cliente-insatisfeito',
      siteName: 'Filtra.AI',
      locale: 'pt_BR',
      title: 'Cliente insatisfeito no restaurante: como recuperar',
      description: 'Pedido errado, atraso ou conta com erro: recupere o cliente no WhatsApp resolvendo o problema, sem esconder a avaliação no Google.',
      images: [OG_IMAGE_META],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Cliente insatisfeito no restaurante: como recuperar',
      description: 'Pedido errado, atraso ou conta com erro: recupere o cliente no WhatsApp resolvendo o problema, sem esconder a avaliação no Google.',
      images: [OG_IMAGE_META.url],
    },
  };
}

const faq = [
  { question: 'Posso oferecer um desconto para o cliente mudar a avaliação?', answer: 'Não condicione benefício à avaliação. Você pode resolver o problema — refazer o prato, corrigir a conta — porque é o certo para o cliente, nunca como troca pela nota. Troca por avaliação viola as regras do Google.' },
  { question: 'O Dot apaga ou esconde avaliação negativa?', answer: 'Não. Ninguém apaga avaliação legítima do Google, e o Filtra não importa nem monitora automaticamente avaliações públicas. O trabalho é resolver o problema antes e responder com respeito depois.' },
  { question: 'Como funciona o retorno em 24 horas?', answer: 'É opcional e está desligado por padrão. Só liga com consentimento explícito do cliente que deixou o número e não chamou a empresa, usando template aprovado na Meta e linguagem natural, com opt-out respeitado.' },
  { question: 'Serve para delivery também?', answer: 'Sim. Atraso, item faltando e embalagem são pendências típicas do delivery e entram no mesmo fluxo, com dono e retorno ao cliente.' },
  { question: 'O que fazer quando o cliente reclama do pedido errado pelo WhatsApp do restaurante?', answer: 'Responda rápido, reconheça o problema e resolva o concreto: refazer o item, corrigir a conta ou combinar a solução com o cliente. No Filtra, a reclamação vira pendência com dono e retorno acompanhado no painel, em vez de se perder na lista de conversas do aparelho.' },
  { question: 'Como recuperar um cliente insatisfeito sem esconder a avaliação negativa dele no Google?', answer: 'Resolvendo o problema, não a nota. O cliente recebe o mesmo convite de avaliação que todos e, junto, um caminho direto de resolução no WhatsApp. Esconder o convite de quem deu nota baixa é review gating e o Google proíbe; a avaliação pública continua sendo escolha do cliente.' },
  { question: 'Posso chamar o cliente insatisfeito no WhatsApp no dia seguinte para resolver o problema?', answer: 'Só com consentimento explícito de quem deixou o número para esse contato, pelo canal oficial e com opt-out respeitado. Esse retorno proativo é opcional e vem desligado por padrão; sem consentimento, quem inicia a conversa é o cliente.' },
];

export default function RestaurantesRecuperarClientePage() {
  return (
    <SeoLanding
      h1="Cliente insatisfeito no restaurante: recuperar resolvendo"
      lead="Resposta direta: cliente insatisfeito com pedido errado, atraso ou atendimento se recupera resolvendo o problema rápido, no WhatsApp oficial — não escondendo a avaliação. O Dot registra a pendência, chama sua equipe e todo cliente recebe o mesmo convite para avaliar no Google, igual para todos."
      breadcrumbHref="/restaurantes/recuperar-cliente-insatisfeito"
      contextLinks={[
        { href: '/auditoria-gratuita', title: 'Auditoria gratuita da reputação do restaurante', description: 'Veja onde as avaliações e pendências estão pesando hoje.' },
        { href: '/restaurantes', title: 'Filtra.AI para restaurantes', description: 'Reputação, QR na mesa e feedback do salão e do delivery.' },
        { href: '/recuperar-cliente-insatisfeito-whatsapp', title: 'Recuperar cliente insatisfeito no WhatsApp', description: 'O fluxo geral de recuperação, para qualquer empresa.' },
        { href: '/planos', title: 'Planos e preços', description: 'Dot no WhatsApp em todos os planos, de R$ 69,90 a R$ 999,90/mês, com 7 dias de teste.' },
        { href: '/restaurantes/atendimento-whatsapp', title: 'Atendimento no WhatsApp do restaurante', description: 'Cardápio, horário e pendências sem travar o salão.' },
      ]}
      sections={[
        { heading: 'Onde o restaurante perde o cliente', body: 'Pedido trocado, delivery que atrasou uma hora, prato frio, conta com item a mais. O cliente raramente reclama na mesa: ele vai embora calado e conta a história na avaliação do Google. Quando a equipe descobre, já é tarde para resolver — e a resposta pública vira só um pedido de desculpas.' },
        { heading: 'O playbook: ouvir, registrar, resolver', body: 'Com o Dot no WhatsApp oficial, a reclamação chega como pendência, não como conversa perdida. Ele entende o que aconteceu, registra o caso com o contexto (mesa, pedido, horário) e chama a pessoa certa: salão, cozinha ou gerente. Problema simples ele resolve na conversa; caso que pede decisão humana vai para sua equipe com tudo resumido.' },
        { heading: 'E se o cliente não chamar a empresa?', body: 'Quem deixou o número e deu nota baixa, mas não entrou em contato, pode receber um retorno do Dot depois de 24 horas. Esse contato proativo é opcional: só acontece com o consentimento explícito do cliente, com linguagem natural, e hoje está desligado por padrão (gate fechado) até o template ser aprovado na Meta. Sem consentimento, nada é enviado.' },
        { heading: 'Recuperar sem review gating', body: 'Todo cliente recebe o mesmo convite para avaliar no Google, inclusive quem reclamou. Não condicionamos nada à nota: nem desconto em troca de mudar a avaliação, nem convite só para quem está satisfeito. Isso é review gating, proibido pelo Google. A recuperação acontece resolvendo o problema; a avaliação continua sendo escolha livre do cliente.' },
        { heading: 'O que os temas ensinam à operação', body: 'Atraso toda sexta, embalagem que vaza, espera no balcão: as pendências agrupadas por tema mostram onde a operação tropeça. Corrigir a causa vale mais do que responder avaliação por avaliação — e é isso que, com o tempo, melhora a nota sem nenhum truque.' },
        { heading: 'Preço e quotas', body: 'O Dot está em todos os planos, de R$ 69,90 a R$ 999,90 por mês, com 7 dias de teste e quotas de 500 a 11.000 mensagens no WhatsApp por mês. Não prometemos nota nem posição no Google: prometemos que nenhuma reclamação fique sem dono.' },
      ]}
      faq={faq}
    />
  );
}
