import type { Metadata } from 'next';
import { SeoLanding } from '../components/SeoLanding';
import { OG_IMAGE_META } from '../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Cliente sem resposta no WhatsApp fora do horário',
    description: 'Mensagem fora do horário não precisa esperar até amanhã: o Dot responde, coleta a pendência e chama sua equipe no caso urgente.',
    alternates: { canonical: 'https://filtraai.com/atendimento-whatsapp-fora-do-horario' },
    openGraph: {
      type: 'website',
      url: 'https://filtraai.com/atendimento-whatsapp-fora-do-horario',
      siteName: 'Filtra.AI',
      locale: 'pt_BR',
      title: 'Cliente sem resposta no WhatsApp fora do horário',
      description: 'Mensagem fora do horário não precisa esperar até amanhã: o Dot responde, coleta a pendência e chama sua equipe no caso urgente.',
      images: [OG_IMAGE_META],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Cliente sem resposta no WhatsApp fora do horário',
      description: 'Mensagem fora do horário não precisa esperar até amanhã: o Dot responde, coleta a pendência e chama sua equipe no caso urgente.',
      images: [OG_IMAGE_META.url],
    },
  };
}

const faq = [
  { question: 'Preciso deixar alguém de plantão?', answer: 'Não para o atendimento inicial. O Dot responde o simples e registra o resto para a manhã; plantão humano só se você quiser cobertura para urgências reais.' },
  { question: 'A mensagem de ausência do WhatsApp não basta?', answer: 'Ela avisa, mas não responde nem registra. O cliente continua sem saber o preço, o prazo ou se o problema dele foi anotado — e procura outra empresa.' },
  { question: 'O Dot responde de madrugada com que informações?', answer: 'Com as que você aprovou: horário, endereço, serviços, preços e orientações frequentes. O que ele não sabe vira pendência para sua equipe, com o contexto da conversa.' },
  { question: 'Quanto custa atender fora do horário?', answer: 'O Dot está em todos os planos, de R$ 69,90 a R$ 999,90 por mês, com quotas de 500 a 11.000 mensagens no WhatsApp. Não há taxa separada por horário.' },
  { question: 'O que acontece com as mensagens de clientes que chegam no WhatsApp fora do horário comercial?', answer: 'Com o Dot, elas são respondidas com as informações aprovadas pela sua empresa e o que pede ação vira pendência registrada para a equipe. Sem isso, a mensagem espera até a manhã seguinte — e o cliente, muitas vezes, já chamou outra empresa.' },
  { question: 'Preciso contratar alguém para responder o WhatsApp da empresa durante a noite e nos fins de semana?', answer: 'Não para o atendimento inicial. O Dot responde o simples fora do horário e registra o resto com o contexto da conversa para sua equipe retomar. Plantão humano continua sendo opção para urgências reais, não requisito para não deixar cliente sem resposta.' },
  { question: 'Mensagem automática de ausência do WhatsApp Business resolve o atendimento fora do horário?', answer: 'Ela só avisa que você está fora: não responde preço, prazo nem registra o problema do cliente. Atendimento fora do horário de verdade responde o que dá para responder e transforma o restante em pendência acompanhável, em vez de conversa esquecida.' },
];

export default function ForaDoHorarioPage() {
  return (
    <SeoLanding
      h1="Cliente sem resposta fora do horário: o que fazer no WhatsApp"
      lead="Resposta direta: fora do horário, o cliente não precisa ficar sem resposta até o dia seguinte. Fora do horário comercial, o Filtra Dot responde o simples no WhatsApp oficial, registra a pendência para a equipe tratar no próximo período de atendimento e escala o caso urgente conforme a configuração da empresa — sem prometer atendimento humano 24 horas. Todo cliente recebe o mesmo convite para avaliar no Google, igual para todos."
      breadcrumbHref="/atendimento-whatsapp-fora-do-horario"
      contextLinks={[
        { href: '/auditoria-gratuita', title: 'Auditoria gratuita do atendimento e da reputação', description: 'Descubra quantas conversas e avaliações ficam sem resposta.' },
        { href: '/atendente-whatsapp', title: 'Atendente de IA no WhatsApp', description: 'O que o Dot faz em qualquer empresa, em linguagem simples.' },
        { href: '/planos', title: 'Planos e preços', description: 'Dot no WhatsApp em todos os planos, de R$ 69,90 a R$ 999,90/mês, com 7 dias de teste.' },
        { href: '/pendencias-whatsapp-clientes', title: 'Pendências de clientes no WhatsApp', description: 'Nenhuma conversa esquecida: dono, prazo e escalação.' },
        { href: '/atendimento-whatsapp-controle-humano', title: 'Controle humano e escalação', description: 'Você escolhe a autonomia; sua equipe entra no caso difícil.' },
      ]}
      sections={[
        { heading: 'A mensagem das 22h decide a compra das 9h', body: 'Boa parte das mensagens de clientes chega fora do horário comercial: à noite, no almoço, no fim de semana. Quem responde primeiro — mesmo que seja só para acolher e registrar o pedido — sai na frente de quem só aparece no dia seguinte com um bom dia genérico.' },
        { heading: 'Ausência automática não resolve', body: 'A mensagem de ausência do WhatsApp Business avisa que você está fora, mas não responde a dúvida, não registra a pendência e não separa o urgente do que pode esperar. O cliente lê, desiste e chama outra empresa. Aviso não é atendimento.' },
        { heading: 'Como o Dot cobre a madrugada', body: 'O Dot responde com as informações da sua empresa — horário, endereço, preço, prazo — e, quando o caso pede uma pessoa, registra a pendência com o contexto para a equipe resolver de manhã, já sabendo quem é o cliente e o que ele precisa. Caso urgente segue a regra de escalação que você definir.' },
        { heading: 'Custo e canal oficial', body: 'O atendimento acontece na API oficial do WhatsApp, com as regras da Meta: conversa iniciada pelo cliente tem janela de 24 horas para resposta livre. Nos planos do Filtra, as quotas vão de 500 a 11.000 mensagens por mês, de R$ 69,90 a R$ 999,90, com Dot em todos os planos e 7 dias de teste.' },
        { heading: 'Avaliação no Google, igual para todos', body: 'Quem foi atendido fora do horário recebe o mesmo convite para avaliar no Google que qualquer outro cliente, tenha ficado satisfeito ou não. Selecionar quem recebe o convite é review gating, proibido pelo Google.' },
        { heading: 'Limites honestos', body: 'O Dot não promete resolver de madrugada o que depende da sua operação: ele acolhe, informa e registra com dono e contexto. A promessa é ninguém ficar sem resposta — não que tudo se resolva sozinho às 3h da manhã.' },
      ]}
      faq={faq}
    />
  );
}
