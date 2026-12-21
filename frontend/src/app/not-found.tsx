import type { Metadata } from 'next';
import Link from 'next/link';
import { BrandMark } from './components/BrandMark';

export const metadata: Metadata = {
  title: 'Página não encontrada | Filtra.AI',
  robots: { index: false, follow: true },
};

const links = [
  { href: '/', title: 'Início', description: 'Conheça a plataforma de gestão de reputação e avaliações.' },
  { href: '/planos', title: 'Planos', description: 'Preços e custo por feedback de cada plano.' },
  {
    href: '/gerador-qr-code-avaliacao-google',
    title: 'Gerador de QR Code de avaliação',
    description: 'Ferramenta gratuita, sem cadastro.',
  },
  { href: '/contato', title: 'Contato', description: 'Fale com a equipe pelo e-mail corporativo.' },
];

export default function NotFound() {
  return (
    <div className="min-h-screen bg-black text-zinc-100 font-sans">
      <header className="w-full max-w-3xl mx-auto flex items-center justify-between px-4 pt-6 pb-4">
        <BrandMark size="md" href="/" />
        <Link href="/" className="text-sm text-indigo-400 hover:text-indigo-300">
          Trial 7 dias
        </Link>
      </header>
      <main className="max-w-3xl mx-auto px-4 pb-16 space-y-6">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-wider text-zinc-500">Erro 404</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-50">
            Página não encontrada
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            O endereço que você acessou não existe ou foi removido. Use os caminhos abaixo para continuar.
          </p>
        </div>
        <nav className="grid gap-3 sm:grid-cols-2" aria-label="Páginas principais">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 hover:border-indigo-500"
            >
              <span className="block text-sm font-medium text-zinc-100">{link.title}</span>
              <span className="mt-1 block text-sm text-zinc-400">{link.description}</span>
            </Link>
          ))}
        </nav>
      </main>
    </div>
  );
}
