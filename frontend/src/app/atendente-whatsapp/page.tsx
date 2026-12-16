import type { Metadata } from 'next';
import { SeoLanding } from '../components/SeoLanding';
import { OG_IMAGE_META } from '../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Atendente de IA no WhatsApp para empresas | Filtra Dot',
    description: 'O Filtra Dot atende no WhatsApp oficial, resolve pendências; o convite para avaliar no Google é neutro, igual para todos, por QR Code ou link. Em todos os planos, desde R$ 69,90/mês.',
    alternates: { canonical: 'https://filtraai.com/atendente-whatsapp' },
    openGraph: {
      type: 'website',
      url: 'https://filtraai.com/atendente-whatsapp',
      siteName: 'Filtra.AI',
      locale: 'pt_BR',
      title: 'Atendente de IA no WhatsApp para empresas | Filtra Dot',
      description: 'Cliente atendido, problema resolvido: Dot no WhatsApp oficial em todos os planos, com convite neutro ao Google.',
      images: [OG_IMAGE_META],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Atendente de IA no WhatsApp para empresas | Filtra Dot',
      description: 'Dot no WhatsApp oficial em todos os planos, a partir de R$ 69,90/mês.',
      images: [OG_IMAGE_META.url],
    },
  };
}

const faq = [
  {
    question: 'O que é o Filtra Dot?',
    answer: 'É um atendente de IA que trabalha no WhatsApp oficial da empresa. Ele responde o cliente, resolve pendências simples e chama uma pessoa da equipe quando o caso pede. Está incluído em todos os planos do Filtra.AI.',
  },
  {
    question: 'Quanto custa o atendente de WhatsApp?',
    answer: 'Os planos começam em R$ 69,90 por mês, com 7 dias de teste grátis. As quotas de mensagens no WhatsApp vão de 500 a 11.000 por mês conforme o plano.',
  },
  {
    question: 'O Dot pede avaliação no Google só para cliente satisfeito?',
    answer: 'Não. Todo cliente recebe o mesmo convite para avaliar no Google, seja qual for a nota. Selecionar quem recebe o convite é review gating, proibido pelo Google. Quem está insatisfeito ganha um caminho de resolução no WhatsApp, sem esconder a avaliação.',
  },
  {
    question: 'E se o cliente não entrar em contato?',
    answer: 'Se o cliente deixou o número e não chamou a empresa em 24 horas, o Dot pode entrar em contato de forma proativa, com linguagem natural, respeitando consentimento e opt-out.',
  },
];

export default function Page() {
  return (
    <SeoLanding
      h1="Atendente de IA no WhatsApp que resolve o problema do cliente"
      lead="O cliente chama no WhatsApp, o Filtra Dot resolve a pendência e você acompanha tudo no painel. No fim, todo cliente recebe o mesmo convite para avaliar no Google — sem esconder nota baixa e sem forçar nota alta."
      breadcrumbHref="/atendente-whatsapp"
      contextLinks={[
        { href: '/planos', title: 'Planos e preços', description: 'Dot no WhatsApp em todos os planos, a partir de R$ 69,90/mês, com 7 dias de teste.' },
        { href: '/gestao-de-reputacao-online', title: 'Gestão de reputação online', description: 'Atendimento, feedback e reputação no mesmo fluxo.' },
        { href: '/como-funciona', title: 'Como funciona', description: 'O fluxo completo em linguagem simples.' },
        { href: '/avaliacoes-google', title: 'Avaliações no Google', description: 'Convite igual para todos os clientes, sem filtrar por nota.' },
        { href: '/atendimento-whatsapp-controle-humano', title: 'Controle humano e escalação', description: 'Você escolhe a autonomia; sua equipe entra no caso difícil.' },
        { href: '/recuperar-cliente-insatisfeito-whatsapp', title: 'Recuperar cliente insatisfeito', description: 'Reclamação vira pendência resolvida, sem esconder avaliação.' },
        { href: '/auditoria-gratuita', title: 'Auditoria gratuita', description: 'Comece com um diagnóstico da sua reputação.' },
        { href: '/atendimento-whatsapp-fora-do-horario', title: 'Atendimento fora do horário', description: 'Mensagem da noite respondida e registrada para a manhã.' },
        { href: '/pendencias-whatsapp-clientes', title: 'Pendências de clientes no WhatsApp', description: 'Nenhuma conversa esquecida: dono, prazo e escalação.' },
        { href: '/api-oficial-whatsapp-vs-qr-code', title: 'API oficial vs QR code não oficial', description: 'Risco de bloqueio, janela de 24 horas e custo comparados.' },
      ]}
      sections={[
        {
          heading: 'Como funciona, em três passos',
          body: '1) O cliente chama no WhatsApp oficial da empresa. 2) O Dot entende o problema, resolve o que é simples e chama sua equipe quando precisa de uma pessoa. 3) Você acompanha pendências, temas e resultados no painel. Se o cliente deixou o número e não chamou em 24 horas, o Dot pode procurar o cliente com linguagem natural, respeitando consentimento e opt-out.'
        },
        {
          heading: 'Avaliação no Google, igual para todos',
          body: 'Todo cliente recebe o mesmo convite para avaliar no Google, seja qual for a nota. Não escondemos nota baixa nem forçamos nota alta: isso é review gating e o Google proíbe. O que o Filtra faz é resolver o problema antes — cliente bem atendido avalia melhor por conta própria.'
        },
        {
          heading: 'Para quem é',
          body: 'Clínicas, restaurantes, hotéis, franquias, agências e qualquer empresa que atende cliente no WhatsApp e quer responder rápido sem contratar uma equipe maior. O Dot está em todos os planos; o que muda é o volume de mensagens, de 500 a 11.000 por mês.'
        },
        {
          heading: 'Para pequenas e médias empresas',
          body: 'Se a sua empresa recebe mensagens o dia todo e a equipe é enxuta, o Dot responde na hora o que é repetitivo e libera as pessoas para o que importa. Você escolhe o nível de autonomia: ele resolve o simples e chama sua equipe no caso difícil, com o contexto da conversa. Diferente de chatbot de menu, ele entende o problema em linguagem natural; diferente de automação não oficial, trabalha na API oficial da Meta, sem colocar seu número em risco.'
        },
        {
          heading: 'Limites honestos',
          body: 'O Dot não importa nem monitora automaticamente avaliações públicas do Google e não promete nota nem posição. Ele resolve pendências e organiza o feedback que os clientes enviam à empresa; a avaliação pública continua sendo escolha do cliente.'
        },
      ]}
      faq={faq}
    />
  );
}
