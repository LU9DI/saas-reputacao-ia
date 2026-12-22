import type { Metadata } from 'next';
import { SeoLanding } from '../../components/SeoLanding';
import { OG_IMAGE_META } from '../../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Confirmação de consulta pelo WhatsApp | Filtra.AI',
    description: 'Confirme e remarque consultas pelo WhatsApp oficial, com consentimento e template aprovado, sem sobrecarregar a recepção da clínica.',
    alternates: { canonical: 'https://filtraai.com/clinicas/confirmacao-consulta-whatsapp' },
    openGraph: {
      type: 'website',
      url: 'https://filtraai.com/clinicas/confirmacao-consulta-whatsapp',
      siteName: 'Filtra.AI',
      locale: 'pt_BR',
      title: 'Confirmação de consulta pelo WhatsApp | Filtra.AI',
      description: 'Confirme e remarque consultas pelo WhatsApp oficial, com consentimento e template aprovado, sem sobrecarregar a recepção da clínica.',
      images: [OG_IMAGE_META],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Confirmação de consulta pelo WhatsApp | Filtra.AI',
      description: 'Confirme e remarque consultas pelo WhatsApp oficial, com consentimento e template aprovado, sem sobrecarregar a recepção da clínica.',
      images: [OG_IMAGE_META.url],
    },
  };
}

const faq = [
  { question: 'O Dot confirma a consulta direto na minha agenda?', answer: 'Ele registra a confirmação ou o pedido de remarcação e chama sua recepção, que confirma na agenda. Não prometemos integração com sistemas de agendamento de terceiros.' },
  { question: 'Posso mandar lembrete para todos os pacientes?', answer: 'Só para quem consentiu em receber mensagens da clínica, pelo canal oficial e com template aprovado quando estiver fora da janela de 24 horas. Disparo sem consentimento arrisca o bloqueio do número.' },
  { question: 'Isso reduz as faltas em quanto?', answer: 'Não inventamos métrica. Confirmação e remarcação fácil atacam as causas mais comuns de falta — esquecimento e imprevisto — e você mede o efeito na sua própria agenda durante o teste.' },
  { question: 'O paciente que faltou recebe convite de avaliação?', answer: 'Todo paciente recebe o mesmo convite para avaliar no Google, sem seleção por comportamento ou nota. Isso mantém o fluxo dentro das regras do Google.' },
  { question: 'Como confirmar consultas pelo WhatsApp sem ocupar a recepção da clínica o dia inteiro?', answer: 'O Dot recebe a confirmação ou o pedido de remarcação do paciente, registra como pendência e chama sua recepção, que confirma na agenda da clínica. A equipe para de caçar respostas na lista de conversas e trabalha só com o que pede ação.' },
  { question: 'Posso enviar lembrete de consulta pelo WhatsApp para todos os pacientes da clínica?', answer: 'Só para quem consentiu em receber mensagens da clínica, pelo canal oficial. Fora da janela de 24 horas da última mensagem do paciente, o envio exige template aprovado na Meta. Disparo sem consentimento arrisca a restrição do número e irrita quem não pediu contato.' },
  { question: 'O que fazer quando o paciente confirma a consulta mas falta mesmo assim?', answer: 'Registre a falta e entenda o motivo antes de qualquer cobrança: imprevisto, esquecimento e dificuldade de remarcar são causas diferentes. Com confirmação e remarcação fácil pelo WhatsApp, o paciente que não pode ir avisa antes e o horário pode ser reaproveitado.' },
];

export default function ClinicasConfirmacaoConsultaPage() {
  return (
    <SeoLanding
      h1="Confirmação de consulta pelo WhatsApp, sem travar a recepção"
      lead="Resposta direta: a confirmação de consulta pelo WhatsApp funciona quando o paciente consentiu em receber mensagens e a clínica usa o canal oficial, com template aprovado fora da janela de 24 horas. O Dot registra confirmações e pedidos de remarcação como pendências para a recepção confirmar na agenda."
      breadcrumbHref="/clinicas/confirmacao-consulta-whatsapp"
      contextLinks={[
        { href: '/calculadora-nota-google', title: 'Calculadora: quantas avaliações faltam para a nota subir?', description: 'Estime o volume de avaliações novas para a média desejada.' },
        { href: '/clinicas', title: 'Filtra.AI para clínicas', description: 'Reputação e feedback de pacientes na página-mãe da vertical.' },
        { href: '/atendimento-whatsapp-controle-humano', title: 'Controle humano e escalação', description: 'Você escolhe a autonomia; sua equipe entra no caso difícil.' },
        { href: '/planos', title: 'Planos e preços', description: 'Dot no WhatsApp em todos os planos, de R$ 69,90 a R$ 999,90/mês, com 7 dias de teste.' },
        { href: '/clinicas/atendimento-whatsapp', title: 'Atendimento no WhatsApp da clínica', description: 'Convênio, horário e preparo sem sobrecarregar a recepção.' },
      ]}
      sections={[
        { heading: 'Por que o paciente falta', body: 'Esquecimento, imprevisto, dúvida sobre o preparo, medo de ligar para remarcar. A falta sem aviso deixa um horário vazio que outro paciente poderia usar. Confirmar antes, pelo canal que o paciente já usa, reduz o esquecimento e abre espaço para remarcar a tempo — sem prometer um número mágico de redução.' },
        { heading: 'Como o fluxo funciona aqui', body: 'O paciente chama no WhatsApp oficial da clínica para confirmar ou pedir remarcação. O Dot entende o pedido, registra como pendência com o contexto e chama a recepção, que confirma o novo horário na agenda da clínica. Não prometemos integração com seu sistema de agendamento: quem bate o martelo no horário é a sua equipe.' },
        { heading: 'Consentimento e janela de 24 horas', body: 'Mensagem iniciada pela clínica segue as regras da Meta: dentro de 24 horas da última mensagem do paciente, a conversa é livre; fora dessa janela, só com template aprovado e consentimento do paciente para receber esse tipo de aviso. Sem consentimento, não envie lembrete — além de violar a regra, gera bloqueio do número.' },
        { heading: 'Retorno proativo: opcional e desligado por padrão', body: 'O contato proativo do Dot — procurar o cliente que deixou o número e não chamou em 24 horas — é um recurso opcional, com consentimento explícito, linguagem natural e gate desligado por padrão até o template utility ser aprovado na Meta. Ele não é um disparo em massa para a base inteira.' },
        { heading: 'Depois da consulta, o convite é igual para todos', body: 'Todo paciente recebe o mesmo convite para avaliar no Google, tenha comparecido, remarcado ou reclamado. Selecionar quem recebe o convite é review gating, proibido pelo Google. Quem teve problema ganha resolução no WhatsApp, sem esconder a avaliação.' },
        { heading: 'Preço e quotas', body: 'O Dot está em todos os planos, de R$ 69,90 a R$ 999,90 por mês, com 7 dias de teste. As quotas vão de 500 a 11.000 mensagens no WhatsApp por mês, com uma parte reservada a mensagens proativas conforme o plano.' },
      ]}
      faq={faq}
    />
  );
}
