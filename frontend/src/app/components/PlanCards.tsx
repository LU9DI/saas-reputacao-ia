'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '../utils/apiFailover';
import { MpTransparentCheckout } from './MpTransparentCheckout';
import { useLanguage } from '../Contexts/LanguageContext';
import { trackEvent } from '../lib/analytics';
import { Check, X, ShieldCheck, Loader2, Sparkles, MessageCircle, FileText, BarChart3, Headset, Rocket, Layers } from 'lucide-react';

function checkoutAuthHeaders(): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const t = localStorage.getItem('filtra_token');
    if (t) h.Authorization = `Bearer ${t}`;
  } catch {
    /* sem sessão: backend recusa checkout sem empresa (fail-closed) */
  }
  return h;
}


export type PlanCard = {
  keyMensal: string;
  keyAnual: string;
  label: string;
  priceMensal: string;
  priceAnual: string;
  features: string[];
  missingFeatures?: string[];
  highlight?: boolean;
  reviewLimit?: number;
};

const OFFICIAL_LIMITS: Record<string, number> = {
  inicial: 100,
  pro: 300,
  ultra: 800,
  corporativo: 2500,
  rei: 8000,
};

const DEFAULT_PLANS: PlanCard[] = [
  { keyMensal: 'inicial', keyAnual: 'inicial-anual', label: 'Inicial', priceMensal: 'R$\u00a069,90', priceAnual: 'R$\u00a049,90', features: [], reviewLimit: 100 },
  { keyMensal: 'pro', keyAnual: 'pro-anual', label: 'Pro', priceMensal: 'R$\u00a0109,90', priceAnual: 'R$\u00a099,90', features: [], reviewLimit: 300 },
  { keyMensal: 'ultra', keyAnual: 'ultra-anual', label: 'Ultra', priceMensal: 'R$\u00a0199,90', priceAnual: 'R$\u00a0149,90', features: [], highlight: true, reviewLimit: 800 },
  { keyMensal: 'corporativo', keyAnual: 'corporativo-anual', label: 'Corporativo', priceMensal: 'R$\u00a0499,90', priceAnual: 'R$\u00a0429,90', features: [], reviewLimit: 2500 },
  { keyMensal: 'rei', keyAnual: 'rei-anual', label: 'Enterprise', priceMensal: 'R$\u00a0999,90', priceAnual: 'R$\u00a0899,90', features: [], reviewLimit: 8000 },
];

type Props = {
  empresaId?: string | null;
  requireEmpresa?: boolean;
  showComoFunciona?: boolean;
  email?: string | null;
};

type PendingCheckout = {
  method: 'mp' | 'paypal';
  planoKey: string;
  planBase: string;
  label: string;
  price: string;
  reviewLimit: number;
};

const TERMOS_VERSAO = '2026-09-15';
const PRIV_VERSAO = '2026-09-15';

function formatPriceDisplay(price: string): string {
  return String(price || '').replace(/\u00a0/g, ' ').replace(/R\$\s+/g, 'R$\u00a0').trim();
}

function resolveLimit(plan: string, fromApi?: number): number {
  return OFFICIAL_LIMITS[plan] ?? (fromApi && fromApi > 0 ? fromApi : 100);
}

function textOrFallback(value: unknown, fallback: string): string {
  const text = String(value ?? '').trim();
  // Nunca exibir chaves internas de tradução nos benefícios dos planos.
  // Isso também protege contra dicionários antigos/cacheados no cliente.
  if (!text || /^[a-z][a-z0-9]*_[a-z0-9_]+$/i.test(text) && text.startsWith('feat_')) {
    return fallback;
  }
  return text;
}

function featuresForPlan(plan: string, limit: number, t: any) {
  const fb = textOrFallback(t.feat_feedbacks, '{n} avaliações/mês').replace(
    '{n}',
    // Locale fixo: garante o mesmo texto no SSR (build) e no cliente,
    // evitando mismatch de hidratação quando o runtime do build não é pt-BR.
    limit.toLocaleString('pt-BR')
  );
  const wpp = textOrFallback(t.feat_wpp, 'WhatsApp integrado');
  const dashboard = textOrFallback(t.feat_basic_charts, 'Painel');
  const ai = textOrFallback(t.feat_ai, 'IA integrada');
  const reportFallback =
    t.lang_name === 'English'
      ? '1 professional report per month'
      : t.lang_name === 'Español'
        ? '1 informe profesional al mes'
        : t.lang_name === '中文'
          ? '每月一份专业报告'
          : '1 relatório profissional por mês';
  const report = textOrFallback(t.feat_report, reportFallback);
  const aiMissing = textOrFallback(t.feat_ai_missing, 'IA integrada');
  const analytics = textOrFallback(t.feat_dashboard, 'Painel com análises');
  const unitManagement = textOrFallback(t.feat_unit_management, 'Gestão consolidada de múltiplas unidades com endereços exclusivos de avaliação');
  const unitPerformance = textOrFallback(t.feat_unit_performance, 'Comparativo entre unidades, análise de resultados e prioridades de ação');
  const support = textOrFallback(t.feat_support, 'Suporte Prioritário');
  const early = textOrFallback(t.feat_early, 'Acesso antecipado a novas funções');
  const strategicRadar = textOrFallback(t.feat_strategic_radar, 'Radar estratégico de riscos e tendências');
  const growth = textOrFallback(t.feat_growth, 'Oportunidades de crescimento priorizadas');
  // Filtra Dot painel entra nos cartões Ultra, Corporativo e Enterprise
  // (feat_ai) e como ausente no Inicial e Pro.
  const pend = (msgs: string, proativas: string) => [
    t.lang_name === 'English'
      ? `${msgs.replace('.', ',')} WhatsApp messages/month (${proativas} proactive)`
      : t.lang_name === 'Español'
        ? `${msgs} mensajes/mes en WhatsApp (${proativas} proactivos)`
        : t.lang_name === '中文'
          ? `每月 ${msgs.replace('.', ',')} 条 WhatsApp 消息（主动消息 ${proativas} 条）`
          : `${msgs} mensagens/mês no WhatsApp (${proativas} proativas)`,
  ];

  const map: Record<string, { features: string[]; missing?: string[] }> = {
    inicial: { features: [fb, ...pend('500', '25'), dashboard], missing: [report, aiMissing] },
    pro: { features: [fb, ...pend('950', '50'), dashboard, report], missing: [aiMissing] },
    ultra: { features: [fb, ...pend('2.250', '100'), ai, report, analytics] },
    corporativo: {
      features: [
        fb, ...pend('5.000', '200'), ai, report, analytics, unitManagement, unitPerformance, support, early,
      ],
    },
    rei: {
      features: [
        fb, ...pend('11.000', '450'), ai, report, analytics, unitManagement, unitPerformance,
        strategicRadar, growth, support, early,
      ],
    },
  };
  return map[plan] || { features: [fb] };
}

async function registrarAceite(payload: Record<string, unknown>) {
  try {
    await apiFetch('/api/legal/aceite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    /* não bloqueia checkout se log falhar */
  }
}

export function PlanCards({ empresaId: empresaIdProp, requireEmpresa = false, email }: Props) {
  const { t } = useLanguage();
  const L = (pt: string, en: string, es: string, zh: string) => t.lang_name === 'English' ? en : t.lang_name === 'Español' ? es : t.lang_name === '中文' ? zh : pt;
  // Renovação de empresa expirada: login restrito (billing) redireciona
  // para /planos?empresa_id=...&renovacao=1 com token escopado salvo;
  // o checkout precisa mandar esse empresa_id (backend exige o token
  // da própria empresa).
  const [empresaIdQuery, setEmpresaIdQuery] = useState<string | null>(null);
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('empresa_id');
      if (q) setEmpresaIdQuery(q);
    } catch {
      /* checkout público sem empresa segue aberto */
    }
  }, []);
  const empresaId = empresaIdProp || empresaIdQuery;
  const [plans, setPlans] = useState<PlanCard[]>(DEFAULT_PLANS);
  const [loading, setLoading] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [ciclo, setCiclo] = useState<'mensal' | 'anual'>('mensal');
  const [mpOpen, setMpOpen] = useState(false);
  const [mpPlano, setMpPlano] = useState<{ key: string; label: string } | null>(null);
  const [pending, setPending] = useState<PendingCheckout | null>(null);
  const [aceite, setAceite] = useState(false);

  const labelMensal = textOrFallback(t.monthly, 'Mensal');
  const labelAnual = textOrFallback(t.yearly, 'Anual');
  const labelPopular = textOrFallback(t.popular, 'Popular');

  useEffect(() => {
    // A landing /preview é uma demonstração visual e precisa funcionar
    // completamente sem backend no localhost. Mantemos os planos oficiais
    // como fallback e só consultamos /api/planos fora do preview local.
    const isPreviewLocal =
      typeof window !== 'undefined' &&
      (window.location.pathname === '/preview' ||
        window.location.pathname.startsWith('/preview/')) &&
      (window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1');

    if (isPreviewLocal) {
      return;
    }

    let cancelled = false;
    const carregar = async () => {
      try {
        const planosRes = await apiFetch('/api/planos', {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache' },
        });
        if (planosRes.ok) {
          const data = await planosRes.json();
          const list = Array.isArray(data.planos) ? data.planos : [];
          if (list.length && !cancelled) {
            setPlans(
              list.map((p: any) => {
                const plan = String(p.plan || p.keyMensal || '')
                  .replace(/-anual$/, '')
                  .toLowerCase();
                return {
                  keyMensal: p.keyMensal || plan,
                  keyAnual: p.keyAnual || `${plan}-anual`,
                  label: plan === 'rei' || plan === 'enterprise' ? 'Enterprise' : (p.label || plan),
                  priceMensal: p.priceMensal,
                  priceAnual: p.priceAnual,
                  features: [],
                  missingFeatures: [],
                  highlight: Boolean(p.highlight),
                  reviewLimit: resolveLimit(plan, Number(p.review_limit)),
                };
              })
            );
          }
        }
      } catch {
        /* defaults */
      }
    };
    carregar();
    return () => {
      cancelled = true;
    };
  }, []);

  const fecharAceite = () => {
    setPending(null);
    setAceite(false);
  };

  const iniciarCheckout = (
    method: 'mp' | 'paypal',
    planoKey: string,
    planBase: string,
    label: string,
    price: string,
    reviewLimit: number
  ) => {
    setErro('');
    if (!empresaId) {
      // Checkout sem empresa capturava sem ativar ninguém: o backend
      // recusa (EMPRESA_ID_REQUIRED). Conta/trial primeiro, depois assinar.
      setErro(L('Faça login ou ative o teste gratuito antes de assinar: o plano é vinculado à sua empresa.','Log in or start the free trial before subscribing: the plan is linked to your company.','Inicia sesión o activa la prueba gratuita antes de suscribirte: el plan está vinculado a tu empresa.','订阅前请先登录或开始免费试用：方案与您的企业绑定。'));
      return;
    }
    setAceite(false);
    setPending({ method, planoKey, planBase, label, price, reviewLimit });
  };

  const irParaPayPal = async (planoKey: string) => {
    setErro('');
    setLoading(`paypal-${planoKey}`);
    try {
      const res = await apiFetch('/api/paypal/create-order', {
        method: 'POST',
        headers: checkoutAuthHeaders(),
        body: JSON.stringify({
          plano: planoKey,
          empresa_id: empresaId || undefined,
          email: email || undefined,
          aceite_termos: true,
          versao_termos: TERMOS_VERSAO,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `PayPal ${res.status}`);
      const url = data.approve_url || data.approveUrl;
      if (!url) throw new Error('PayPal URL missing');
      window.location.assign(url);
    } catch (e: any) {
      setErro(e.message || 'PayPal error');
      setLoading(null);
    }
  };

  const abrirMp = (planoKey: string, label: string) => {
    setMpPlano({ key: planoKey, label });
    setMpOpen(true);
  };

  const confirmarCompra = async () => {
    if (!pending || !aceite) return;
    const { method, planoKey, label, price, planBase } = pending;
    await registrarAceite({
      aceito: true,
      contexto: 'checkout',
      plano: planoKey,
      preco_exibido: price,
      ciclo: ciclo,
      email: email || undefined,
      empresa_id: empresaId || undefined,
      metodo: method,
      versao_termos: TERMOS_VERSAO,
      versao_privacidade: PRIV_VERSAO,
      plan_base: planBase,
    });
    trackEvent('begin_checkout', {
      plan: planBase === 'rei' ? 'enterprise' : planBase,
      value: Number(String(price).replace(/[^0-9,]/g, '').replace(',', '.')) || undefined,
      currency: 'BRL',
      method,
    });
    fecharAceite();
    if (method === 'mp') abrirMp(planoKey, label);
    else void irParaPayPal(planoKey);
  };

  const formatarFeature = (text: string, isMissing = false) => {
    if (isMissing) {
      return (
        <span className="text-slate-400 line-through decoration-slate-400/60 font-normal mt-0.5">
          {text}
        </span>
      );
    }
    const lower = String(text).toLowerCase();
    // Classifique pela chave semântica do dicionário, não pelo texto traduzido.
    // Assim todos os idiomas recebem os mesmos ícones, cores e sombreamento.
    const featureKey =
      Object.entries(t).find(([key, value]) => {
        if (!key.startsWith('feat_')) return false;
        const translated = String(value);
        if (translated === text) return true;
        // feat_feedbacks contém {n}; comparar o modelo traduzido preserva
        // a chave semântica depois de inserir o limite mensal em qualquer idioma.
        if (key === 'feat_feedbacks' && translated.includes('{n}')) {
          const [before, after] = translated.split('{n}');
          return text.startsWith(before) && text.endsWith(after);
        }
        return false;
      })?.[0] ?? '';
    const Badge = ({ className, icon: Icon, children }: any) => (
      <span
        className={`font-bold border shadow-xs px-2 py-0.5 rounded-sm align-middle inline-flex items-center gap-1.5 mt-0.5 tracking-tight ${className}`}
      >
        {Icon && <Icon size={12} strokeWidth={2.5} />}
        {children}
      </span>
    );
    let icon = null;
    let badgeClass = 'text-indigo-700 bg-indigo-50 border-indigo-200/60';
    if (featureKey === 'feat_wpp' || lower.includes('wpp') || lower.includes('whatsapp')) {
      icon = MessageCircle;
      badgeClass = 'text-emerald-700 bg-emerald-50 border-emerald-200/60';
    } else if (
      [
        'feat_unit_ranking',
        'feat_unit_links',
        'feat_unit_management',
        'feat_unit_performance',
        'feat_unit_insights',
        'feat_priorities',
        'feat_strategic_radar',
        'feat_growth',
      ].includes(featureKey) ||
      lower.includes('ranking') ||
      lower.includes('unidade') ||
      lower.includes('ejecutivo') ||
      lower.includes('executivo') ||
      lower.includes('links de avaliação') ||
      lower.includes('temas por unidade') ||
      lower.includes('prioridades de ação') ||
      lower.includes('radar estratégico') ||
      lower.includes('oportunidades de crescimento') ||
      lower.includes('riscos e tendências')
    ) {
      icon = BarChart3;
      badgeClass = 'text-blue-700 bg-blue-50 border-blue-200/60';
    } else if (
      ['feat_ai', 'feat_ai_missing', 'feat_dot'].includes(featureKey) ||
      lower.includes('ia') ||
      lower.includes('ai') ||
      lower.includes('智能')
    ) {
      icon = Sparkles;
    } else if (
      featureKey === 'feat_report' ||
      lower.includes('relatório') ||
      lower.includes('report') ||
      lower.includes('informe') ||
      lower.includes('报告')
    ) {
      icon = FileText;
    } else if (
      ['feat_dashboard', 'feat_basic_charts', 'feat_multi'].includes(featureKey) ||
      lower.includes('dashboard') ||
      lower.includes('chart') ||
      lower.includes('graf')
    ) {
      icon = BarChart3;
    } else if (
      featureKey === 'feat_support' ||
      lower.includes('suporte') ||
      lower.includes('support')
    ) {
      icon = Headset;
    } else if (
      featureKey === 'feat_early' ||
      lower.includes('early') ||
      lower.includes('antecip')
    ) {
      icon = Rocket;
    } else if (featureKey === 'feat_feedbacks' || lower.includes('feedback')) {
      icon = Layers;
    }
    if (icon) {
      return (
        <Badge className={badgeClass} icon={icon}>
          {text}
        </Badge>
      );
    }
    return <span className="text-slate-600 font-medium mt-1">{text}</span>;
  };

  const periodLabel =
    ciclo === 'mensal'
      ? 'referente a 30 dias de acesso'
      : 'referente a 365 dias de acesso (pagamento anual antecipado)';

  return (
    <div className="w-full max-w-7xl mx-auto space-y-8">
      <div className="text-center space-y-3">
        <h2 className="text-2xl font-semibold text-white tracking-tight">{t.plans_title}</h2>
        <p className="text-sm text-white max-w-2xl mx-auto font-medium leading-relaxed">
          {[t.pay_paypal || 'PayPal', 'Mercado Pago'].join(' · ')}
        </p>
        <div
          className="inline-flex rounded-full border border-slate-600/80 bg-slate-800/80 p-1 text-sm shadow-inner mt-2 gap-0.5"
          role="group"
          aria-label={t.lang_name === 'English' ? 'Billing cycle' : t.lang_name === 'Español' ? 'Ciclo de cobro' : t.lang_name === '中文' ? '计费周期' : 'Ciclo de cobrança'}
        >
          <button
            type="button"
            onClick={() => setCiclo('mensal')}
            className={`min-w-22 px-5 py-2 rounded-full font-semibold transition-colors ${
              ciclo === 'mensal' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-300 hover:text-white'
            }`}
          >
            {labelMensal}
          </button>
          <button
            type="button"
            onClick={() => setCiclo('anual')}
            className={`min-w-22 px-5 py-2 rounded-full font-semibold transition-colors ${
              ciclo === 'anual' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-300 hover:text-white'
            }`}
          >
            {labelAnual}
          </button>
        </div>
      </div>
      <div className="max-w-3xl mx-auto text-center space-y-2">
        <h3 className="text-lg font-semibold text-white tracking-tight">Filtra Dot</h3>
        <p className="text-sm text-slate-300 leading-relaxed">
          {t.lang_name === 'English'
            ? 'Dot resolves your customers’ issues on WhatsApp at the autonomy level your company chooses, helps win back unhappy or low-rating customers, and, from Ultra on, also chats, monitors, briefs and runs missions. Every plan includes Dot; plans differ in price and message allowance.'
            : t.lang_name === 'Español'
              ? 'Dot resuelve los pendientes de tus clientes en WhatsApp con el nivel de autonomía que elige tu empresa, ayuda a recuperar a quien quedó insatisfecho o dejó una nota baja y, desde Ultra, también conversa, monitorea, resume el día y ejecuta misiones. Todos los planes incluyen Dot; cambian el precio y la cantidad de mensajes.'
              : t.lang_name === '中文'
                ? 'Dot 按企业选择的自主级别在 WhatsApp 上解决客户问题，帮助挽回不满意或给出低分的客户；Ultra 起还可聊天、监测、简报并执行任务。所有套餐均含 Dot，区别在于价格与消息量。'
                : 'O Dot resolve as pendências dos seus clientes no WhatsApp no nível de autonomia que a sua empresa escolher, ajuda a recuperar quem ficou insatisfeito ou deu nota baixa e, a partir do Ultra, também conversa, monitora, resume o dia e executa missões. Todos os planos incluem o Dot; o que muda é o preço e a quantidade de mensagens.'}
        </p>
        <p className="text-sm text-slate-400 leading-relaxed">
          {t.lang_name === 'English'
            ? 'Proactive messages are the ones your company starts, such as a reminder or the optional follow-up to a customer who left a low rating on WhatsApp and did not reach out within 24 hours — always with their consent, and you can turn it off. Replies within an ongoing conversation are not proactive.'
            : t.lang_name === 'Español'
              ? 'Los mensajes proactivos son los que inicia tu empresa, como un recordatorio o el retorno opcional a un cliente que dejó una nota baja en WhatsApp y no llamó en 24 horas — siempre con su consentimiento, y puedes desactivarlo. Las respuestas dentro de una conversación en curso no son proactivas.'
              : t.lang_name === '中文'
                ? '主动消息是由您的企业发起的消息，例如提醒，或在客户于 WhatsApp 给出低分且 24 小时内未联系时可选的跟进——始终需客户同意，您也可以关闭。正在进行的对话中的回复不属于主动消息。'
                : 'Mensagens proativas são as que a sua empresa inicia, como um lembrete ou o retorno opcional a um cliente que deixou o WhatsApp e não chamou em 24 horas — sempre com o consentimento dele, e você pode desligar. Respostas dentro de uma conversa em andamento não são proativas.'}
        </p>
      </div>
      {erro && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-center max-w-3xl mx-auto">
          {erro}
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-stretch">
        {plans.map((p) => {
          const key = ciclo === 'mensal' ? p.keyMensal : p.keyAnual;
          const price = formatPriceDisplay(ciclo === 'mensal' ? p.priceMensal : p.priceAnual);
          const period =
            ciclo === 'mensal'
              ? textOrFallback(t.per_month, '/mês')
              : textOrFallback(t.annual_billing, 'cobrança anual');
          const planBase = String(p.keyMensal || '')
            .replace(/-anual$/, '')
            .toLowerCase();
          const limit = resolveLimit(planBase, p.reviewLimit);
          const localized = featuresForPlan(planBase, limit, t);
          return (
            <div
              key={p.label}
              className={`rounded-2xl p-6 flex flex-col justify-between bg-white min-w-0 transition-all duration-300 ${
                p.highlight
                  ? 'border-2 border-indigo-600 shadow-2xl shadow-indigo-900/20 transform md:-translate-y-2'
                  : 'border border-slate-200 hover:border-indigo-300 shadow-xs'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-4 min-h-6">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{p.label}</p>
                  {p.highlight && labelPopular ? (
                    <span className="shrink-0 bg-indigo-600 text-white text-[10px] tracking-wide font-bold py-0.5 px-2 rounded-full uppercase shadow-xs leading-none">
                      {labelPopular}
                    </span>
                  ) : null}
                </div>
                <div className="mb-1">
                  <p className="text-2xl xl:text-3xl font-black text-slate-900 tracking-tight whitespace-nowrap leading-none">
                    {price}
                  </p>
                  <span className="text-xs font-semibold text-slate-400 mt-1.5 block">{period}</span>
                </div>
                <ul className="mt-6 space-y-3.5 border-t border-slate-100 pt-6">
                  {localized.features.map((f, i) => (
                    <li key={i} className="text-[13px] leading-snug flex items-start gap-2.5">
                      <Check size={16} className="text-emerald-500 shrink-0 mt-1.5" strokeWidth={3} />
                      {formatarFeature(f, false)}
                    </li>
                  ))}
                  {(localized.missing || []).map((mf, i) => (
                    <li key={`m-${i}`} className="text-[13px] leading-snug flex items-start gap-2.5 opacity-75">
                      <X size={16} className="text-red-400 shrink-0 mt-1" strokeWidth={2.5} />
                      {formatarFeature(mf, true)}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-8 space-y-2">
                <button
                  type="button"
                  disabled={!!loading}
                  onClick={() => iniciarCheckout('mp', key, planBase, p.label, price, limit)}
                  className="w-full py-3 rounded-xl text-sm font-bold transition-all duration-200 disabled:opacity-50 bg-[#009ee3] hover:bg-[#0088c6] text-white"
                >
                  Mercado Pago
                </button>
                <button
                  type="button"
                  disabled={!!loading}
                  onClick={() => iniciarCheckout('paypal', key, planBase, p.label, price, limit)}
                  className="w-full py-2.5 rounded-xl text-sm font-semibold bg-[#0070ba] hover:bg-[#005ea6] text-white disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading === `paypal-${key}` ? <Loader2 size={16} className="animate-spin" /> : null}
                  {loading === `paypal-${key}`
                    ? textOrFallback(t.redirecting, 'Redirecionando…')
                    : textOrFallback(t.pay_paypal, 'PayPal')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-12 flex flex-col sm:flex-row items-center justify-center gap-4 max-w-2xl mx-auto bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-5 shadow-xs">
        <div className="bg-emerald-500/20 p-2.5 rounded-full shrink-0">
          <ShieldCheck className="text-emerald-400" size={26} strokeWidth={2.5} />
        </div>
        <p className="text-sm text-white text-center sm:text-left leading-relaxed">
          <strong className="font-bold text-white">
            {textOrFallback(t.cancel_anytime, 'Cancele a qualquer momento. Sem multas.')}
          </strong>{' '}
          {textOrFallback(t.cancel_detail, 'O acesso permanece até o fim do período já pago.')}
        </p>
      </div>

      {pending && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs overflow-y-auto">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="aceite-titulo"
            className="w-full max-w-md bg-zinc-900 border border-zinc-700 rounded-2xl shadow-2xl p-5 sm:p-6 space-y-4 my-6"
          >
            <h3 id="aceite-titulo" className="text-lg font-bold text-zinc-50">
              {L('Confirmar contratação','Confirm subscription','Confirmar contratación','确认订阅')}
            </h3>

            <div className="text-sm text-zinc-300 space-y-2 leading-relaxed bg-zinc-950/70 border border-zinc-800 rounded-xl p-3">
              <p>
                {L('Ao continuar, você contratará o plano','By continuing, you will subscribe to the','Al continuar, contratarás el plan','继续即表示您将订阅')}{' '}
                <strong className="text-white">{pending.label}</strong> {L('por','plan for','por','方案，价格为')}{' '}
                <strong className="text-white">{pending.price}</strong>, {periodLabel}.{' '}
                <strong className="text-white">{L('Não há renovação automática','There is no automatic renewal','No hay renovación automática','不会自动续订')}</strong>{L(': ao fim do período, é necessária nova contratação e novo pagamento.',': at the end of the period, a new subscription and payment are required.',': al final del período se requiere una nueva contratación y un nuevo pago.','：期满后需要重新订阅并付款。')}
              </p>
              <p>
                {L('O plano inclui até','The plan includes up to','El plan incluye hasta','该方案每周期最多包含')}{' '}
                <strong className="text-white">{pending.reviewLimit.toLocaleString()}</strong> {L('avaliações por ciclo e as funcionalidades do plano selecionado. Não há garantia de resultado comercial.','reviews per cycle and the selected plan features. There is no guarantee of commercial results.','evaluaciones por ciclo y las funciones del plan seleccionado. No hay garantía de resultados comerciales.','条评价及所选方案功能。不保证商业结果。')}
              </p>
              <p>
                {L('Você poderá cancelar pelo painel. O acesso permanece até o fim do período já pago. Aplicam-se os','You can cancel in the dashboard. Access remains until the end of the paid period. The','Podrás cancelar desde el panel. El acceso permanece hasta el final del período pagado. Se aplican los','您可以在面板中取消。访问权限保留至已付周期结束。适用')}{' '}
                <a href="/termos" className="underline text-zinc-200" target="_blank" rel="noreferrer">
                  {L('Termos de Uso','Terms of Use','Términos de Uso','使用条款')}
                </a>{' '}
                {L('e a','and the','y la','和')}{' '}
                <a href="/privacidade" className="underline text-zinc-200" target="_blank" rel="noreferrer">
                  {L('Política de Privacidade','Privacy Policy','Política de Privacidad','隐私政策')}
                </a>
                .
              </p>
            </div>

            <label className="flex items-start gap-3 text-sm text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={aceite}
                onChange={(e) => setAceite(e.target.checked)}
                className="mt-1 rounded-sm border-zinc-600"
              />
              <span>{L('Li e aceito os Termos de Uso e a Política de Privacidade para esta contratação.','I have read and accept the Terms of Use and Privacy Policy for this subscription.','He leído y acepto los Términos de Uso y la Política de Privacidad para esta contratación.','我已阅读并接受本次订阅的使用条款和隐私政策。')}</span>
            </label>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={fecharAceite}
                className="flex-1 py-2.5 rounded-xl border border-zinc-600 text-zinc-200 text-sm font-semibold hover:bg-zinc-800"
              >
                {L('Voltar','Back','Volver','返回')}
              </button>
              <button
                type="button"
                disabled={!aceite}
                onClick={() => void confirmarCompra()}
                className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-sm font-bold"
              >
                {L('Continuar','Continue','Continuar','继续')}
              </button>
            </div>
          </div>
        </div>
      )}

      <MpTransparentCheckout
        open={mpOpen}
        onClose={() => setMpOpen(false)}
        planoKey={mpPlano?.key || ''}
        planoLabel={mpPlano?.label}
        empresaId={empresaId}
        email={email}
      />
    </div>
  );
}
