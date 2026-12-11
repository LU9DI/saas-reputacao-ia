import Link from 'next/link';
import { BrandMark } from '../components/BrandMark';

const email = 'founder@filtraai.com';
const subject = encodeURIComponent('Solicitação de exclusão de dados — Filtra.AI');

export default function ExclusaoDeDadosPage() {
  return (
    <div className="min-h-screen bg-black font-sans text-zinc-100">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 pb-4 pt-6">
        <BrandMark size="md" subtitle="Reputation" href="/" />
      </header>
      <main className="mx-auto max-w-3xl space-y-7 px-4 pb-16 text-sm leading-relaxed text-zinc-300">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Exclusão de dados</h1>
          <p className="text-zinc-400">Versão 10 de dezembro de 2026</p>
          <p>
            Esta página explica como solicitar a exclusão de dados pessoais tratados pela
            Filtra.AI, incluindo dados relacionados a feedback, avaliações e atendimento pelo
            WhatsApp Business.
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-zinc-100">Como solicitar</h2>
          <p>
            Envie um e-mail para{' '}
            <a href={`mailto:${email}?subject=${subject}`} className="text-indigo-400 underline">
              {email}
            </a>{' '}
            com o assunto <strong className="text-zinc-100">“Solicitação de exclusão de dados”</strong>.
          </p>
          <p>Para localizar os registros, informe, quando aplicável:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>seu nome e o e-mail usado no contato ou cadastro;</li>
            <li>o número de telefone/WhatsApp relacionado ao feedback ou atendimento;</li>
            <li>o nome da empresa cliente da Filtra.AI com a qual você interagiu;</li>
            <li>quais dados você quer excluir e qualquer contexto que ajude a localizar o registro.</li>
          </ul>
          <p>
            Não envie senha, código de verificação ou documento de identidade no primeiro e-mail.
            Se for necessário confirmar sua identidade para evitar exclusão indevida de dados de
            outra pessoa, a Filtra.AI poderá solicitar informações adicionais proporcionais ao
            pedido.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-zinc-100">Dados de clientes de empresas usuárias</h2>
          <p>
            Em regra, a empresa cliente da Filtra.AI define as finalidades dos dados de seus
            próprios clientes e atua como Controladora, enquanto a Filtra.AI atua como Operadora.
            Nesses casos, a solicitação também pode ser feita diretamente à empresa com a qual você
            interagiu. Ao receber o pedido, a Filtra.AI poderá encaminhá-lo ou apoiar seu
            atendimento conforme as instruções da empresa Controladora e a legislação aplicável,
            incluindo a LGPD.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-zinc-100">O que acontece depois do pedido</h2>
          <p>
            A Filtra.AI analisará o pedido, verificará a identidade e a relação com os registros
            indicados e responderá pelo e-mail informado. Confirmada a exclusão aplicável, os dados
            serão eliminados ou anonimizados nos sistemas sob controle da Filtra.AI, observadas as
            hipóteses legais de conservação, como obrigações legais, segurança, prevenção a
            fraudes, disputas e exercício regular de direitos.
          </p>
          <p>
            A exclusão nos sistemas da Filtra.AI não apaga automaticamente mensagens ou registros
            mantidos diretamente pela Meta/WhatsApp, pela empresa cliente ou por outros
            controladores independentes, que devem ser acionados pelos canais próprios quando
            aplicável.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-zinc-100">Data deletion (English summary)</h2>
          <p>
            To request deletion of personal data processed by Filtra.AI, email{' '}
            <a href={`mailto:${email}?subject=${subject}`} className="text-indigo-400 underline">
              {email}
            </a>{' '}
            with the subject “Data deletion request”. Include your name, contact email, the
            WhatsApp phone number related to the feedback or support interaction if applicable,
            the Filtra.AI customer business you interacted with, and the data you want deleted. Do
            not send passwords or verification codes. Where the customer business is the
            Controller of its consumers’ data, Filtra.AI may forward or support handling of the
            request in accordance with that business’s instructions and applicable law.
          </p>
        </section>

        <div className="flex flex-wrap gap-4 pt-4">
          <Link href="/privacidade" className="text-indigo-400 underline">
            Política de Privacidade
          </Link>
          <Link href="/termos" className="text-zinc-400 underline">
            Termos de Uso
          </Link>
          <Link href="/" className="text-zinc-400 underline">
            Início
          </Link>
        </div>
      </main>
    </div>
  );
}
