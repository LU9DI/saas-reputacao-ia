import type { Metadata } from 'next';
import { SeoLanding } from '../components/SeoLanding';
import { OG_IMAGE_META } from '../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Atendimento no WhatsApp com controle humano | Filtra.AI",
    description: "IA no WhatsApp oficial que resolve o simples e chama sua equipe no caso difícil. Você escolhe o nível de autonomia. Dot em todos os planos, desde R$ 69,90/mês.",
    alternates: { canonical: 'https://filtraai.com/atendimento-whatsapp-controle-humano' },
    openGraph: {
      type: 'website',
      url: 'https://filtraai.com/atendimento-whatsapp-controle-humano',
      siteName: 'Filtra.AI',
      locale: 'pt_BR',
      title: "Atendimento no WhatsApp com controle humano | Filtra.AI",
      description: "IA no WhatsApp oficial que resolve o simples e chama sua equipe no caso difícil. Você escolhe o nível de autonomia. Dot em todos os planos, desde R$ 69,90/mês.",
      images: [OG_IMAGE_META],
    },
    twitter: {
      card: 'summary_large_image',
      title: "Atendimento no WhatsApp com controle humano | Filtra.AI",
      description: "IA no WhatsApp oficial que resolve o simples e chama sua equipe no caso difícil. Você escolhe o nível de autonomia. Dot em todos os planos, desde R$ 69,90/mês.",
      images: [OG_IMAGE_META.url],
    },
  };
}

const faq = [
  {
    question: "A IA pode atender sem ninguém da equipe acompanhar?",
    answer: "Você escolhe o nível de autonomia do Dot. Ele pode resolver pendências simples e chamar uma pessoa da equipe quando o caso é sensível, confuso ou foge do combinado. Tudo fica registrado para você acompanhar no painel.",
  },
  {
    question: "O que acontece quando o cliente pede para falar com uma pessoa?",
    answer: "O atendimento é escalado para a sua equipe, com o contexto da conversa, para o cliente não precisar repetir tudo. Pedido de humano não é tratado como obstáculo: é um caminho normal do fluxo.",
  },
  {
    question: "Isso funciona no WhatsApp oficial da empresa?",
    answer: "Sim. O Dot trabalha na WhatsApp Business Platform (API oficial da Meta), não em número pessoal nem em automação não oficial que coloca o número em risco de bloqueio.",
  },
  {
    question: "Quanto custa e o Dot está em qual plano?",
    answer: "O Dot está em todos os planos, a partir de R$ 69,90 por mês, com 7 dias de teste grátis. As quotas vão de 500 a 11.000 mensagens por mês no WhatsApp conforme o plano; conversa e monitoramento ampliados entram a partir do plano Ultra.",
  },
  {
    question: "A IA esconde avaliação negativa do Google?",
    answer: "Não. Todo cliente recebe o mesmo convite para avaliar no Google, seja qual for a nota. Selecionar quem recebe o convite é review gating, proibido pelo Google. O caminho do cliente insatisfeito é a resolução no WhatsApp, sem esconder a avaliação.",
  },
];

export default function Page() {
  return (
    <SeoLanding
      h1="Atendimento no WhatsApp com IA — e sua equipe no controle"
      lead="Resposta direta: o Filtra Dot atende no WhatsApp oficial da empresa, resolve pendências simples e chama uma pessoa da sua equipe quando o caso pede. Você escolhe o nível de autonomia; a IA não decide sozinha o que não deve."
      breadcrumbHref="/atendimento-whatsapp-controle-humano"
      contextLinks={[
        { href: "/atendente-whatsapp", title: "Atendente de IA no WhatsApp", description: "O que o Filtra Dot faz, em linguagem simples." },
        { href: "/recuperar-cliente-insatisfeito-whatsapp", title: "Recuperar cliente insatisfeito", description: "Como transformar reclamação em pendência resolvida." },
        { href: "/planos", title: "Planos e preços", description: "Dot em todos os planos, a partir de R$ 69,90/mês, com 7 dias de teste." },
        { href: "/como-funciona", title: "Como funciona", description: "O fluxo completo, do primeiro contato ao convite de avaliação." },
        { href: "/gestao-de-reputacao-online", title: "Gestão de reputação online", description: "Atendimento, feedback e reputação no mesmo fluxo." },
      ]}
      sections={[
        {
          heading: "O problema: automatizar sem perder o controle",
          body: "Pequena e média empresa vive um dilema: responder rápido no WhatsApp exige gente o tempo todo, mas deixar um robô solto falando com cliente assusta — e com razão. Menu engessado irrita, resposta errada vira reclamação pública e ninguém sabe o que a automação prometeu."
        },
        {
          heading: "Como o controle humano funciona aqui",
          body: "O Dot resolve o que é simples e conhecido: entender a pendência, responder com as informações da empresa e registrar o caso. Quando o assunto é sensível, envolve dinheiro, prazo ou exceção — ou quando o cliente pede uma pessoa — ele escala para a sua equipe com o contexto da conversa. Você define o nível de autonomia e acompanha pendências, temas e resultados no painel."
        },
        {
          heading: "Comparação honesta: menu, equipe só humana ou agente com escalação",
          body: "Chatbot de menu é barato, mas só responde o que está no roteiro e prende o cliente em opções. Equipe 100% humana dá controle total, mas não responde fora do horário e custa caro para demanda repetitiva. Agente de IA com escalação fica no meio: responde na hora o simples, chama gente no difícil e deixa registro de tudo. Se o seu volume é baixo e cada caso é único, talvez você nem precise de IA — o teste de 7 dias serve para medir isso no seu caso."
        },
        {
          heading: "Limites honestos",
          body: "O Dot não importa nem monitora automaticamente avaliações públicas do Google e não promete nota, posição nem venda. Ele também não substitui a decisão da sua equipe em casos sensíveis: a função dele é resolver o simples rápido e colocar a pessoa certa no caso difícil, com contexto."
        },
      ]}
      faq={faq}
    />
  );
}
