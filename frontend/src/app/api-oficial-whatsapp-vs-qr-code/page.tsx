import type { Metadata } from 'next';
import { SeoLanding } from '../components/SeoLanding';
import { OG_IMAGE_META } from '../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'API oficial do WhatsApp vs QR code não oficial',
    description: 'API oficial ou automação por QR code? Entenda risco de bloqueio, janela de 24 horas, templates e custo antes de escolher.',
    alternates: { canonical: 'https://filtraai.com/api-oficial-whatsapp-vs-qr-code' },
    openGraph: {
      type: 'website',
      url: 'https://filtraai.com/api-oficial-whatsapp-vs-qr-code',
      siteName: 'Filtra.AI',
      locale: 'pt_BR',
      title: 'API oficial do WhatsApp vs QR code não oficial',
      description: 'API oficial ou automação por QR code? Entenda risco de bloqueio, janela de 24 horas, templates e custo antes de escolher.',
      images: [OG_IMAGE_META],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'API oficial do WhatsApp vs QR code não oficial',
      description: 'API oficial ou automação por QR code? Entenda risco de bloqueio, janela de 24 horas, templates e custo antes de escolher.',
      images: [OG_IMAGE_META.url],
    },
  };
}

const faq = [
  { question: 'Automação por QR code é proibida?', answer: 'Os termos do WhatsApp não autorizam automação não oficial em massa, e o número pode ser restringido ou banido. Para empresa que depende do canal, o risco não compensa.' },
  { question: 'Na API oficial posso mandar mensagem para qualquer pessoa?', answer: 'Não. Fora da janela de 24 horas da última mensagem do cliente, só com template aprovado e consentimento. É a regra que mantém o canal livre de spam.' },
  { question: 'Preciso trocar de número para usar a API oficial?', answer: 'A migração do número para a plataforma oficial segue o processo da Meta e pode exigir verificações. Vale planejar a troca em vez de descobrir o bloqueio no meio da operação.' },
  { question: 'Quanto custa o Dot na API oficial?', answer: 'Os planos vão de R$ 69,90 a R$ 999,90 por mês, com Dot em todos, 7 dias de teste e quotas de 500 a 11.000 mensagens no WhatsApp.' },
  { question: 'Quais são os riscos de automatizar o WhatsApp da empresa por QR code não oficial?', answer: 'Os termos do WhatsApp não autorizam automação não oficial, e o número pode ser restringido ou banido sem aviso, no meio da operação. Para empresa que depende do canal para vender e atender, perder o número custa mais que a economia da gambiarra.' },
  { question: 'Como funciona a janela de vinte e quatro horas na API oficial do WhatsApp?', answer: 'Depois da última mensagem do cliente, abre-se uma janela de 24 horas para responder livremente. Fora dela, a empresa só envia template aprovado na Meta e para quem consentiu em receber contato. É a regra que mantém o canal oficial livre de spam.' },
  { question: 'Preciso trocar o número da empresa para usar a API oficial do WhatsApp?', answer: 'A migração do número para a plataforma oficial segue o processo da Meta e pode exigir verificações da empresa. Vale planejar a troca com antecedência, em vez de descobrir um bloqueio do número atual no meio do atendimento aos clientes.' },
];

export default function ApiOficialVsQrPage() {
  return (
    <SeoLanding
      h1="API oficial do WhatsApp ou QR code não oficial: qual escolher"
      lead="Resposta direta: para atender cliente de forma estável, a API oficial do WhatsApp é o caminho seguro — é o canal que a Meta autoriza para empresas. Automação por QR code não oficial simula um celular conectado e pode ter o número bloqueado. O Filtra Dot trabalha só na API oficial."
      breadcrumbHref="/api-oficial-whatsapp-vs-qr-code"
      contextLinks={[
        { href: '/gerador-qr-code-avaliacao-google', title: 'QR Code de avaliação é outra coisa: gere o seu grátis', description: 'Não confunda QR de avaliação com QR de conexão do WhatsApp.' },
        { href: '/atendente-whatsapp', title: 'Atendente de IA no WhatsApp', description: 'O Dot no canal oficial, em todos os planos.' },
        { href: '/planos', title: 'Planos e preços', description: 'Dot no WhatsApp em todos os planos, de R$ 69,90 a R$ 999,90/mês, com 7 dias de teste.' },
        { href: '/atendimento-whatsapp-controle-humano', title: 'Controle humano e escalação', description: 'Autonomia escolhida por você, com sua equipe no controle.' },
        { href: '/pendencias-whatsapp-clientes', title: 'Pendências de clientes no WhatsApp', description: 'Dono, prazo e escalação para nenhuma conversa se perder.' },
      ]}
      sections={[
        { heading: 'O que é cada um', body: 'Na API oficial, sua empresa usa a plataforma do WhatsApp Business autorizada pela Meta, com número verificado e regras claras. Na automação por QR code, um programa se conecta como se fosse o WhatsApp Web do seu celular e envia mensagens por você — um uso que os termos do WhatsApp não autorizam para automação em massa.' },
        { heading: 'Risco de bloqueio do número', body: 'Esse é o ponto decisivo. Número que usa automação não oficial pode ser restringido ou banido, e você perde o canal onde os clientes te chamam — às vezes o número de anos da empresa. Na API oficial, seguindo as regras de consentimento e qualidade, o número trabalha dentro do que a Meta permite.' },
        { heading: 'Janela de 24 horas e templates', body: 'Na API oficial, quando o cliente chama, abre uma janela de 24 horas para conversar livremente. Fora dela, a empresa só inicia conversa com template aprovado pela Meta e consentimento do cliente. Parece burocracia, mas é o que separa atendimento de spam — e protege seu número.' },
        { heading: 'Custo: onde cada um cobra', body: 'A automação por QR costuma parecer mais barata no começo, até o bloqueio custar o canal inteiro. Na API oficial, a Meta cobra por conversa conforme a categoria, e plataformas como o Filtra incluem quotas de mensagens no plano: aqui, de 500 a 11.000 mensagens por mês, em planos de R$ 69,90 a R$ 999,90, com Dot em todos.' },
        { heading: 'Quando o QR ainda aparece', body: 'Para uso pessoal ou teste rápido, muita gente começa pelo QR. Para atendimento de cliente, recuperação de insatisfeito e convite de avaliação — onde perder o número significa perder a operação — o canal oficial é a escolha responsável.' },
        { heading: 'Avaliação no Google, igual para todos', body: 'Seja qual for o canal, a regra do Google não muda: todo cliente recebe o mesmo convite para avaliar, sem selecionar por nota. No Filtra, o convite vai por QR ou link, fora do WhatsApp; o WhatsApp oficial fica só para recuperação e resolução de pendências, com registro de cada uma.' },
      ]}
      faq={faq}
    />
  );
}
