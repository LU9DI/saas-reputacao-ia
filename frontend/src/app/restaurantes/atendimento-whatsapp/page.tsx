import type { Metadata } from 'next';
import { SeoLanding } from '../../components/SeoLanding';
import { OG_IMAGE_META } from '../../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Atendimento no WhatsApp para restaurantes | Filtra Dot',
    description: 'Dot atende no WhatsApp oficial do restaurante: cardápio, horário e pendências da mesa ou do delivery, chamando sua equipe quando precisa.',
    alternates: { canonical: 'https://filtraai.com/restaurantes/atendimento-whatsapp' },
    openGraph: {
      type: 'website',
      url: 'https://filtraai.com/restaurantes/atendimento-whatsapp',
      siteName: 'Filtra.AI',
      locale: 'pt_BR',
      title: 'Atendimento no WhatsApp para restaurantes | Filtra Dot',
      description: 'Dot atende no WhatsApp oficial do restaurante: cardápio, horário e pendências da mesa ou do delivery, chamando sua equipe quando precisa.',
      images: [OG_IMAGE_META],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Atendimento no WhatsApp para restaurantes | Filtra Dot',
      description: 'Dot atende no WhatsApp oficial do restaurante: cardápio, horário e pendências da mesa ou do delivery, chamando sua equipe quando precisa.',
      images: [OG_IMAGE_META.url],
    },
  };
}

const faq = [
  { question: 'O Dot recebe pedidos pelo WhatsApp?', answer: 'Ele atende a conversa e registra pendências, mas não substitui seu PDV nem sua plataforma de delivery. O pedido continua no canal que você já usa; o Dot garante que nenhuma dúvida ou problema fique sem resposta.' },
  { question: 'Funciona para restaurante pequeno, com equipe enxuta?', answer: 'Sim. É justamente para quem não tem uma pessoa só para o WhatsApp: o Dot responde o repetitivo na hora e só chama sua equipe quando o caso precisa de uma pessoa.' },
  { question: 'O cliente insatisfeito também recebe o convite do Google?', answer: 'Recebe o mesmo convite que todos, sem exceção. Junto, ele tem o caminho de resolução no WhatsApp. Esconder o convite de quem deu nota baixa é review gating e o Google proíbe.' },
  { question: 'Quanto custa para um restaurante?', answer: 'Os planos vão de R$ 69,90 a R$ 999,90 por mês, com Dot incluído em todos e 7 dias de teste. O que muda é o volume de mensagens e avaliações por mês.' },
  { question: 'Como responder clientes do restaurante no WhatsApp durante o horário de pico?', answer: 'O Dot responde na hora o repetitivo — horário, endereço, formas de pagamento e dúvidas frequentes do cardápio — usando as informações aprovadas pela sua empresa. O que pede decisão, como uma pendência da mesa ou do delivery, vira registro com contexto e chama a pessoa certa da equipe, sem travar quem está no salão ou na cozinha.' },
  { question: 'Vale a pena automatizar o WhatsApp de um restaurante pequeno sem equipe dedicada?', answer: 'Vale quando a alternativa é mensagem sem resposta. O Dot cobre a conversa repetitiva e organiza as pendências no painel; sua equipe entra só no caso que precisa de uma pessoa. Você testa por 7 dias e mede na sua operação se o fluxo funciona para o seu volume.' },
  { question: 'Como pedir avaliação no Google para clientes do restaurante sem selecionar quem gostou?', answer: 'Ofereça o mesmo convite a todos, por QR na mesa ou link, tenha o cliente elogiado ou reclamado. Quem teve problema ganha, em paralelo, o caminho de resolução no WhatsApp. Selecionar quem recebe o convite pela satisfação esperada é review gating, proibido pelo Google.' },
];

export default function RestaurantesAtendimentoWhatsappPage() {
  return (
    <SeoLanding
      h1="Atendimento no WhatsApp para restaurantes, sem travar o salão"
      lead="Resposta direta: o Filtra Dot atende no WhatsApp oficial do restaurante, responde dúvidas de cardápio e horário, registra pendências da mesa ou do delivery e chama sua equipe quando o caso pede uma pessoa. No fim, todo cliente recebe o mesmo convite para avaliar no Google, igual para todos."
      breadcrumbHref="/restaurantes/atendimento-whatsapp"
      contextLinks={[
        { href: '/gerador-qr-code-avaliacao-google', title: 'QR Code gratuito para pedir avaliação no Google', description: 'Gere o código do balcão e convide todos os clientes do mesmo jeito.' },
        { href: '/restaurantes', title: 'Filtra.AI para restaurantes', description: 'A página-mãe da vertical: reputação, QR na mesa e feedback do salão.' },
        { href: '/atendente-whatsapp', title: 'Atendente de IA no WhatsApp', description: 'O que o Dot faz em qualquer empresa, em linguagem simples.' },
        { href: '/planos', title: 'Planos e preços', description: 'Dot no WhatsApp em todos os planos, de R$ 69,90 a R$ 999,90/mês, com 7 dias de teste.' },
        { href: '/restaurantes/recuperar-cliente-insatisfeito', title: 'Cliente insatisfeito no restaurante', description: 'Pedido errado ou atraso: como recuperar sem esconder a avaliação.' },
      ]}
      sections={[
        { heading: 'O problema no horário de pico', body: 'Na hora do almoço, o WhatsApp do restaurante mistura tudo: dúvida de cardápio, pedido de reserva, reclamação de atraso e gente perguntando se já abriu. Quem está no salão ou na cozinha não consegue responder na hora, e a mensagem sem resposta vira cliente que desiste — ou que avalia mal depois.' },
        { heading: 'O que o Dot resolve no restaurante', body: 'O Dot responde o repetitivo com as informações da sua empresa: horário de funcionamento, endereço, formas de pagamento e dúvidas frequentes do cardápio. Quando surge uma pendência — um item que faltou no delivery, uma conta com erro, um cliente esperando retorno — ele registra o caso, tenta resolver o simples e chama a pessoa certa da equipe, com o contexto da conversa.' },
        { heading: 'Mesa, balcão e delivery no mesmo fluxo', body: 'O cliente da mesa, o do balcão e o do delivery chamam pelo mesmo número oficial. Cada conversa vira uma pendência acompanhável no painel, em vez de se perder no celular de um funcionário. Você enxerga o que está aberto, o que foi resolvido e quais temas se repetem: espera, tempero, embalagem, entrega.' },
        { heading: 'Limites honestos', body: 'O Dot não substitui seu PDV, seu sistema de pedidos nem a plataforma de delivery: ele não lança pedido na cozinha nem promete tempo de entrega por conta própria. Pedido e reserva continuam nos canais que você já usa; o Dot cuida da conversa, da pendência e do retorno ao cliente.' },
        { heading: 'Avaliação no Google, igual para todos', body: 'Depois do atendimento, todo cliente recebe o mesmo convite para avaliar no Google, tenha dado nota alta ou baixa. Não escondemos nota baixa nem forçamos nota alta — selecionar quem recebe o convite é review gating, proibido pelo Google. Quem teve problema ganha um caminho de resolução no WhatsApp, e a avaliação pública continua sendo escolha dele.' },
        { heading: 'Preço e quotas', body: 'O Dot está em todos os planos, de R$ 69,90 a R$ 999,90 por mês, com 7 dias de teste. As quotas de mensagens no WhatsApp vão de 500 a 11.000 por mês conforme o plano; se a cota acabar, o Dot chama uma pessoa da sua equipe em vez de deixar o cliente sem resposta.' },
      ]}
      faq={faq}
    />
  );
}
