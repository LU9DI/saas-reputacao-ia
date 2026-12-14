'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { apiFetch } from '../utils/apiFailover';
import { trackEvent } from '../lib/analytics';
import { Loader2, Copy, Check, X } from 'lucide-react';
import { useLanguage } from '../Contexts/LanguageContext';

function checkoutAuthHeaders(): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const t = localStorage.getItem('filtra_token');
    if (t) h.Authorization = `Bearer ${t}`;
  } catch {
    /* sem sessão: checkout público sem empresa_id segue aberto */
  }
  return h;
}


type Props = {
  open: boolean;
  onClose: () => void;
  planoKey: string;
  planoLabel?: string;
  empresaId?: string | null;
  email?: string | null;
};

type PixPayload = {
  payment_id: string;
  qr_code?: string | null;
  qr_code_base64?: string | null;
  copia_e_cola?: string | null;
  amount?: number;
  expires_at?: string | null;
  status?: string;
  poll_token?: string | null;
};

export function PixCheckoutModal({
  open,
  onClose,
  planoKey,
  planoLabel,
  empresaId,
  email,
}: Props) {
  const { language } = useLanguage();
  const L = (pt: string, en: string, es: string, zh: string) => language === 'en' ? en : language === 'es' ? es : language === 'zh' ? zh : pt;
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');
  const [pix, setPix] = useState<PixPayload | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [pago, setPago] = useState(false);
  const purchaseTracked = useRef(false);

  const criar = useCallback(async () => {
    setLoading(true);
    setErro('');
    setPix(null);
    setPago(false);
    try {
      const res = await apiFetch('/api/pix/avulso', {
        method: 'POST',
        headers: checkoutAuthHeaders(),
        body: JSON.stringify({
          plano: planoKey,
          empresa_id: empresaId || undefined,
          email: email || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error ||
            (res.status === 503
              ? L('Pagamento por Pix indisponível no momento.','Pix payment is unavailable right now.','El pago por Pix no está disponible en este momento.','Pix 付款暂时不可用。')
              : `Erro ${res.status}`)
        );
      }
      setPix({
        payment_id: data.payment_id,
        qr_code: data.qr_code,
        qr_code_base64: data.qr_code_base64,
        copia_e_cola: data.copia_e_cola || data.qr_code,
        amount: data.amount,
        expires_at: data.expires_at,
        status: data.status,
        poll_token: data.poll_token || null,
      });
    } catch (e: any) {
      setErro(L('Falha ao gerar o Pix. Tente novamente.','Failed to generate Pix. Please try again.','No se pudo generar el Pix. Inténtalo de nuevo.','生成 Pix 失败，请重试。'));
    } finally {
      setLoading(false);
    }
  }, [planoKey, empresaId, email, language]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dispara a criação do Pix ao abrir
    if (open) criar();
  }, [open, criar]);

  useEffect(() => {
    if (!open || !pix?.payment_id || pago) return;
    const t = setInterval(async () => {
      try {
        const res = await apiFetch(`/api/pix/payment/${pix.payment_id}`, {
          headers: pix.poll_token ? { 'x-poll-token': pix.poll_token } : undefined,
        });
        const data = await res.json().catch(() => ({}));
        if (data.approved || data.status === 'approved') {
          setPago(true);
          // Conversão só na confirmação do provedor, uma única vez. Sem e-mail,
          // payment_id ou qualquer identificador.
          if (!purchaseTracked.current) {
            purchaseTracked.current = true;
            trackEvent('purchase', {
              plan: planoKey,
              method: 'pix',
              currency: 'BRL',
              value: typeof pix.amount === 'number' ? pix.amount : undefined,
            });
          }
        }
      } catch {
        /* */
      }
    }, 4000);
    return () => clearInterval(t);
  }, [open, pix?.payment_id, pago, pix?.amount, pix?.poll_token, planoKey]);

  if (!open) return null;

  const copia = pix?.copia_e_cola || pix?.qr_code || '';

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs overflow-y-auto overscroll-contain">
      <div className="w-full max-w-md max-h-[min(92dvh,860px)] overflow-y-auto overflow-x-hidden bg-zinc-900 border border-zinc-700 rounded-2xl shadow-2xl p-5 sm:p-6 space-y-4 relative my-3 sm:my-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 text-zinc-500 hover:text-zinc-200 z-10"
          aria-label={L('Fechar','Close','Cerrar','关闭')}
        >
          <X size={20} />
        </button>

        <div className="pr-8">
          <h3 className="text-lg font-bold text-zinc-50">{L('Pagar com Pix','Pay with Pix','Pagar con Pix','使用 Pix 付款')}</h3>
          <p className="text-sm text-zinc-400 mt-1">
            {planoLabel || planoKey}
            {pix?.amount != null ? ` · R$ ${Number(pix.amount).toFixed(2)}` : ''}
          </p>
        </div>

        {loading && (
          <div className="flex items-center justify-center gap-2 py-10 text-zinc-400 text-sm">
            <Loader2 className="animate-spin" size={18} /> {L('Gerando código QR…','Generating QR code…','Generando código QR…','正在生成二维码…')}
          </div>
        )}

        {erro && (
          <p className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded-xl px-3 py-2">
            {erro}
          </p>
        )}

        {pago && (
          <div className="text-center py-6 space-y-2">
            <p className="text-emerald-400 font-semibold">{L('Pagamento confirmado!','Payment confirmed!','¡Pago confirmado!','付款已确认！')}</p>
            <p className="text-xs text-zinc-500">{L('Seu plano será ativado em instantes.','Your plan will be activated shortly.','Tu plan se activará en instantes.','您的方案即将激活。')}</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium"
            >
              {L('Fechar','Close','Cerrar','关闭')}
            </button>
          </div>
        )}

        {!loading && !erro && pix && !pago && (
          <div className="space-y-4">
            {pix.qr_code_base64 && (
              <div className="flex justify-center w-full">
                {/* eslint-disable-next-line @next/next/no-img-element -- QR Pix (data URL) */}
                <img
                  src={`data:image/png;base64,${pix.qr_code_base64}`}
                  alt="QR Code Pix"
                  className="w-44 h-44 sm:w-52 sm:h-52 max-w-full rounded-xl bg-white p-2 object-contain"
                />
              </div>
            )}
            <p className="text-xs text-zinc-500 text-center">
              {L('Escaneie o código QR no aplicativo do banco ou use o copia e cola','Scan the QR code in your bank app or use copy and paste','Escanea el código QR en la aplicación del banco o usa copiar y pegar','使用银行应用扫描二维码，或使用复制粘贴')}
            </p>
            {copia && (
              <div className="space-y-2">
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-[11px] font-mono text-zinc-400 break-all max-h-24 overflow-y-auto">
                  {copia}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(copia);
                      setCopiado(true);
                      setTimeout(() => setCopiado(false), 2000);
                    } catch {
                      /* */
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium"
                >
                  {copiado ? <Check size={16} /> : <Copy size={16} />}
                  {copiado ? L('Copiado!','Copied!','¡Copiado!','已复制！') : L('Copia e cola','Copy and paste','Copiar y pegar','复制粘贴')}
                </button>
              </div>
            )}
            <p className="text-[11px] text-zinc-600 text-center">
              {L('Aguardando pagamento… (atualiza sozinho)','Waiting for payment… (updates automatically)','Esperando el pago… (se actualiza solo)','等待付款…（自动更新）')}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
