import type { Metadata } from 'next';
import { SeoLanding } from '../../components/SeoLanding';
import { OG_IMAGE_META } from '../../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Atendimento no WhatsApp para salão de beleza',
    description: 'Dot atende no WhatsApp oficial do salão: serviço, preço e profissional, registra remarcação e chama sua equipe quando precisa.',
    alternates: { canonical: 'https://filtraai.com/saloes/atendimento-whatsapp' },
    openGraph: {
      type: 'website',
      url: 'https://filtraai.com/saloes/atendimento-whatsapp',
      siteName: 'Filtra.AI',
      locale: 'pt_BR',
      title: 'Atendimento no WhatsApp para salão de beleza',
      description: 'Dot atende no WhatsApp oficial do salão: serviço, preço e profissional, registra remarcação e chama sua equipe quando precisa.',
      images: [OG_IMAGE_META],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Atendimento no WhatsApp para salão de beleza',
      description: 'Dot atende no WhatsApp oficial do salão: serviço, preço e profissional, registra remarcação e chama sua equipe quando precisa.',
      images: [OG_IMAGE_META.url],
    },
  };
}

const faq = [
  { question: 'O Dot marca o horário direto na agenda?', answer: 'Ele recebe o pedido, registra a pendência e chama sua equipe para confirmar na agenda do salão. Não prometemos integração com sistemas de agendamento de terceiros.' },
  { question: 'Funciona para salão pequeno, de uma profissional só?', answer: 'Sim. É para quem atende e responde ao mesmo tempo: o Dot responde o repetitivo na hora e só chama você quando o caso precisa de uma pessoa.' },
  { question: 'Cliente que não gostou do resultado recebe o convite?', answer: 'Recebe o mesmo convite que todas, junto com o caminho de resolução no WhatsApp. Esconder o convite de quem avaliou mal é review gating e o Google proíbe.' },
  { question: 'Quanto custa para um salão?', answer: 'Os planos vão de R$ 69,90 a R$ 999,90 por mês, com Dot em todos e 7 dias de teste. O que muda é o volume de mensagens e avaliações.' },
  { question: 'Como responder clientes do salão no WhatsApp enquanto estou atendendo outra cliente?', answer: 'O Dot responde o repetitivo na hora — serviços, preços informados por você, endereço e horário — e registra pedidos de horário como pendências. Você confirma na agenda quando terminar o atendimento, sem deixar a cliente esperando e sem interromper quem está na cadeira.' },
  { question: 'Vale a pena usar atendimento automático no WhatsApp em um salão de uma profissional só?', answer: 'É justamente para esse caso: quem atende e responde ao mesmo tempo perde cliente quando a mensagem fica sem resposta. O Dot cobre a conversa repetitiva e só chama você quando o caso precisa de uma pessoa; o teste de 7 dias mostra se funciona no seu volume.' },
  { question: 'Como pedir avaliação no Google para clientes do salão sem selecionar quem elogiou o resultado?', answer: 'Ofereça o mesmo convite a todas, por QR no balcão ou link, tenha a cliente elogiado ou reclamado. Quem não gostou do resultado ganha, em paralelo, o caminho de resolução no WhatsApp. Selecionar o convite pela satisfação esperada é review gating, proibido pelo Google.' },
];

export default function SaloesAtendimentoWhatsappPage() {
  return (
    <SeoLanding
      h1="Atendimento no WhatsApp para salão de beleza, sem parar o atendimento"
      lead="Resposta direta: o Filtra Dot atende no WhatsApp oficial do salão, responde dúvidas de serviço, preço e profissional, registra pedidos de horário e remarcação como pendências e chama sua equipe para confirmar. Todo cliente recebe o mesmo convite para avaliar no Google, igual para todos."
      breadcrumbHref="/saloes/atendimento-whatsapp"
      contextLinks={[
        { href: '/gerador-qr-code-avaliacao-google', title: 'Gerador gratuito de QR para avaliação do salão', description: 'QR no espelho e no balcão, convite igual para todas as clientes.' },
        { href: '/saloes', title: 'Filtra.AI para salões de beleza', description: 'A página-mãe da vertical: reputação e retorno de clientes.' },
        { href: '/atendente-whatsapp', title: 'Atendente de IA no WhatsApp', description: 'O que o Dot faz em qualquer empresa, em linguagem simples.' },
        { href: '/planos', title: 'Planos e preços', description: 'Dot no WhatsApp em todos os planos, de R$ 69,90 a R$ 999,90/mês, com 7 dias de teste.' },
        { href: '/saloes/pedir-avaliacao-google', title: 'Pedir avaliação no Google no salão', description: 'QR no balcão e convite neutro, igual para todos.' },
      ]}
      sections={[
        { heading: 'A mensagem chega no meio do atendimento', body: 'Quem está com a tesoura ou o pincel na mão não consegue responder o WhatsApp. A cliente quer saber o preço da escova, se a profissional dela tem horário sábado, quanto dura a progressiva. Sem resposta rápida, ela chama o salão da esquina — e o horário vago continua vago.' },
        { heading: 'O que o Dot responde no salão', body: 'Com as informações do seu salão, o Dot responde serviço, preço, duração e profissional, além de horário de funcionamento e endereço. Pedido de horário e remarcação viram pendência registrada, e sua equipe confirma na agenda. Não prometemos integração com seu sistema de agendamento: quem confirma é uma pessoa do salão.' },
        { heading: 'Retorno de manutenção sem spam', body: 'Progressiva, coloração e unha têm ciclo de retorno. Em vez de disparo em massa, o contato proativo do Dot é opcional, só com consentimento explícito da cliente, em linguagem natural, e está desligado por padrão (gate fechado) até o template ser aprovado na Meta. Sem consentimento, nenhuma mensagem é enviada.' },
        { heading: 'Avaliação no Google, igual para todos', body: 'Depois do atendimento, toda cliente recebe o mesmo convite para avaliar no Google, tenha amado ou não o resultado. Selecionar quem recebe o convite é review gating, proibido pelo Google. Quem não gostou ganha um caminho de resolução no WhatsApp, sem esconder a avaliação.' },
        { heading: 'Temas que voltam no painel', body: 'Espera, preço percebido, profissional específico, resultado que não durou: as pendências agrupadas mostram onde o salão perde cliente. Corrigir a causa vale mais do que pedir avaliação só para quem saiu sorrindo.' },
        { heading: 'Preço e quotas', body: 'O Dot está em todos os planos, de R$ 69,90 a R$ 999,90 por mês, com 7 dias de teste e quotas de 500 a 11.000 mensagens no WhatsApp por mês. Se a cota acabar, o Dot chama sua equipe em vez de deixar a cliente sem resposta.' },
      ]}
      faq={faq}
    />
  );
}
