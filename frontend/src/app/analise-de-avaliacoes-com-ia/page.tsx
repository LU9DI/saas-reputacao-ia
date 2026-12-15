import type { Metadata } from 'next';
import { SeoLanding } from '../components/SeoLanding';
import { OG_IMAGE_META } from '../lib/socialMetadata';

export async function generateMetadata(): Promise<Metadata> {
  const title = 'Análise de avaliações com IA: padrões e riscos';
  const description = 'Use inteligência artificial para analisar avaliações de clientes, encontrar temas recorrentes, riscos e oportunidades sem depender de leitura manual.';
  const url = 'https://filtraai.com/analise-de-avaliacoes-com-ia';

  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: {
        'pt-BR': url,
        en: 'https://filtraai.com/en/ai-review-analysis',
        es: 'https://filtraai.com/es/analisis-resenas-ia',
        'x-default': url,
      },
    },
    openGraph: {
      title: 'Análise de avaliações com IA e atendimento no WhatsApp',
      description,
      url,
      type: 'website',
      siteName: 'Filtra.AI',
      locale: 'pt_BR',
      images: [OG_IMAGE_META],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [OG_IMAGE_META.url],
    },
  };
}

export default function Page() {
  return (
    <SeoLanding
      h1="Análise de avaliações com IA: transforme reviews em decisões"
      lead="A leitura manual de centenas de avaliações consome tempo e dificulta encontrar recorrências. O Filtra.AI analisa feedback enviado à empresa por link ou QR Code; não importa automaticamente avaliações públicas do Google. A auditoria gratuita também permite analisar avaliações que a empresa inserir manualmente."
      breadcrumbHref="/analise-de-avaliacoes-com-ia"
      contextLinks={[
        { href: '/planos', title: 'Planos e preços', description: 'Dot no WhatsApp em todos os planos, a partir de R$ 69,90/mês, com 7 dias de teste.' },
        { href: '/atendente-whatsapp', title: 'Filtra Dot no WhatsApp', description: 'Atendente de IA no WhatsApp oficial, em todos os planos, que resolve pendências e chama sua equipe quando precisa.' },
        { href: '/avaliacoes-google', title: 'Gestão de avaliações Google', description: 'Entenda temas e padrões do feedback com IA e resolva pendências no WhatsApp com o Dot. Não importamos reviews do Google automaticamente.' },
        { href: '/gestao-de-feedback', title: 'Feedback de clientes', description: 'Conecte comentários a decisões.' },
        { href: '/gestao-de-reputacao-online', title: 'Gestão de reputação online', description: 'Transforme padrões em ações.' },
        { href: '/monitoramento-reputacao-online', title: 'Monitoramento de reputação', description: 'Acompanhe mudanças e recorrências.' },
        { href: '/filtra-ai', title: 'Filtra.AI', description: 'Conheça a plataforma.' },
        { href: '/auditoria-gratuita', title: 'Auditoria gratuita', description: 'Comece com um diagnóstico.' },
        { href: '/agencias', title: 'Gestão de reputação para agências de SEO local', description: 'Use análise de avaliações como parte de uma oferta recorrente.' },
        { href: '/blog/seo-local-avaliacoes-local-pack', title: 'Pacotes de SEO local', description: 'Entenda como análise e reputação complementam SEO local.' },
        { href: '/metodologia', title: 'Metodologia do Filtra.AI', description: 'Como a classificação funciona e quais são os limites.' },
        { href: '/glossario', title: 'Glossário de reputação online', description: 'Definições curtas dos termos da análise.' },
      ]}
      sections={[
        {
          heading: 'Atendimento no WhatsApp com o Filtra Dot',
          body: 'O Filtra Dot é um atendente de IA no WhatsApp oficial da empresa, incluído em todos os planos. Ele responde o cliente, resolve pendências simples e chama uma pessoa da equipe quando o caso pede. No fim, todo cliente recebe o mesmo convite para avaliar no Google, seja qual for a nota: sem esconder nota baixa e sem forçar nota alta. Cliente insatisfeito ganha um caminho de resolução no WhatsApp, e a avaliação pública continua sendo escolha dele.'
        },
        { heading: 'Como analisar avaliações com IA passo a passo', body: 'Para usar o Filtra.AI continuamente, convide clientes a enviar feedback privado pelo link ou QR Code da empresa. A plataforma organiza notas e comentários recebidos. Para uma análise pontual de avaliações públicas já existentes, a auditoria gratuita aceita que a empresa cole o conteúdo manualmente. A plataforma não importa reviews do Google automaticamente.' },
        { heading: 'Análise de reviews com IA para operações multilocais', body: 'Quando existem várias unidades, a análise pode mostrar temas comuns à rede e problemas concentrados em locais específicos. Essa separação ajuda a decidir o que precisa de uma ação central e o que deve ser tratado localmente.' },
        { heading: 'O que medir depois da análise', body: 'Não pare no resumo gerado. Registre temas prioritários, responsáveis, ações e evolução nos ciclos seguintes. O ganho aparece quando a análise muda uma decisão ou reduz um problema recorrente.' },
        { heading: 'O que a análise de avaliações revela', body: 'Além da nota, os comentários podem revelar padrões de atendimento, tempo de espera, qualidade, preço, produto, ambiente e comunicação. A primeira função da análise é transformar texto disperso em temas que possam ser comparados.' },
        { heading: 'Como a IA ajuda', body: 'A IA pode classificar sentimento, agrupar assuntos, resumir recorrências e destacar mudanças. Isso reduz o tempo gasto procurando sinais e deixa a equipe mais livre para interpretar contexto e decidir.' },
        { heading: 'Da avaliação individual ao padrão', body: 'Um comentário isolado pode ser ruído ou um caso importante. Quando o mesmo tema aparece repetidamente, em períodos ou unidades diferentes, ele passa a ser uma evidência mais forte para a gestão.' },
        { heading: 'Riscos de reputação e oportunidades', body: 'Reclamações recorrentes indicam possíveis pontos de atrito. Elogios frequentes podem revelar diferenciais que merecem ser preservados ou comunicados. A análise organiza os dois lados da experiência.' },
        { heading: 'IA não substitui o contexto humano', body: 'Classificações automáticas podem interpretar mal ironia, contexto ou situações específicas. Por isso, o melhor uso é como camada de triagem e inteligência, mantendo revisão humana quando a decisão depende do caso.' },
        { heading: 'Como transformar insights em ação', body: 'Escolha os temas prioritários, associe cada um a uma equipe responsável, defina uma ação verificável e acompanhe as avaliações seguintes. O valor do insight aparece quando ele produz melhoria mensurável.' },
        { heading: 'Indicadores para acompanhar', body: 'Observe volume de avaliações, distribuição por nota, temas recorrentes, frequência das reclamações, evolução por período e diferenças entre unidades. A combinação mostra onde a empresa está avançando e onde precisa intervir.' },
      ]}
      faq={[
        {
          question: 'Como a IA analisa avaliações?',
          answer: 'A IA pode classificar sentimento, agrupar temas e resumir recorrências em grandes volumes de comentários. Ela funciona como camada de triagem; a interpretação final continua com a equipe, que conhece o contexto.',
        },
        {
          question: 'A IA acerta sempre?',
          answer: 'Não. Ironia, gírias regionais, contexto do negócio e comentários curtos podem ser mal interpretados. Por isso a classificação é apoio à decisão e casos sensíveis devem passar por revisão humana.',
        },
        {
          question: 'A IA responde avaliações do Google automaticamente?',
          answer: 'Não. O Filtra.AI sugere respostas e tags para feedback recebido pela plataforma; a equipe aprova, edita ou descarta a sugestão. O produto não publica respostas no Perfil da Empresa do Google.',
        },
        {
          question: 'Preciso enviar dados pessoais para a análise?',
          answer: 'Não. A análise é sobre o conteúdo do feedback e da avaliação. Evite inserir dados pessoais ou informações sensíveis desnecessárias e siga a política de privacidade.',
        },
        {
          question: 'A análise substitui a leitura manual?',
          answer: 'Não. Ela prioriza o que merece atenção e reduz trabalho repetitivo, mas não substitui o julgamento de quem entende da operação. O ganho está em direcionar a leitura, não em eliminá-la.',
        },
      ]}
    />
  );
}
