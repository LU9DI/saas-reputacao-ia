import type { Metadata } from 'next';
import { SeoLanding } from '../components/SeoLanding';
import { OG_IMAGE_META } from '../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Pendências de clientes no WhatsApp sem esquecer ninguém',
    description: 'Conversa esquecida no WhatsApp vira cliente perdido. Organize pendências com dono, prazo e escalação no painel do Filtra.AI.',
    alternates: { canonical: 'https://filtraai.com/pendencias-whatsapp-clientes' },
    openGraph: {
      type: 'website',
      url: 'https://filtraai.com/pendencias-whatsapp-clientes',
      siteName: 'Filtra.AI',
      locale: 'pt_BR',
      title: 'Pendências de clientes no WhatsApp sem esquecer ninguém',
      description: 'Conversa esquecida no WhatsApp vira cliente perdido. Organize pendências com dono, prazo e escalação no painel do Filtra.AI.',
      images: [OG_IMAGE_META],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Pendências de clientes no WhatsApp sem esquecer ninguém',
      description: 'Conversa esquecida no WhatsApp vira cliente perdido. Organize pendências com dono, prazo e escalação no painel do Filtra.AI.',
      images: [OG_IMAGE_META.url],
    },
  };
}

const faq = [
  { question: 'Qual a diferença para usar o WhatsApp Business comum?', answer: 'No aplicativo comum, a conversa mora num aparelho e some na lista. Aqui, o que pede ação vira pendência com dono e estado, visível para a equipe no painel.' },
  { question: 'O Dot resolve tudo sozinho?', answer: 'Não, e nem deve. Ele resolve o simples, registra o resto e chama sua equipe no caso difícil, no nível de autonomia que você escolher.' },
  { question: 'Cliente que pediu para não receber mensagem é respeitado?', answer: 'Sim. Opt-out e pedido de atendimento humano são honrados, e o contato proativo só existe com consentimento explícito, desligado por padrão.' },
  { question: 'Quanto custa organizar as pendências?', answer: 'Os planos vão de R$ 69,90 a R$ 999,90 por mês, com Dot em todos e 7 dias de teste. O que muda é o volume de mensagens e avaliações.' },
  { question: 'Como não esquecer nenhuma conversa de cliente que ficou pendente no WhatsApp da empresa?', answer: 'Transformando conversa em pendência: cada caso que pede ação ganha dono, estado e retorno acompanhado no painel, em vez de depender da memória de quem viu a mensagem. É isso que o Filtra faz com as conversas que chegam pelo WhatsApp oficial.' },
  { question: 'Qual a diferença entre organizar pendências no WhatsApp e usar o aplicativo comum da empresa?', answer: 'No aplicativo comum, a conversa mora num aparelho e some na lista quando chegam mensagens novas. Com pendências organizadas, o que pede ação fica visível para a equipe, com responsável e histórico, e ninguém precisa caçar a conversa para saber o que falta resolver.' },
  { question: 'Como saber quais problemas de clientes mais se repetem nas conversas do WhatsApp?', answer: 'Com as pendências registradas e classificadas por tema, o painel mostra os assuntos recorrentes — espera, entrega, cobrança, qualidade — em vez de impressões soltas. Você enxerga onde o processo quebra e corrige a causa, não só o caso individual.' },
];

export default function PendenciasWhatsappPage() {
  return (
    <SeoLanding
      h1="Pendências no WhatsApp: nenhuma conversa de cliente esquecida"
      lead="Resposta direta: pendência esquecida no WhatsApp é cliente esperando resposta que nunca vem. No Filtra.AI, cada conversa que pede ação vira uma pendência com dono e acompanhamento no painel, e o Dot chama sua equipe quando o caso precisa de uma pessoa."
      breadcrumbHref="/pendencias-whatsapp-clientes"
      contextLinks={[
        { href: '/calculadora-nota-google', title: 'Quantas avaliações novas a sua nota precisa?', description: 'Calculadora gratuita para planejar a recuperação da média.' },
        { href: '/gestao-de-reputacao-online', title: 'Gestão de reputação online', description: 'Atendimento, feedback e reputação no mesmo fluxo.' },
        { href: '/como-funciona', title: 'Como funciona', description: 'O fluxo completo, do primeiro contato ao convite de avaliação.' },
        { href: '/planos', title: 'Planos e preços', description: 'Dot no WhatsApp em todos os planos, de R$ 69,90 a R$ 999,90/mês, com 7 dias de teste.' },
        { href: '/atendimento-whatsapp-fora-do-horario', title: 'Atendimento fora do horário', description: 'Mensagem da noite registrada para resolver de manhã.' },
      ]}
      sections={[
        { heading: 'Como a pendência se perde', body: 'O cliente pede um retorno, a equipe está ocupada, a conversa desce na lista e ninguém lembra. No celular pessoal de um funcionário, nem a empresa enxerga o que ficou aberto. Dias depois, o cliente cobra — ou avalia mal contando que foi ignorado.' },
        { heading: 'Conversa vira pendência, com dono', body: 'No WhatsApp oficial da empresa, o Dot identifica o que pede ação — reclamação, pedido de retorno, dúvida que ele não resolve — e registra como pendência no painel. Cada pendência tem responsável e estado: aberta, em resolução, resolvida. Nada depende da memória de uma pessoa.' },
        { heading: 'Escalação quando o caso pede gente', body: 'Você escolhe o nível de autonomia do Dot: ele resolve o simples e chama sua equipe no difícil, com o contexto da conversa resumido. Pedido de humano e opt-out do cliente são respeitados na hora.' },
        { heading: 'O painel mostra o que se repete', body: 'Pendências agrupadas por tema revelam a causa: atraso, cobrança, espera, qualidade. Em vez de apagar incêndio conversa a conversa, você corrige o processo que gera a reclamação — e o volume de pendências cai pela causa, não pelo silêncio.' },
        { heading: 'Avaliação no Google, igual para todos', body: 'Resolvida ou não a pendência, todo cliente recebe o mesmo convite para avaliar no Google. Selecionar quem recebe o convite pela nota esperada é review gating, proibido pelo Google. O caminho de resolução existe para todos, sem condicionar nada à avaliação.' },
        { heading: 'Preço e quotas', body: 'O Dot e o painel de pendências estão em todos os planos, de R$ 69,90 a R$ 999,90 por mês, com 7 dias de teste e quotas de 500 a 11.000 mensagens no WhatsApp por mês. Se a cota acabar, o Dot chama sua equipe em vez de deixar o cliente esperando.' },
      ]}
      faq={faq}
    />
  );
}
