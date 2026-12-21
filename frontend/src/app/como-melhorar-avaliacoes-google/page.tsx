import type { Metadata } from 'next';
import { SeoLanding } from '../components/SeoLanding';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Como melhorar avaliações no Google sem filtrar clientes',
  description:
    'Melhore a experiência, resolva pendências no WhatsApp e convide todo cliente a avaliar no Google, igual para todos. Sem gating e sem promessa de nota.',
  alternates: {
    canonical: 'https://filtraai.com/como-melhorar-avaliacoes-google',
    languages: {
      'pt-BR': 'https://filtraai.com/como-melhorar-avaliacoes-google',
      en: 'https://filtraai.com/en/improve-google-reviews',
      es: 'https://filtraai.com/es/mejorar-resenas-google',
      'x-default': 'https://filtraai.com/como-melhorar-avaliacoes-google',
    },
  },
  };
}

export default function Page() {
  return (
    <SeoLanding
      h1="Como melhorar as avaliações Google da sua empresa"
      lead="Melhorar a reputação começa pela experiência e por um processo consistente de coleta de feedback. Veja como transformar esse processo em rotina."
      breadcrumbHref="/como-melhorar-avaliacoes-google"
      contextLinks={[
        { href: '/planos', title: 'Planos e preços', description: 'Dot no WhatsApp em todos os planos, a partir de R$ 69,90/mês, com 7 dias de teste.' },
        { href: '/atendente-whatsapp', title: 'Filtra Dot no WhatsApp', description: 'Atendente de IA no WhatsApp oficial, em todos os planos, que resolve pendências e chama sua equipe quando precisa.' },
        { href: '/filtra-ai', title: 'Filtra.AI', description: 'Gestão de reputação, avaliações Google e feedback com IA.' },
        { href: '/avaliacoes-google', title: 'Avaliações Google', description: 'Organize avaliações e feedback.' },
        { href: '/gestao-de-reputacao-online', title: 'Gestão de reputação online', description: 'Estruture uma rotina contínua.' },
        { href: '/blog/whatsapp-pedir-estrela-vs-filtrar-qr', title: 'WhatsApp ou QR Code para pedir avaliações', description: 'Compare canais e escolha o que reduz fricção sem pressionar o cliente.' },
        { href: '/blog/qr-code-balcao-reviews', title: 'QR Code no balcão', description: 'Veja como colocar o convite no ponto de contato da experiência.' },
        { href: '/gerador-qr-code-avaliacao-google', title: 'Gerador gratuito de QR Code de avaliação', description: 'Cole o link do Perfil da Empresa e baixe o QR para balcão, mesa ou caixa, sem cadastro.' },
        { href: '/calculadora-nota-google', title: 'Calculadora de nota do Google', description: 'Simule quantas avaliações novas uma meta de nota exigiria, sem confundir simulação com promessa.' },
        { href: '/blog/gestao-reputacao-online-guia', title: 'Guia de gestão de reputação online', description: 'Processo completo: regras do Google, fluxo pós-atendimento, indicadores e plano de 30 dias.' },
      ]}
      sections={[
        {
          heading: 'Atendimento no WhatsApp com o Filtra Dot',
          body: 'O Filtra Dot é um atendente de IA no WhatsApp oficial da empresa, incluído em todos os planos. Ele responde o cliente, resolve pendências simples e chama uma pessoa da equipe quando o caso pede. No fim, todo cliente recebe o mesmo convite para avaliar no Google, seja qual for a nota: sem esconder nota baixa e sem forçar nota alta. Cliente insatisfeito ganha um caminho de resolução no WhatsApp, e a avaliação pública continua sendo escolha dele.'
        },
        { heading: 'Comece pela experiência', body: 'Mais pedidos de avaliação não compensam problemas recorrentes. Antes de acelerar a coleta, identifique os pontos da jornada que mais geram atrito.' },
        { heading: 'Reduza a fricção para avaliar', body: 'Links diretos, QR codes e chamadas no momento certo tornam o processo simples para quem já decidiu compartilhar a experiência.' },
        { heading: 'Peça no momento adequado', body: 'O melhor momento é aquele em que a experiência ainda está fresca, sem pressão e sem condicionar benefícios a uma nota positiva.' },
        { heading: 'Use críticas como sinal operacional', body: 'Quando um problema aparece repetidamente, registre o tema, encaminhe para o responsável e acompanhe se o padrão diminui nas avaliações seguintes.' },
        { heading: 'Meça qualidade além de volume', body: 'Quantidade é útil, mas também importa a consistência dos temas, a diversidade dos comentários e a evolução da percepção ao longo do tempo.' },
        { heading: 'Peça a todos, sem selecionar pela nota', body: 'O convite deve alcançar clientes reais de forma ampla, não apenas quem demonstrou satisfação. Selecionar clientes pela nota esperada distorce a amostra e pode contrariar as políticas das plataformas. Se a empresa quer tratar um problema, ofereça um canal privado sem impedir que o cliente publique sua opinião.' },
        { heading: 'O que evitar no convite', body: 'Evite comprar avaliações, criar perfis falsos, oferecer brindes ou descontos em troca de nota, pressionar durante o atendimento e prometer benefícios para quem avaliar. Também vale evitar mensagens genéricas em massa: um convite claro, no momento certo, tende a gerar comentários mais úteis.' },
        { heading: 'Como medir se a rotina funcionou', body: 'Acompanhe volume novo de avaliações, proporção de avaliações respondidas, temas recorrentes e evolução da percepção em períodos comparáveis. A nota média isolada pode esconder mudanças: um tema crítico pode cair sem que a média se mova muito. Registre as ações e observe as avaliações seguintes.' },
        { heading: 'Checklist da primeira semana', body: 'Coloque QR ou link em um ponto de contato real (mesa, recepção, caixa ou WhatsApp), use um convite para opiniões honestas sem pedir nota específica, defina quem lê o feedback e as avaliações públicas e escolha uma melhoria de processo a partir dos temas recorrentes. Constância semanal vale mais do que um pico de pedidos seguido de silêncio.' },
        { heading: 'Separe público de privado sem selecionar por nota', body: 'Nem todo feedback precisa ser publicado no Google. Um canal próprio permite que o cliente fale direto com a empresa, enquanto quem desejar segue para a avaliação pública. O que não pode acontecer é o desenho conhecido como review gating: mandar para o Google só quem deu nota alta numa pesquisa interna e esconder quem deu nota baixa num formulário privado. Isso distorce a amostra, contraria as políticas do Google e coloca as avaliações do perfil em risco. O convite público é o mesmo para todos; o canal privado é um caminho a mais de resolução, nunca uma barreira.' },
        { heading: 'Responda o que já está público', body: 'Avaliações antigas ainda merecem resposta curta, específica e profissional. Responder mostra para quem está pesquisando que a empresa acompanha o que os clientes publicam e continua disponível para resolver problemas. Resposta não é resolução: registre o tema, encaminhe para o responsável e acompanhe se ele volta a aparecer.' },
        { heading: 'O que a Filtra.AI faz — e o que ainda não faz', body: 'A Filtra.AI coleta feedback por link e QR Code, classifica temas com IA e, nos planos que incluem a resposta da IA, gera um rascunho de resposta para a equipe revisar. Hoje esse rascunho ainda é colado manualmente no WhatsApp pela equipe: não há envio automático. O plano Inicial não inclui a resposta da IA, embora tenha outras funcionalidades de IA. Nenhum plano promete nota, posição no Google ou remoção de avaliações.' },
      ]}
      faq={[
        {
          question: 'Posso oferecer desconto ou brinde por uma avaliação Google?',
          answer: 'Não é uma boa prática e pode contrariar as políticas do Google. O convite deve ser voluntário e não condicionado a uma nota ou benefício. Avaliações incentivadas artificialmente também reduzem a confiança de quem lê.',
        },
        {
          question: 'Devo pedir avaliação apenas para clientes satisfeitos?',
          answer: 'Não selecione clientes pela nota esperada. Peça a todos os clientes reais, com um caminho simples e sem pressão. Se houver insatisfação, ofereça um canal privado para resolver, mas não impeça a pessoa de publicar uma avaliação honesta.',
        },
        {
          question: 'Quantas avaliações devo tentar conseguir por mês?',
          answer: 'Não existe um número universal. O volume depende da quantidade de clientes, da capacidade de atendimento e da experiência oferecida. Uma cadência consistente e sustentável é mais útil do que picos artificiais.',
        },
        {
          question: 'Como melhorar avaliações no Google sem filtrar clientes?',
          answer: 'Melhore a experiência, convide todos os clientes reais pelo mesmo caminho simples (link ou QR Code), responda o que já está público e trate os temas recorrentes na operação. Não selecione quem recebe o convite pela nota esperada: isso é review gating e contraria as políticas do Google.',
        },
        {
          question: 'A Filtra.AI envia a resposta automaticamente no WhatsApp?',
          answer: 'Ainda não. Nos planos que incluem a resposta da IA, ela gera um rascunho que a equipe revisa e cola manualmente no WhatsApp. O plano Inicial não inclui a resposta da IA.',
        },
      ]}
    />
  );
}
