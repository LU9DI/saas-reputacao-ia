import type { Metadata } from 'next';
import { SeoLanding } from '../components/SeoLanding';
import { IndiceData } from '../components/IndiceData';
import { OG_IMAGE_META } from '../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Atendimento e avaliações Google para clínicas',
    description: 'O Dot atende pacientes no WhatsApp oficial, resolve pendências; o convite para avaliar no Google é neutro, igual para todos, por QR Code ou link. Planos a partir de R$ 69,90/mês.',
    alternates: { canonical:'https://filtraai.com/clinicas', languages:{ 'pt-BR':'https://filtraai.com/clinicas', en:'https://filtraai.com/en/clinics', es:'https://filtraai.com/es/clinicas', 'x-default':'https://filtraai.com/clinicas' } },
    openGraph: { title:'Avaliações Google para clínicas: reputação e feedback', description:'Entenda o papel das avaliações Google na reputação de clínicas e organize o feedback de pacientes com o Filtra.AI.', url:'https://filtraai.com/clinicas', type:'website',
      images: [OG_IMAGE_META],
    },
  };
}

export default function ClinicasPage() {
  return (
    <SeoLanding
      h1="Avaliações Google para clínicas: reputação e feedback"
      lead="A reputação de uma clínica depende da experiência percebida em cada etapa. O Filtra.AI organiza feedback de pacientes, avaliações e temas recorrentes para a equipe entender o que precisa de atenção."
      breadcrumbHref="/clinicas"
      contextLinks={[
        { href: '/planos', title: 'Planos e preços', description: 'Dot no WhatsApp em todos os planos, a partir de R$ 69,90/mês, com 7 dias de teste.' },
        { href: '/atendente-whatsapp', title: 'Filtra Dot no WhatsApp', description: 'Atendente de IA no WhatsApp oficial, em todos os planos, que resolve pendências e chama sua equipe quando precisa.' },
        { href: '/gestao-de-reputacao-online', title: 'Gestão de reputação para clínicas', description: 'Organize avaliações, respostas e melhoria contínua.' },
        { href: '/avaliacoes-google', title: 'Avaliações Google', description: 'Acompanhe avaliações e sinais públicos.' },
        { href: '/gestao-de-feedback', title: 'Feedback de pacientes', description: 'Transforme opiniões em insumos para a operação.' },
        { href: '/analise-de-avaliacoes-com-ia', title: 'Análise com IA', description: 'Encontre temas recorrentes em escala.' },
        { href: '/blog/clinica-checklist-avaliacoes-google', title: 'Checklist de avaliações para clínicas', description: 'Guia prático para organizar o processo.' },
        { href: '/blog/reputacao-online-clinicas', title: 'Reputação online para clínicas', description: 'Aprofunde a leitura de avaliações e feedback de pacientes.' },
        { href: '/blog/seo-local-avaliacoes-local-pack', title: 'SEO local e avaliações', description: 'Conecte reputação, avaliações e descoberta local no Google.' },
        { href: '/filtra-ai', title: 'Conheça a Filtra.AI', description: 'Gestão de reputação, avaliações e feedback com IA.' },
        { href: '/clinicas/atendimento-whatsapp', title: 'Atendimento no WhatsApp da clínica', description: 'Convênio, horário e preparo, sem diagnóstico e com a recepção no controle.' },
        { href: '/clinicas/confirmacao-consulta-whatsapp', title: 'Confirmação de consulta no WhatsApp', description: 'Confirmar e remarcar com consentimento, sem sobrecarregar a recepção.' },
      ]}
      sections={[
        {
          heading: 'Atendimento no WhatsApp com o Filtra Dot',
          body: 'O Filtra Dot é um atendente de IA no WhatsApp oficial da empresa, incluído em todos os planos. Ele responde o cliente, resolve pendências simples e chama uma pessoa da equipe quando o caso pede. No fim, todo cliente recebe o mesmo convite para avaliar no Google, seja qual for a nota: sem esconder nota baixa e sem forçar nota alta. Cliente insatisfeito ganha um caminho de resolução no WhatsApp, e a avaliação pública continua sendo escolha dele.'
        },
        {
          heading: 'A jornada do paciente gera sinais',
          body: 'Recepção, agendamento, tempo de espera, comunicação, atendimento, retorno e acompanhamento podem aparecer nas avaliações. A nota resume a experiência; os comentários ajudam a explicar o motivo.'
        },
        {
          heading: 'Como organizar avaliações Google',
          body: 'Crie um fluxo simples para que pacientes possam deixar feedback depois de um ponto natural da jornada. Links diretos e QR Codes reduzem fricção, enquanto o acompanhamento sistemático evita que avaliações relevantes passem despercebidas.'
        },
        {
          heading: 'Feedback privado e melhoria operacional',
          body: 'Nem todo atrito precisa começar como uma crise pública. Feedback estruturado ajuda a identificar problemas de processo, comunicação ou espera e a encaminhá-los para a equipe responsável antes que se tornem recorrentes.'
        },
        {
          heading: 'Análise de avaliações com IA',
          body: 'Quando uma clínica recebe muitos comentários, a IA pode agrupar temas como atendimento, espera, clareza, cordialidade e organização. Isso acelera a triagem e dá ao gestor uma visão mais clara das recorrências.'
        },
        {
          heading: 'Multi-unidade sem perder contexto',
          body: 'Redes de clínicas precisam separar problemas específicos de uma unidade daqueles que aparecem em vários endereços. Comparar temas e tendência por unidade ajuda a priorizar a intervenção certa.'
        },
        {
          heading: 'Respostas e relacionamento',
          body: 'Responder avaliações faz parte do relacionamento público, mas a resposta precisa estar ligada à realidade do atendimento. O histórico de feedback ajuda a criar respostas mais contextualizadas e a identificar quando existe um problema estrutural.'
        },
        {
          heading: 'O que acompanhar toda semana',
          body: 'Além da média, acompanhe volume novo, distribuição por nota, temas recorrentes, mudanças na percepção e diferenças entre unidades. A meta é transformar esses sinais em ações verificáveis e acompanhar se o padrão melhora.'
        },
        {
          heading: 'Como escolher uma operação de avaliações Google para clínicas',
          body: 'Uma rotina útil começa com linha de base, responsáveis e cadência. A equipe pode acompanhar novas avaliações, nota, recência, temas de atendimento, espera e comunicação, além de comparar unidades quando necessário. O objetivo é transformar avaliações em decisões de experiência do paciente, não apenas perseguir uma nota.',
        },

      ]}
      afterSections={<IndiceData segmento="clinicas" />}
      faq={[
        {
          question: 'Como uma clínica pode organizar as avaliações Google?',
          answer: 'Comece com um fluxo simples: convide o paciente a deixar feedback após um ponto natural do atendimento, acompanhe novas avaliações e classifique os temas recorrentes. A nota é o resumo; os comentários mostram o que corrigir.',
        },
        {
          question: 'Posso pedir avaliação aos pacientes?',
          answer: 'Sim, desde que o convite seja neutro e oferecido a todos, sem recompensa, pressão ou seleção de quem está satisfeito. Regras éticas e de publicidade profissional também se aplicam à comunicação da clínica.',
        },
        {
          question: 'Avaliações de pacientes podem conter dados sensíveis?',
          answer: 'Podem. Comentários sobre saúde, procedimentos ou atendimento exigem cuidado: não reproduza dados pessoais em respostas públicas e trate o conteúdo conforme a LGPD e as obrigações profissionais da clínica.',
        },
        {
          question: 'O que acompanhar toda semana?',
          answer: 'Volume novo, distribuição por nota, temas como espera, comunicação e cordialidade, avaliações sem resposta e diferenças entre unidades. A meta é agir sobre causas, não apenas acompanhar a média.',
        },
        {
          question: 'O Filtra.AI substitui a equipe da clínica?',
          answer: 'Não. A IA organiza temas e sugere respostas; a equipe revisa, decide e assume a comunicação. Casos sensíveis devem ser tratados por quem conhece o contexto do paciente.',
        },
      ]}
    />
  );
}
