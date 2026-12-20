"use client";

import { useState } from 'react';
import QRCode from 'qrcode';
import { trackEvent } from '../lib/analytics';

function validUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export function QrGenerator() {
  const [link, setLink] = useState('');
  const [business, setBusiness] = useState('');
  const [qr, setQr] = useState('');
  const [error, setError] = useState('');

  async function generate() {
    if (!validUrl(link)) {
      setError('Cole o link completo de avaliação da sua empresa, começando com https://');
      setQr('');
      return;
    }
    setError('');
    try {
      const dataUrl = await QRCode.toDataURL(link.trim(), {
        width: 1024,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#000000', light: '#ffffff' },
      });
      setQr(dataUrl);
      trackEvent('tool_use', { tool: 'qr_generator', action: 'generate' });
    } catch {
      setError('Não foi possível gerar o QR Code com esse link. Confira o endereço e tente de novo.');
      setQr('');
    }
  }

  const fieldClass = 'mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-3 text-base text-zinc-100 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20';
  const labelClass = 'block text-sm font-medium text-zinc-200';

  return (
    <section className="rounded-2xl border border-zinc-700 bg-zinc-900/70 p-5 sm:p-6" aria-labelledby="gerador-qr-title">
      <h2 id="gerador-qr-title" className="text-xl font-semibold text-zinc-50">Gere seu QR Code de avaliação</h2>
      <p className="mt-2 text-sm leading-6 text-zinc-400">
        Grátis, sem cadastro. O QR Code é gerado no seu navegador: o link que você colar não é enviado para a Filtra.AI nem fica salvo aqui.
      </p>
      <div className="mt-5 grid gap-4">
        <div>
          <label className={labelClass} htmlFor="qr-link">Link de avaliação da sua empresa no Google</label>
          <input id="qr-link" className={fieldClass} type="url" inputMode="url" placeholder="https://g.page/r/.../review" value={link} onChange={(event) => setLink(event.target.value)} />
        </div>
        <div>
          <label className={labelClass} htmlFor="qr-business">Nome da empresa (opcional, só para o cartaz)</label>
          <input id="qr-business" className={fieldClass} type="text" maxLength={80} placeholder="Ex.: Restaurante Sabor da Casa" value={business} onChange={(event) => setBusiness(event.target.value)} />
        </div>
      </div>
      <button type="button" onClick={generate} className="mt-5 inline-flex rounded-xl bg-indigo-600 px-5 py-3 font-medium text-white hover:bg-indigo-500">
        Gerar QR Code
      </button>
      {error ? <p role="alert" className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">{error}</p> : null}
      {qr ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center" aria-live="polite">
          <div className="rounded-2xl bg-white p-5 text-center text-zinc-900">
            {business.trim() ? <p className="mb-3 text-base font-semibold">{business.trim()}</p> : null}
            {/* eslint-disable-next-line @next/next/no-img-element -- data URL gerada no navegador */}
            <img src={qr} alt="QR Code para avaliar a empresa no Google" width={256} height={256} className="mx-auto h-64 w-64" />
            <p className="mt-3 text-sm font-medium">Avalie a gente no Google</p>
            <p className="text-xs text-zinc-600">Aponte a câmera do celular para o código</p>
          </div>
          <div className="space-y-3 text-sm leading-6 text-zinc-300">
            <p>Pronto. Baixe a imagem em alta resolução e imprima para o balcão, a mesa, a embalagem ou a nota.</p>
            <p>Teste o código com o seu celular antes de imprimir em quantidade e confira se ele abre a tela de avaliação da empresa certa.</p>
            <a href={qr} download="qr-code-avaliacao-google.png" onClick={() => trackEvent('tool_use', { tool: 'qr_generator', action: 'download' })} className="inline-flex rounded-xl bg-white px-5 py-3 font-medium text-zinc-900 hover:bg-zinc-200">
              Baixar QR Code em PNG
            </a>
          </div>
        </div>
      ) : null}
    </section>
  );
}
