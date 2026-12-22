import type { Metadata } from 'next';
import { SeoLanding } from '../../components/SeoLanding';
import { OG_IMAGE_META } from '../../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Atendimento no WhatsApp para clínicas | Filtra Dot',
    description: 'Dot atende no WhatsApp oficial da clínica: convênio, horário e preparo de exame, sem diagnóstico, chamando a recepção quando precisa.',
    alternates: { canonical: 'https://filtraai.com/clinicas/atendimento-whatsapp' },
    openGraph: {
      type: 'website',
      url: 'https://filtraai.com/clinicas/atendimento-whatsapp',
      siteName: 'Filtra.AI',
      locale: 'pt_BR',
      title: 'Atendimento no WhatsApp para clínicas | Filtra Dot',
      description: 'Dot atende no WhatsApp oficial da clínica: convênio, horário e preparo de exame, sem diagnóstico, chamando a recepção quando precisa.',
      images: [OG_IMAGE_META],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Atendimento no WhatsApp para clínicas | Filtra Dot',
      description: 'Dot atende no WhatsApp oficial da clínica: convênio, horário e preparo de exame, sem diagnóstico, chamando a recepção quando precisa.',
      images: [OG_IMAGE_META.url],
    },
  };
}

const faq = [
  { question: 'O Dot agenda consulta sozinho?', answer: 'Ele recebe o pedido, registra a pendência e chama sua recepção para confirmar na agenda da clínica. Não prometemos integração com seu sistema de agendamento: quem confirma o horário é a sua equipe.' },
  { question: 'Ele responde dúvida sobre sintoma ou exame?', answer: 'Não faz diagnóstico nem interpreta resultado. Dúvida clínica vai para um profissional da sua equipe; o Dot cuida das informações administrativas aprovadas por você.' },
  { question: 'Paciente insatisfeito também recebe o convite do Google?', answer: 'Recebe o mesmo convite que todos. Junto, tem o caminho de resolução no WhatsApp. Esconder o convite de quem avaliou mal é review gating e o Google proíbe.' },
  { question: 'Quanto custa para uma clínica pequena?', answer: 'Os planos vão de R$ 69,90 a R$ 999,90 por mês, com Dot em todos e 7 dias de teste. O que muda é o volume de mensagens e avaliações.' },
  { question: 'Como organizar o atendimento de pacientes no WhatsApp sem sobrecarregar a recepção da clínica?', answer: 'O Dot responde as informações administrativas aprovadas por você — horário, endereço, convênios atendidos e orientações frequentes — e registra pedidos de agendamento e remarcação como pendências. A recepção confirma na agenda e entra só nos casos que precisam de uma pessoa.' },
  { question: 'O atendimento automático no WhatsApp pode responder dúvidas sobre sintomas e resultados de exames?', answer: 'Não deve. O Dot não faz diagnóstico nem interpreta resultado: dúvida clínica é encaminhada a um profissional da sua equipe. A automação cuida do administrativo, com as informações que a clínica aprovou, e o cuidado com o paciente continua humano.' },
  { question: 'Como pedir avaliação no Google para pacientes da clínica sem selecionar só os satisfeitos?', answer: 'Com o mesmo convite para todos, por QR na recepção ou link, sem depender da experiência relatada. Quem teve problema recebe também o caminho de resolução no WhatsApp. Selecionar quem é convidado pela satisfação esperada é review gating, proibido pelo Google.' },
];

export default function ClinicasAtendimentoWhatsappPage() {
  return (
    <SeoLanding
      h1="Atendimento no WhatsApp para clínicas, com a recepção no controle"
      lead="Resposta direta: o Filtra Dot atende no WhatsApp oficial da clínica, responde dúvidas de convênio, horário, endereço e preparo, registra pendências e chama sua recepção quando o caso pede uma pessoa. Ele não faz diagnóstico. Todo paciente recebe o mesmo convite para avaliar no Google, igual para todos."
      breadcrumbHref="/clinicas/atendimento-whatsapp"
      contextLinks={[
        { href: '/auditoria-gratuita', title: 'Auditoria gratuita de avaliações da clínica', description: 'Diagnóstico inicial de reputação antes de automatizar o atendimento.' },
        { href: '/clinicas', title: 'Filtra.AI para clínicas', description: 'A página-mãe da vertical: reputação e feedback de pacientes.' },
        { href: '/atendente-whatsapp', title: 'Atendente de IA no WhatsApp', description: 'O que o Dot faz em qualquer empresa, em linguagem simples.' },
        { href: '/planos', title: 'Planos e preços', description: 'Dot no WhatsApp em todos os planos, de R$ 69,90 a R$ 999,90/mês, com 7 dias de teste.' },
        { href: '/clinicas/confirmacao-consulta-whatsapp', title: 'Confirmação de consulta no WhatsApp', description: 'Confirmar e remarcar sem sobrecarregar a recepção.' },
      ]}
      sections={[
        { heading: 'A recepção não dá conta do WhatsApp', body: 'Paciente pergunta se aceita o convênio, qual o preparo do exame, onde fica a clínica, se o resultado já saiu. São dezenas de mensagens repetidas por dia, e a recepção precisa atender quem está na sala, o telefone e o WhatsApp ao mesmo tempo. Mensagem sem resposta vira paciente que procura outra clínica.' },
        { heading: 'O que o Dot responde na clínica', body: 'Com as informações da sua clínica, o Dot responde o repetitivo: convênios aceitos, horários, endereço, documentos para trazer e orientações de preparo que a sua equipe aprovou. O que ele não sabe ou não deve responder vira pendência para a recepção, com o contexto da conversa — nada fica perdido no celular de alguém.' },
        { heading: 'Limite claro: nada de diagnóstico', body: 'O Dot não interpreta sintoma, não indica tratamento e não substitui o profissional de saúde. Dúvida clínica, urgência ou qualquer caso sensível é escalado para uma pessoa da equipe. Em emergência, a orientação é procurar atendimento de urgência, não conversar com uma IA.' },
        { heading: 'Dados de saúde e LGPD', body: 'Conversa de paciente pede cuidado redobrado. O atendimento acontece no WhatsApp oficial da empresa, com registro das pendências no painel e acesso controlado pela sua equipe. Colete só o necessário, informe o paciente sobre o uso dos dados e mantenha a política de privacidade acessível — a LGPD trata dado de saúde como sensível.' },
        { heading: 'Avaliação no Google, igual para todos', body: 'Depois do atendimento, todo paciente recebe o mesmo convite para avaliar no Google, tenha ficado satisfeito ou não. Selecionar quem recebe o convite é review gating, proibido pelo Google. Quem teve problema ganha um caminho de resolução no WhatsApp, sem esconder a avaliação.' },
        { heading: 'Preço e quotas', body: 'O Dot está em todos os planos, de R$ 69,90 a R$ 999,90 por mês, com 7 dias de teste e quotas de 500 a 11.000 mensagens no WhatsApp por mês. Se a cota acabar, o Dot chama sua recepção em vez de deixar o paciente sem resposta.' },
      ]}
      faq={faq}
    />
  );
}
