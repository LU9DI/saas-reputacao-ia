import type { Metadata } from 'next';
import { SeoLanding } from '../components/SeoLanding';
import { OG_IMAGE_META } from '../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Recuperar cliente insatisfeito no WhatsApp | Filtra.AI",
    description: "Cliente reclamou? Resolva a pendência no WhatsApp oficial com o Filtra Dot, sem esconder avaliação. Convite ao Google igual para todos, desde R$ 69,90/mês.",
    alternates: { canonical: 'https://filtraai.com/recuperar-cliente-insatisfeito-whatsapp' },
    openGraph: {
      type: 'website',
      url: 'https://filtraai.com/recuperar-cliente-insatisfeito-whatsapp',
      siteName: 'Filtra.AI',
      locale: 'pt_BR',
      title: "Recuperar cliente insatisfeito no WhatsApp | Filtra.AI",
      description: "Cliente reclamou? Resolva a pendência no WhatsApp oficial com o Filtra Dot, sem esconder avaliação. Convite ao Google igual para todos, desde R$ 69,90/mês.",
      images: [OG_IMAGE_META],
    },
    twitter: {
      card: 'summary_large_image',
      title: "Recuperar cliente insatisfeito no WhatsApp | Filtra.AI",
      description: "Cliente reclamou? Resolva a pendência no WhatsApp oficial com o Filtra Dot, sem esconder avaliação. Convite ao Google igual para todos, desde R$ 69,90/mês.",
      images: [OG_IMAGE_META.url],
    },
  };
}

const faq = [
  {
    question: "Como recuperar um cliente insatisfeito pelo WhatsApp?",
    answer: "Em quatro passos: ouvir sem discutir, reconhecer o problema com as palavras do cliente, resolver ou combinar um prazo que a equipe cumpre, e confirmar no fim se resolveu. O Filtra Dot organiza esse fluxo como pendência acompanhável, em vez de reclamação perdida na conversa.",
  },
  {
    question: "Posso pedir para o cliente mudar a avaliação depois de resolver?",
    answer: "Você pode agradecer e deixar o cliente livre. O que não pode é condicionar a resolução, um benefício ou o convite de avaliação à nota. No Filtra, todo cliente recebe o mesmo convite para avaliar no Google, seja qual for a nota — selecionar por nota é review gating, proibido pelo Google.",
  },
  {
    question: "E se o cliente deixou o número mas não chamou a empresa?",
    answer: "O contato proativo do Dot é um recurso opcional, desligado por padrão: quando habilitado, ele só procura o cliente após 24 horas sem contato, com linguagem natural, consentimento e opt-out respeitados, em horário comercial.",
  },
  {
    question: "Quanto custa e o Dot está em qual plano?",
    answer: "O Dot está em todos os planos, a partir de R$ 69,90 por mês, com 7 dias de teste grátis. As quotas vão de 500 a 11.000 mensagens por mês no WhatsApp conforme o plano.",
  },
];

export default function Page() {
  return (
    <SeoLanding
      h1="Recuperar cliente insatisfeito no WhatsApp, resolvendo o problema"
      lead="Resposta direta: quando o cliente está insatisfeito, o Filtra Dot abre um caminho de resolução no WhatsApp oficial — entende o problema, resolve o simples e chama sua equipe no difícil. Sem esconder nota baixa e sem condicionar nada à avaliação no Google."
      breadcrumbHref="/recuperar-cliente-insatisfeito-whatsapp"
      contextLinks={[
        { href: "/atendente-whatsapp", title: "Atendente de IA no WhatsApp", description: "O que o Filtra Dot faz, em linguagem simples." },
        { href: "/atendimento-whatsapp-controle-humano", title: "Controle humano e escalação", description: "A IA resolve o simples e chama sua equipe no difícil." },
        { href: "/avaliacoes-google", title: "Avaliações no Google", description: "Convite igual para todos os clientes, sem filtrar por nota." },
        { href: "/planos", title: "Planos e preços", description: "Dot em todos os planos, a partir de R$ 69,90/mês, com 7 dias de teste." },
        { href: "/pedir-estrela-vs-filtrar", title: "Pedir estrela ou filtrar?", description: "Por que convite igual + recuperação é o caminho conforme." },
      ]}
      sections={[
        {
          heading: "Por que a reclamação no WhatsApp é uma chance, não só um risco",
          body: "Cliente que reclama ainda está falando com você. O risco maior é o silêncio: ele não volta e ainda conta para os outros. Responder rápido, mesmo sem a solução pronta, já muda a conversa — o cliente percebe que foi ouvido e que existe um responsável pelo caso."
        },
        {
          heading: "O fluxo de recuperação, passo a passo",
          body: "1) O cliente conta o problema, no formulário de avaliação ou direto no WhatsApp. 2) Isso vira uma pendência registrada, com tema e urgência, não uma mensagem solta. 3) O Dot resolve o que é simples e escala para sua equipe o que pede uma pessoa, com contexto. 4) Você acompanha até fechar e confirma com o cliente se resolveu. Se ele deixou o número e não chamou em 24 horas, o contato proativo opcional pode procurá-lo com linguagem natural, respeitando consentimento e opt-out."
        },
        {
          heading: "Recuperar sem review gating",
          body: "Recuperação legítima é resolver o problema. O que o Google proíbe é selecionar quem recebe o convite de avaliação conforme a nota, ou condicionar benefício a avaliação positiva. Por isso, no Filtra, o convite ao Google é o mesmo para todos, na mesma tela, e a resolução no WhatsApp acontece em paralelo — nunca como troca pela nota."
        },
        {
          heading: "Limites honestos",
          body: "Nem todo cliente volta, e nenhum sistema sério promete isso. O Dot não importa nem monitora automaticamente avaliações públicas do Google, não apaga avaliação negativa e não promete nota. O que ele faz é garantir que nenhuma reclamação fique sem dono, sem registro e sem resposta."
        },
      ]}
      faq={faq}
    />
  );
}
