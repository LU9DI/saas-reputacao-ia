'use client';

import Link from 'next/link';
import { useLanguage } from '../Contexts/LanguageContext';

/**
 * Links globais de rodapé. Sem /indice: poda decidida e serviço instável
 * (timeouts Render 22/12/2026); rodapé aponta para ferramenta e comercial.
 */
export default function IndiceLinks({ className = '' }: { className?: string }) {
  const { language } = useLanguage();
  const L = (pt: string, en: string, es: string, zh: string) =>
    language === 'en' ? en : language === 'es' ? es : language === 'zh' ? zh : pt;
  return (
    <span className={className}>
      <Link href="/gerador-qr-code-avaliacao-google" className="hover:text-zinc-300">{L('Gerador de QR Code de avaliação','Google review QR code generator','Generador de QR de reseñas','Google 评价二维码生成器')}</Link>
      <Link href="/auditoria-gratuita" className="hover:text-zinc-300">{L('Auditoria gratuita de reputação','Free reputation audit','Auditoría gratuita de reputación','免费声誉审计')}</Link>
    </span>
  );
}
