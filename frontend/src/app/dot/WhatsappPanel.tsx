'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../utils/apiFailover';
import { useLanguage } from '../Contexts/LanguageContext';

function headers(): HeadersInit {
  const h: Record<string, string> = { 'Content-Type': 'application/json', 'X-Dot-Admin': '1' };
  try { const t = localStorage.getItem('filtra_token'); if (t) h.Authorization = `Bearer ${t}`; } catch {}
  return h;
}
async function call(path: string, options: RequestInit = {}) {
  const r = await apiFetch(path, { credentials: 'include', ...options, headers: { ...headers(), ...(options.headers || {}) } });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(b?.error || `Falha ${r.status}`);
  return b;
}
declare global { interface Window { FB?: any; fbAsyncInit?: () => void } }

export default function WhatsappPanel() {
  const { language } = useLanguage();
  const L = (pt: string, en: string, es: string, zh: string) =>
    language === 'en' ? en : language === 'es' ? es : language === 'zh' ? zh : pt;
  const [status, setStatus] = useState<any>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const sessionInfo = useRef<any>(null);

  const load = useCallback(async () => {
    try { setStatus(await call('/api/dot/whatsapp/status')); } catch (e: any) { setError(e?.message || ''); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (!String(ev.origin).includes('facebook.com')) return;
      try {
        const data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (data?.type === 'WA_EMBEDDED_SIGNUP' && data?.data) sessionInfo.current = data.data;
      } catch {}
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const connect = async () => {
    setError('');
    const appId = status?.config?.meta_app_id;
    const configId = status?.config?.meta_wa_config_id;
    if (!appId || !configId) { setError(L('WhatsApp oficial ainda não configurado na Filtra.','Official WhatsApp is not configured at Filtra yet.','WhatsApp oficial aún no está configurado en Filtra.','Filtra 尚未配置 WhatsApp 官方接口。')); return; }
    if (!window.FB) {
      await new Promise<void>((resolve) => {
        window.fbAsyncInit = () => { window.FB.init({ appId, autoLogAppEvents: true, xfbml: true, version: 'v21.0' }); resolve(); };
        const s = document.createElement('script');
        s.src = `https://connect.facebook.net/${language === 'en' ? 'en_US' : language === 'es' ? 'es_ES' : language === 'zh' ? 'zh_CN' : 'pt_BR'}/sdk.js`; s.async = true; s.defer = true;
        document.body.appendChild(s);
      });
    }
    window.FB.login(async (resp: any) => {
      const code = resp?.authResponse?.code;
      const info = sessionInfo.current || {};
      if (!code) { setError(L('Conexão cancelada.','Connection cancelled.','Conexión cancelada.','连接已取消。')); return; }
      try {
        await call('/api/dot/whatsapp/connect/callback', {
          method: 'POST',
          body: JSON.stringify({ code, waba_id: info.waba_id, phone_number_id: info.phone_number_id }),
        });
        await load();
      } catch (e: any) { setError(e?.message || L('Falha ao conectar.','Failed to connect.','Error al conectar.','连接失败。')); }
    }, { config_id: configId, response_type: 'code', override_default_response_type: true, extras: { sessionInfoVersion: 3 } });
  };

  const setLevel = async (category: string, level: number) => {
    if (pin.length !== 6) { setError(L('Digite a senha de confirmação do Dot para alterar níveis.','Enter the Dot confirmation password to change levels.','Ingresa la contraseña de confirmación del Dot para cambiar niveles.','请输入 Dot 确认密码以更改级别。')); return; }
    try {
      await call(`/api/dot/whatsapp/permissions/${category}`, { method: 'PUT', body: JSON.stringify({ level, pin }) });
      await load();
    } catch (e: any) { setError(e?.message || L('Falha ao salvar nível.','Failed to save level.','Error al guardar el nivel.','保存级别失败。')); }
  };

  if (!status) return null;
  const conn = status.connection;
  return (
    <section className="rounded-2xl border border-white/10 bg-white/2.5 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">{L('WhatsApp oficial da empresa','Company official WhatsApp','WhatsApp oficial de la empresa','企业 WhatsApp 官方账号')}</h2>
          <p className="mt-1 text-xs text-zinc-500">
            {conn?.status === 'connected'
              ? `${L('Conectado','Connected','Conectado','已连接')}: ${conn.display_name || ''} ${conn.phone_number || ''}${conn.paused_all ? ` · ${L('PAUSADO','PAUSED','PAUSADO','已暂停')}` : ''}`
              : L('Conecte o número da sua empresa para o Dot resolver pendências com seus clientes.','Connect your company number so Dot can resolve issues with your customers.','Conecta el número de tu empresa para que Dot resuelva pendientes con tus clientes.','连接您的企业号码，让 Dot 为客户处理问题。')}
          </p>
        </div>
        {conn?.status === 'connected' ? (
          <button type="button" onClick={async () => { await call('/api/dot/whatsapp/disconnect', { method: 'POST', body: '{}' }); await load(); }}
            className="rounded-xl border border-white/10 px-3 py-2 text-xs text-zinc-300">{L('Desconectar','Disconnect','Desconectar','断开连接')}</button>
        ) : (
          <button type="button" onClick={() => void connect()}
            className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-white">{L('Conectar WhatsApp','Connect WhatsApp','Conectar WhatsApp','连接 WhatsApp')}</button>
        )}
      </div>
      {error && <p className="mt-3 text-xs text-red-300">{error}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          type="password" inputMode="numeric" placeholder={L('Senha do Dot','Dot password','Contraseña del Dot','Dot 密码')}
          className="w-32 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm" />
        <span className="text-xs text-zinc-500">{L('Nível por categoria (0 observar · 1 sugerir · 2 responder · 3 resolver · 4 autônomo)','Level per category (0 observe · 1 suggest · 2 reply · 3 resolve · 4 autonomous)','Nivel por categoría (0 observar · 1 sugerir · 2 responder · 3 resolver · 4 autónomo)','按类别设置级别（0 观察 · 1 建议 · 2 回复 · 3 处理 · 4 自主）')}</span>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {(status.permissions || []).map((p: any) => (
          <label key={p.category} className="flex items-center justify-between gap-2 rounded-xl border border-white/5 px-3 py-2 text-xs text-zinc-300">
            {p.category}
            <select value={p.level} onChange={(e) => void setLevel(p.category, Number(e.target.value))}
              className="rounded-lg border border-white/10 bg-black/40 px-2 py-1">
              {[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        ))}
      </div>
    </section>
  );
}
