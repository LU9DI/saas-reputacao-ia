import type { Metadata } from 'next';
import { SeoLanding } from '../components/SeoLanding';
import { OG_IMAGE_META } from '../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Atendimento e avaliações Google para salões de beleza',
    description: 'O Dot atende no WhatsApp oficial do salão e resolve pendências; o convite para avaliar no Google é neutro, igual para todas, por QR Code ou link.',
    alternates: { canonical: 'https://filtraai.com/saloes' },
    openGraph: {
      type: 'website',
      url: 'https://filtraai.com/saloes',
      siteName: 'Filtra.AI',
      locale: 'pt_BR',
      title: 'Atendimento e avaliações Google para salões de beleza',
      description: 'O Dot atende no WhatsApp oficial do salão e resolve pendências; o convite para avaliar no Google é neutro, igual para todas, por QR Code ou link.',
      images: [OG_IMAGE_META],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Atendimento e avaliações Google para salões de beleza',
      description: 'O Dot atende no WhatsApp oficial do salão e resolve pendências; o convite para avaliar no Google é neutro, igual para todas, por QR Code ou link.',
      images: [OG_IMAGE_META.url],
    },
  };
}

const faq = [
  { question: 'O Dot marca horário direto na agenda do salão?', answer: 'Ele recebe o pedido, registra a pendência e chama sua equipe para confirmar. Não prometemos integração com sistemas de agendamento de terceiros.' },
  { question: 'Posso pedir avaliação só para cliente satisfeita?', answer: 'Não. O convite é igual para todas, sem seleção por nota e sem benefício em troca. Selecionar é review gating, proibido pelo Google.' },
  { question: 'Funciona para salão de uma profissional só?', answer: 'Sim. O Dot responde o repetitivo enquanto você atende e só chama você quando o caso precisa de uma pessoa.' },
  { question: 'Quanto custa?', answer: 'De R$ 69,90 a R$ 999,90 por mês, com Dot em todos os planos e 7 dias de teste. O que muda é o volume de mensagens e avaliações.' },
];

export default function SaloesPage() {
  return (
    <SeoLanding
      h1="Reputação no Google para salões de beleza"
      lead="Resposta direta: o Filtra Dot atende no WhatsApp oficial do salão para dúvidas de serviço e preço e registro de pendências; convite neutro para avaliar no Google, igual para todas, por QR Code ou link — sem esconder nota baixa e sem forçar nota alta."
      breadcrumbHref="/saloes"
      contextLinks={[
        { href: '/planos', title: 'Planos e preços', description: 'Dot no WhatsApp em todos os planos, de R$ 69,90 a R$ 999,90/mês, com 7 dias de teste.' },
        { href: '/saloes/atendimento-whatsapp', title: 'Atendimento no WhatsApp do salão', description: 'Serviço, preço e remarcação sem parar o atendimento.' },
        { href: '/saloes/pedir-avaliacao-google', title: 'Pedir avaliação no Google no salão', description: 'QR no balcão e convite neutro, igual para todas.' },
        { href: '/atendente-whatsapp', title: 'Atendente de IA no WhatsApp', description: 'O que o Dot faz em qualquer empresa, em linguagem simples.' },
        { href: '/avaliacoes-google', title: 'Avaliações no Google', description: 'Convite igual para todos os clientes, sem filtrar por nota.' },
        { href: '/gestao-de-reputacao-online', title: 'Gestão de reputação online', description: 'Atendimento, feedback e reputação no mesmo fluxo.' },
      ]}
      sections={[
        { heading: 'A cliente escolhe salão pela avaliação', body: 'Quem procura salão novo compara nota, fotos e comentários recentes. Cliente satisfeita raramente avalia sozinha; cliente que não gostou do resultado, quase sempre. Sem um convite no momento certo, a nota pública conta só metade da história.' },
        { heading: 'Atendimento no WhatsApp com o Filtra Dot', body: 'O Dot é um atendente de IA no WhatsApp oficial, incluído em todos os planos. Ele responde serviço, preço e profissional, registra pedidos de horário e remarcação como pendências e chama sua equipe para confirmar na agenda. Não prometemos integração com sistemas de agendamento de terceiros.' },
        { heading: 'Convite igual para todas', body: 'Depois do atendimento, toda cliente recebe o mesmo convite para avaliar no Google — QR no balcão ou link, fora do WhatsApp — tenha amado ou não o resultado. O WhatsApp fica só para recuperação e resolução de pendências. Selecionar quem recebe o convite é review gating, proibido pelo Google. Quem não gostou ganha resolução no WhatsApp, sem esconder a avaliação.' },
        { heading: 'Retorno sem spam', body: 'O contato proativo para quem deixou o número e não chamou em 24 horas é opcional, só com consentimento explícito, em linguagem natural, e está desligado por padrão (gate fechado) até o template ser aprovado na Meta. Nada de disparo em massa para a base.' },
        { heading: 'Temas para levar à operação', body: 'Espera, preço, profissional e duração do resultado: as pendências e o feedback agrupados mostram onde o salão perde cliente. Corrigir a causa melhora a nota com o tempo, sem truque e sem promessa de resultado.' },
        { heading: 'Preço e quotas', body: 'Os planos vão de R$ 69,90 a R$ 999,90 por mês, com Dot em todos, 7 dias de teste e quotas de 500 a 11.000 mensagens no WhatsApp por mês. Comece por um espelho piloto e meça o retorno na primeira semana.' },
      ]}
      faq={faq}
    />
  );
}
