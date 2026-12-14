'use client';

import Link from 'next/link';
import { useLanguage } from '../Contexts/LanguageContext';

/**
 * Porta de entrada para o Índice Filtra.AI (publicado em /indice, outro serviço).
 * prefetch desligado: /indice não é renderizado por este app.
 */
export default function IndiceLinks({ className = '' }: { className?: string }) {
  const { language } = useLanguage();
  const L = (pt: string, en: string, es: string, zh: string) =>
    language === 'en' ? en : language === 'es' ? es : language === 'zh' ? zh : pt;
  return (
    <span className={className}>
      <Link href="/indice" prefetch={false} className="hover:text-zinc-300">{L('Índice de estabelecimentos por município','Business index by municipality','Índice de establecimientos por municipio','按市镇划分的企业索引')}</Link>
      <Link href="/indice/rankings/ativos" prefetch={false} className="hover:text-zinc-300">{L('Classificação por segmento','Ranking by segment','Clasificación por segmento','按行业排名')}</Link>
      <Link href="/indice/us" prefetch={false} hrefLang="en" lang="en" className="hover:text-zinc-300">US Business Index</Link>
    </span>
  );
}
