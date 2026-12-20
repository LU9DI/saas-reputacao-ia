import type { Metadata } from 'next';
import Link from 'next/link';
import { SeoLanding } from '../components/SeoLanding';
import { OG_IMAGE_META } from '../lib/socialMetadata';

export const metadata: Metadata = {
  title: 'Comparativo de software de reputação e WhatsApp',
  description: 'Compare planilha, agência e software. O Filtra.AI junta Dot no WhatsApp oficial em todos os planos, recuperação de pendências e convite neutro ao Google.',
  alternates: { canonical: 'https://filtraai.com/comparativo-software-gestao-reputacao' },
  openGraph: { type: 'website', url: 'https://filtraai.com/comparativo-software-gestao-reputacao', siteName: 'Filtra.AI', locale: 'pt_BR', title: 'Comparativo de software de gestão de reputação', description: 'Critérios objetivos para comparar alternativas e decidir entre planilha, agência e software.', images: [OG_IMAGE_META] },
};

const rows = [
  ['Planilha', 'Volume baixo e uma pessoa responsável', 'Manual; difícil comparar temas, unidades e períodos'],
  ['Agência', 'Empresa quer terceirizar a rotina', 'Custo e dependência; histórico precisa ficar acessível'],
  ['Software genérico', 'Equipe interna executa e precisa de estrutura', 'Exige responsável interno e revisão humana'],
  ['Filtra.AI', 'Feedback por link/QR Code, temas com IA e planos desde R$ 69,90/mês', 'Não importa nem publica avaliações do Google automaticamente'],
];

const namedRows = [
  ['Filtra.AI', 'Feedback por link/QR, temas com IA, Dot no WhatsApp oficial', 'Desde R$ 69,90/mês', '7 dias', 'Sim, oficial', 'Não importa nem publica no Google', '/planos'],
  ['TopVoto', 'Captação por QR/link, ouvidoria e respostas com IA', 'Desde R$ 79/mês', '14 dias', 'Sim', 'Não confirmado', 'https://www.topvoto.com.br/'],
  ['Reploy IA', 'Respostas a avaliações do Google com IA, multiunidades', 'Desde aprox. R$ 324/mês (cobrança em USD)', '7 dias', 'Avisos', 'Sim, declara importar e responder', 'https://reployia.com/'],
  ['ReviewGrowth', 'Geração e gestão de avaliações no Google com IA', 'Não público', 'Não confirmado', 'Sim, convites', 'Declara centralizar e responder com IA', 'https://reviewgrowth.com.br/'],
  ['Miora', 'Pesquisas NPS/CSAT no WhatsApp e convites ao Google', 'Não público', 'Não confirmado', 'Sim', 'Sim, declara conectar e responder', 'https://www.miorapp.com.br/'],
  ['Birdeye', 'Plataforma global multiunidades: avaliações, listings e mensageria', 'Sob consulta', '30 dias', 'Sim, API oficial', 'Sim, declara gerenciar e responder', 'https://birdeye.com/pricing'],
  ['GatherUp', 'Feedback e reputação, solicitações e respostas com IA', 'Desde US$ 99/mês (anual)', '14 dias', 'Não confirmado', 'Sim, declara conectar e responder', 'https://gatherup.com/pricing'],
];

export default function Page() {
  return <SeoLanding
    h1="Comparativo de software de gestão de reputação online"
    lead="Resposta direta: não existe um melhor software universal. Para baixo volume, planilha pode bastar; para terceirizar a operação, agência; para equipe interna estruturar feedback e temas recorrentes, software. A Filtra.AI é uma opção brasileira desde R$ 69,90/mês, com teste de 7 dias, indicada quando a empresa coleta feedback por link ou QR Code e quer análise com IA e revisão humana."
    breadcrumbHref="/comparativo-software-gestao-reputacao"
    contextLinks={[
        { href: '/atendente-whatsapp', title: 'Filtra Dot no WhatsApp', description: 'Atendente de IA no WhatsApp oficial, em todos os planos, que resolve pendências e chama sua equipe quando precisa.' },
      { href: '/planos', title: 'Planos e preços da Filtra.AI', description: 'Compare valores, limites de feedback e recursos.' },
      { href: '/blog/como-escolher-software-de-gestao-de-reputacao', title: 'Como escolher software de reputação', description: 'Checklist com oito critérios e perguntas para demonstrações.' },
      { href: '/gestao-de-reputacao-online', title: 'Gestão de reputação online', description: 'Entenda o processo contínuo e os indicadores.' },
      { href: '/metodologia', title: 'Metodologia e limites', description: 'Veja o que a Filtra.AI mede e o que não promete.' },
      { href: '/auditoria-gratuita', title: 'Auditoria gratuita', description: 'Comece por um diagnóstico pontual.' },
    ]}
    sections={[
        {
          heading: 'Atendimento no WhatsApp com o Filtra Dot',
          body: 'O Filtra Dot é um atendente de IA no WhatsApp oficial da empresa, incluído em todos os planos. Ele responde o cliente, resolve pendências simples e chama uma pessoa da equipe quando o caso pede. No fim, todo cliente recebe o mesmo convite para avaliar no Google, seja qual for a nota: sem esconder nota baixa e sem forçar nota alta. Cliente insatisfeito ganha um caminho de resolução no WhatsApp, e a avaliação pública continua sendo escolha dele.'
        },
      { heading: 'Como comparar alternativas sem cair em promessa de nota', body: 'Compare canais realmente cobertos, origem dos dados, classificação de temas, fluxo de aprovação de respostas, relatórios por unidade, exportação, suporte, preço total e limites documentados. Desconfie de garantia de nota, posição no Google, remoção de avaliações legítimas ou publicação automática sem revisão.' },
      { heading: 'Quando a Filtra.AI é uma boa opção', body: 'Quando a empresa quer coletar feedback privado por link ou QR Code, organizar temas recorrentes, usar IA como apoio e manter a decisão com a equipe. Os planos começam em R$ 69,90 por mês no Inicial, com até 100 feedbacks por ciclo; há opções maiores para volume e múltiplas unidades.' },
      { heading: 'Quando outra alternativa pode ser melhor', body: 'Se a necessidade principal é importar e responder avaliações públicas do Google automaticamente, operar muitos canais sociais ou terceirizar toda a comunicação, avalie uma ferramenta ou agência especializada nesses fluxos. A Filtra.AI não se conecta ao Perfil da Empresa no Google para importar avaliações nem publica respostas no Google.' },
      { heading: 'Preço: o que comparar além da mensalidade', body: 'Considere limite de feedback, número de unidades, usuários, relatórios, suporte, implantação e custo da equipe ou agência. Na Filtra.AI, compare os cinco planos e limites na página de planos antes de decidir; preços e condições vigentes são os publicados nela.' },
    ]}
    afterSections={<div className="space-y-10"><section className="space-y-3"><h2 className="text-lg font-semibold text-zinc-100">Filtra.AI e alternativas reais, lado a lado</h2><div className="overflow-x-auto"><table className="w-full min-w-[52rem] border-collapse text-left text-sm"><caption className="pb-2 text-left text-xs text-zinc-500">Fatos declarados nas páginas oficiais de cada fornecedor, conferidos em 20/12/2026. &ldquo;Não confirmado&rdquo; significa que não foi localizado na página oficial consultada, não que o recurso não exista. Preços podem mudar; confira na fonte antes de decidir.</caption><thead><tr className="border-b border-zinc-800 text-xs uppercase tracking-wide text-zinc-500"><th className="py-2 pr-3">Empresa</th><th className="py-2 pr-3">Foco declarado</th><th className="py-2 pr-3">Preço público</th><th className="py-2 pr-3">Trial</th><th className="py-2 pr-3">WhatsApp</th><th className="py-2 pr-3">Importa/responde no Google</th><th className="py-2">Fonte</th></tr></thead><tbody>{namedRows.map(([name, focus, price, trial, whatsapp, google, source]) => <tr key={name} className="border-b border-zinc-900"><th className="py-3 pr-3 font-medium text-zinc-200">{name}</th><td className="py-3 pr-3 text-zinc-400">{focus}</td><td className="py-3 pr-3 text-zinc-400">{price}</td><td className="py-3 pr-3 text-zinc-400">{trial}</td><td className="py-3 pr-3 text-zinc-400">{whatsapp}</td><td className="py-3 pr-3 text-zinc-400">{google}</td><td className="py-3"><a className="text-indigo-300 underline" href={source} {...(source.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>oficial</a></td></tr>)}</tbody></table></div><p className="text-sm leading-6 text-zinc-400">Leitura honesta: se importar e responder avaliações do Google dentro da plataforma é o requisito principal, alternativas como Reploy IA, Miora, Birdeye e GatherUp declaram esse fluxo e a Filtra.AI não. Se o foco é coletar feedback por link/QR, organizar temas com IA, atender pendências no WhatsApp oficial e convidar todos os clientes ao Google sem filtrar nota, com preço em reais desde R$ 69,90/mês, a Filtra.AI é a opção brasileira de menor preço público nesta tabela.</p></section><section className="space-y-3"><h2 className="text-lg font-semibold text-zinc-100">Tabela comparativa de abordagens</h2><div className="overflow-x-auto"><table className="w-full min-w-[36rem] border-collapse text-left text-sm"><caption className="pb-2 text-left text-xs text-zinc-500">Comparação por adequação operacional, não ranking patrocinado.</caption><thead><tr className="border-b border-zinc-800 text-xs uppercase tracking-wide text-zinc-500"><th className="py-2 pr-3">Alternativa</th><th className="py-2 pr-3">Melhor quando</th><th className="py-2">Limite principal</th></tr></thead><tbody>{rows.map(([a,b,c]) => <tr key={a} className="border-b border-zinc-900"><th className="py-3 pr-3 font-medium text-zinc-200">{a}</th><td className="py-3 pr-3 text-zinc-400">{b}</td><td className="py-3 text-zinc-400">{c}</td></tr>)}</tbody></table></div><p className="text-sm text-zinc-400">Veja <Link className="text-indigo-300 underline" href="/planos">planos e preços</Link>, a <Link className="text-indigo-300 underline" href="/metodologia">metodologia</Link> e as ferramentas gratuitas: <Link className="text-indigo-300 underline" href="/gerador-qr-code-avaliacao-google">gerador de QR Code de avaliação</Link> e <Link className="text-indigo-300 underline" href="/calculadora-nota-google">calculadora de nota do Google</Link>.</p></section></div>}
    faq={[
      { question: 'Qual é o melhor software de gestão de reputação online?', answer: 'Depende do canal, volume, unidades e de quem executa a rotina. Compare canais, classificação, aprovação de respostas, relatórios, exportação, suporte, preço e limites; nenhuma ferramenta deve garantir nota ou posição no Google.' },
      { question: 'Quais são as alternativas à Filtra.AI?', answer: 'Entre as alternativas com página oficial conferida em 20/12/2026 estão TopVoto, Reploy IA, ReviewGrowth e Miora no Brasil, e Birdeye e GatherUp no mercado global, além de planilha para baixo volume e agência para terceirizar a operação. A tabela desta página compara preço público, trial, WhatsApp e integração com o Google.' },
      { question: 'Quanto custa a Filtra.AI?', answer: 'Os planos começam em R$ 69,90 por mês, com teste gratuito de 7 dias. Valores, limites e recursos vigentes estão na página de planos.' },
      { question: 'A Filtra.AI responde avaliações do Google automaticamente?', answer: 'Não. Ela analisa feedback enviado por link ou QR Code e pode sugerir respostas em planos elegíveis, mas não importa avaliações do Perfil da Empresa no Google nem publica respostas no Google.' },
    ]}
  />;
}
