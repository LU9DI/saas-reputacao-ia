'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Bot, CheckCircle2, Clock3, KeyRound, Lock, Play, RefreshCw, ShieldCheck, Target, Unlock } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { apiFetch } from '../utils/apiFailover';
import { BrandMark } from '../components/BrandMark';
import WhatsappPanel from './WhatsappPanel';
import { useLanguage } from '../Contexts/LanguageContext';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

type DotData = {
  status: any;
  decisions: any[];
  actions: any[];
  cases: any[];
  followups: any[];
  events: any[];
  briefing: any;
};

function headers(): HeadersInit {
  const h: Record<string, string> = {};
  try {
    const token = localStorage.getItem('filtra_token');
    if (token) h.Authorization = `Bearer ${token}`;
  } catch {}
  // Operações administrativas do Dot exigem o cabeçalho canônico (anti-CSRF).
  h['X-Dot-Admin'] = '1';
  return h;
}

async function getJson(path: string, options: RequestInit = {}) {
  const response = await apiFetch(path, { credentials: 'include', ...options, headers: { ...headers(), ...(options.headers || {}) } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body?.error || `Falha ${response.status}`);
  return body;
}

const pill = 'rounded-full border px-2.5 py-1 text-[11px] font-medium';
const panel = 'rounded-2xl border border-white/10 bg-white/2.5';

function dotPlanLabel(status: any): string {
  const normalize = (value: unknown) => {
    let plan = String(value || '').trim().toLowerCase();
    if (plan.endsWith('-anual')) plan = plan.slice(0, -'-anual'.length);
    if (plan === 'corp' || plan === 'corporate') return 'corporativo';
    return plan;
  };

  // O backend aceita os aliases "corp"/"corporate" e o sufixo "-anual".
  // A interface deve aplicar a mesma normalização ao valor bruto e ao rótulo.
  const plan = normalize(status?.plan);
  if (plan === 'corporativo') return 'corporativo';
  if (plan === 'rei' || plan === 'enterprise') return 'Enterprise';
  if (plan === 'ultra') return 'Ultra';

  const label = String(status?.plan_label || '').trim();
  const normalizedLabel = normalize(label);
  if (normalizedLabel === 'corporativo') return 'corporativo';
  if (normalizedLabel === 'rei' || normalizedLabel === 'enterprise') return 'Enterprise';
  if (normalizedLabel === 'ultra') return 'Ultra';
  return label || 'Plano não identificado';
}

export default function DotPage() {
  const { language } = useLanguage();
  const L = (pt: string, en: string, es: string, zh: string) =>
    language === 'en' ? en : language === 'es' ? es : language === 'zh' ? zh : pt;
  const [data, setData] = useState<DotData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [adminState, setAdminState] = useState<any>(null);
  const [pinInput, setPinInput] = useState('');
  const [resetPin, setResetPin] = useState('');
  const [resetSenha, setResetSenha] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // Consulta primeiro o status: quando o plano não autoriza o Dot, as rotas
      // operacionais retornam 403 e não devem esconder o plano real na interface.
      const status = await getJson('/api/dot/status');
      if (!status.access) {
        setData({ status, decisions: [], actions: [], cases: [], followups: [], events: [], briefing: null });
        setAdminState(null);
        setError(status.plan_identified
          ? L('O plano da empresa não inclui o Filtra Dot no painel.','The company plan does not include Filtra Dot in the dashboard.','El plan de la empresa no incluye Filtra Dot en el panel.','该企业套餐不包含面板中的 Filtra Dot。')
          : L('Não há uma empresa identificada para esta conta. O Filtra Dot no painel está nos planos Ultra, Corporativo e Enterprise.','No company is identified for this account. Filtra Dot in the dashboard is available on Ultra, Corporate and Enterprise plans.','No hay una empresa identificada para esta cuenta. Filtra Dot en el panel está en los planes Ultra, Corporativo y Enterprise.','此账户未关联企业。面板中的 Filtra Dot 适用于 Ultra、Corporativo 和 Enterprise 套餐。'));
        return;
      }
      const [decisions, actions, cases, followups, events, briefing, admin] = await Promise.all([
        getJson('/api/dot/decisions'),
        getJson('/api/dot/actions'),
        getJson('/api/dot/cases'),
        getJson('/api/dot/followups'),
        getJson('/api/dot/events'),
        getJson('/api/dot/briefing'),
        // Estado administrativo: se indisponível (ex.: ordem de publicação
        // entre frontend e API), a página continua funcionando normalmente.
        getJson('/api/dot/admin/state').catch(() => null),
      ]);
      setData({
        status,
        decisions: decisions.decisions || [],
        actions: actions.actions || [],
        cases: cases.cases || [],
        followups: followups.followups || [],
        events: events.events || [],
        briefing,
      });
      setAdminState(admin);
    } catch (e: any) {
      setError(e?.message || L('Não foi possível carregar o Filtra Dot.','Could not load Filtra Dot.','No se pudo cargar Filtra Dot.','无法加载 Filtra Dot。'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial do painel Dot (fetch)
    void load();
  }, [load]);

  const mutate = async (key: string, path: string, options: RequestInit = {}) => {
    setBusy(key);
    setNotice('');
    try {
      await getJson(path, options);
      setNotice(L('Operação concluída.','Operation completed.','Operación completada.','操作已完成。'));
      await load();
    } catch (e: any) {
      setError(e?.message || L('Operação não concluída.','Operation not completed.','Operación no completada.','操作未完成。'));
    } finally {
      setBusy(null);
    }
  };

  const runAdmin = async (path: string, options: RequestInit, successMessage: string) => {
    setAdminBusy(true);
    setError('');
    setNotice('');
    try {
      await getJson(path, options);
      setNotice(successMessage);
      setPinInput('');
      setResetPin('');
      setResetSenha('');
      await load();
    } catch (e: any) {
      setError(e?.message || L('Operação administrativa não concluída.','Administrative operation not completed.','Operación administrativa no completada.','管理操作未完成。'));
    } finally {
      setAdminBusy(false);
    }
  };

  const pending = useMemo(() => data?.decisions.filter((d) => d.status === 'pending' || d.status === 'prepared').length || 0, [data]);
  const prepared = useMemo(() => data?.actions.filter((a) => a.status === 'prepared').length || 0, [data]);
  const approved = useMemo(() => data?.actions.filter((a) => a.status === 'approved').length || 0, [data]);
  const activeCases = useMemo(() => data?.cases.filter((c) => !['resolved', 'completed'].includes(String(c.status))).length || 0, [data]);

  if (loading && !data) {
    return <div className="min-h-screen bg-[#050507] text-zinc-400 flex items-center justify-center"><RefreshCw className="mr-2 animate-spin" size={16} /> {L('Carregando Dot…','Loading Dot…','Cargando Dot…','正在加载 Dot…')}</div>;
  }

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050507]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-4">
            <BrandMark size="sm" href="/painel" subtitle="Filtra Dot" />
            <div className="hidden h-8 w-px bg-white/10 sm:block" />
            <div className="hidden sm:block">
              <div className="text-xs font-semibold uppercase tracking-[.2em] text-indigo-400">{L('Centro de execução','Execution center','Centro de ejecución','执行中心')}</div>
              <div className="text-sm text-zinc-400">{L('Decisões, aprovações e casos internos','Decisions, approvals and internal cases','Decisiones, aprobaciones y casos internos','决策、审批与内部案例')}</div>
            </div>
          </div>
          <div className="flex items-center gap-2"><LanguageSwitcher compact /><button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-sm text-zinc-300 hover:bg-white/5">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> {L('Atualizar','Refresh','Actualizar','刷新')}
          </button></div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {error && <div className="rounded-2xl border border-red-400/20 bg-red-500/5 px-4 py-3 text-sm text-red-200">{error}</div>}
        {notice && <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/5 px-4 py-3 text-sm text-emerald-200">{notice}</div>}

        <section className={`${panel} p-5 sm:p-6`}>
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <div className="flex items-center gap-2 text-indigo-300"><Bot size={20} /><span className="text-sm font-semibold">Filtra Dot</span></div>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{data?.briefing?.briefing?.headline || L('Centro de inteligência operacional','Operational intelligence center','Centro de inteligencia operativa','运营智能中心')}</h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-500">{data?.briefing?.briefing?.suggestedAction || L('O Dot observa sinais, cria decisões e prepara ações internas para aprovação humana.','Dot observes signals, creates decisions and prepares internal actions for human approval.','Dot observa señales, crea decisiones y prepara acciones internas para aprobación humana.','Dot 观察信号、形成决策，并准备内部行动以供人工审批。')}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {/* Fail-closed: plano ausente nunca deve ser apresentado como REI. */}
              <span className={`${pill} border-indigo-400/20 bg-indigo-400/5 text-indigo-200`}>{dotPlanLabel(data?.status)}</span>
              <span className={`${pill} ${data?.status?.access ? (data?.status?.enabled ? 'border-emerald-400/20 bg-emerald-400/5 text-emerald-200' : 'border-amber-400/20 bg-amber-400/5 text-amber-200') : 'border-zinc-400/20 bg-zinc-400/5 text-zinc-300'}`}>{data?.status?.access ? (data?.status?.enabled ? L('ATIVO','ACTIVE','ACTIVO','已启用') : L('DESLIGADO','OFF','DESACTIVADO','已停用')) : L('SEM ACESSO','NO ACCESS','SIN ACCESO','无访问权限')}</span>
              <span className={`${pill} border-white/10 bg-white/3 text-zinc-400`}>{L('aprovação humana obrigatória','human approval required','aprobación humana obligatoria','需要人工审批')}</span>
            </div>
          </div>
        </section>

        {adminState?.is_owner && (
          <section className={`${panel} p-5 sm:p-6`}>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="flex items-center gap-2 text-indigo-300"><KeyRound size={18} /><span className="text-sm font-semibold">{L('Administração do Dot','Dot administration','Administración del Dot','Dot 管理')}</span></div>
                <p className="mt-1 max-w-2xl text-xs leading-5 text-zinc-500">
                  {adminState.pin_configured
                    ? L('A senha de confirmação protege ações aprovadas e operações administrativas do Dot. A sessão dura 30 minutos e vale apenas para a sua conta.','The confirmation password protects approved actions and Dot administrative operations. The session lasts 30 minutes and applies only to your account.','La contraseña de confirmación protege las acciones aprobadas y las operaciones administrativas del Dot. La sesión dura 30 minutos y vale solo para tu cuenta.','确认密码保护已批准的行动和 Dot 管理操作。会话持续 30 分钟，仅适用于您的账户。')
                    : L('Defina a senha de confirmação da empresa: ela protege ações aprovadas e operações administrativas sensíveis.','Set the company confirmation password: it protects approved actions and sensitive administrative operations.','Define la contraseña de confirmación de la empresa: protege las acciones aprobadas y las operaciones administrativas sensibles.','设置企业确认密码：它保护已批准的行动和敏感管理操作。')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {adminState.session_active ? (
                  <>
                    <span className={`${pill} border-emerald-400/20 bg-emerald-400/5 text-emerald-200`}>{L('administração desbloqueada','administration unlocked','administración desbloqueada','管理已解锁')}</span>
                    <button type="button" disabled={adminBusy} onClick={() => void runAdmin('/api/dot/admin/session', { method: 'DELETE' }, L('Administração bloqueada.','Administration locked.','Administración bloqueada.','管理已锁定。'))} className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-xs text-zinc-300 hover:bg-white/5 disabled:opacity-50">
                      <Lock size={13} /> {L('Bloquear','Lock','Bloquear','锁定')}
                    </button>
                  </>
                ) : (
                  <>
                    <input
                      value={pinInput}
                      onChange={(ev) => setPinInput(ev.target.value.replace(/\D/g, '').slice(0, 6))}
                      type="password"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder={L('Senha de 6 dígitos','6-digit password','Contraseña de 6 dígitos','6 位密码')}
                      className="w-40 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-hidden focus:border-indigo-400/40"
                    />
                    {adminState.pin_configured ? (
                      <button type="button" disabled={adminBusy || pinInput.length !== 6} onClick={() => void runAdmin('/api/dot/admin/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: pinInput }) }, L('Administração desbloqueada por 30 minutos.','Administration unlocked for 30 minutes.','Administración desbloqueada por 30 minutos.','管理已解锁 30 分钟。'))} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                        <Unlock size={13} /> {L('Desbloquear','Unlock','Desbloquear','解锁')}
                      </button>
                    ) : (
                      <button type="button" disabled={adminBusy || pinInput.length !== 6} onClick={() => void runAdmin('/api/dot/admin/pin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: pinInput }) }, L('Senha de confirmação definida.','Confirmation password set.','Contraseña de confirmación definida.','确认密码已设置。'))} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                        <KeyRound size={13} /> {L('Definir senha','Set password','Definir contraseña','设置密码')}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
            {adminState.pin_configured && (
              <details className="mt-4 border-t border-white/5 pt-3">
                <summary className="cursor-pointer text-xs text-zinc-500 hover:text-zinc-300">{L('Esqueci a senha de confirmação — redefinir com a senha da conta','Forgot the confirmation password — reset with account password','Olvidé la contraseña de confirmación — restablecer con la contraseña de la cuenta','忘记确认密码——使用账户密码重置')}</summary>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input value={resetPin} onChange={(ev) => setResetPin(ev.target.value.replace(/\D/g, '').slice(0, 6))} type="password" inputMode="numeric" autoComplete="off" placeholder={L('Nova senha (6 dígitos)','New password (6 digits)','Nueva contraseña (6 dígitos)','新密码（6 位）')} className="w-44 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-hidden focus:border-indigo-400/40" />
                  <input value={resetSenha} onChange={(ev) => setResetSenha(ev.target.value)} type="password" autoComplete="current-password" placeholder={L('Senha atual da conta','Current account password','Contraseña actual de la cuenta','当前账户密码')} className="w-52 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-hidden focus:border-indigo-400/40" />
                  <button type="button" disabled={adminBusy || resetPin.length !== 6 || resetSenha.length < 4} onClick={() => void runAdmin('/api/dot/admin/pin/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: resetPin, senha: resetSenha }) }, L('Senha redefinida. As sessões anteriores foram encerradas.','Password reset. Previous sessions were closed.','Contraseña restablecida. Las sesiones anteriores se cerraron.','密码已重置，之前的会话已关闭。'))} className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-xs text-zinc-300 hover:bg-white/5 disabled:opacity-50">
                    <KeyRound size={13} /> {L('Redefinir senha','Reset password','Restablecer contraseña','重置密码')}
                  </button>
                </div>
              </details>
            )}
          </section>
        )}

        <WhatsappPanel />

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {([
            [pending, L('Decisões aguardando tratamento','Decisions awaiting handling','Decisiones en espera de tratamiento','待处理决策'), AlertTriangle],
            [prepared, L('Ações preparadas','Prepared actions','Acciones preparadas','已准备行动'), Target],
            [approved, L('Ações aprovadas','Approved actions','Acciones aprobadas','已批准行动'), CheckCircle2],
            [activeCases, L('Casos internos ativos','Active internal cases','Casos internos activos','进行中的内部案例'), ShieldCheck],
          ] as [unknown, string, LucideIcon][]).map(([value, label, Icon]) => (
            <div key={String(label)} className={`${panel} p-5`}>
              <Icon size={17} className="text-indigo-300" />
              <div className="mt-4 text-2xl font-semibold">{String(value)}</div>
              <div className="mt-1 text-xs text-zinc-500">{String(label)}</div>
            </div>
          ))}
        </section>

        <section className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
          <div className={`${panel} overflow-hidden`}>
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div><h2 className="font-semibold">{L('Decisões','Decisions','Decisiones','决策')}</h2><p className="mt-1 text-xs text-zinc-500">{L('O Dot explica o sinal e prepara opções; não executa sozinho.','Dot explains the signal and prepares options; it does not act on its own.','Dot explica la señal y prepara opciones; no actúa por su cuenta.','Dot 说明信号并准备选项；不会自行执行。')}</p></div>
              <button type="button" disabled={busy === 'monitor'} onClick={() => void mutate('monitor', '/api/dot/monitor/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })} className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs text-zinc-300 hover:bg-white/5 disabled:opacity-50">
                <Play size={13} /> {L('Rodar monitor','Run monitor','Ejecutar monitor','运行监测')}
              </button>
            </div>
            <div className="divide-y divide-white/5">
              {!data?.decisions.length && <div className="px-5 py-8 text-sm text-zinc-500">{L('Nenhuma decisão registrada ainda.','No decisions recorded yet.','Aún no hay decisiones registradas.','尚无决策记录。')}</div>}
              {data?.decisions.slice(0, 12).map((d) => (
                <div key={String(d.id)} className="p-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`${pill} border-white/10 bg-white/3 text-zinc-300`}>{String(d.priority || 'media').toUpperCase()}</span>
                        <span className="text-xs text-zinc-600">#{d.id}</span>
                      </div>
                      <h3 className="mt-2 text-sm font-semibold">{String(d.reason || L('Sinal detectado','Signal detected','Señal detectada','检测到信号'))}</h3>
                      <p className="mt-1 text-xs leading-5 text-zinc-500">{String(d.recommendation || '')}</p>
                    </div>
                    <span className="h-fit rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-zinc-500">{String(d.status || 'pending')}</span>
                  </div>
                  {Array.isArray(d.options) && <div className="mt-4 grid gap-2 sm:grid-cols-2">{d.options.map((option: any) => (
                    <button key={String(option.id)} type="button" disabled={busy === `prepare-${d.id}`} onClick={() => void mutate(`prepare-${d.id}`, `/api/dot/decisions/${d.id}/prepare-action`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ optionId: option.id }) })} className="rounded-xl border border-white/10 bg-black/10 p-3 text-left hover:border-indigo-400/30 hover:bg-indigo-400/5 disabled:opacity-50">
                      <div className="text-xs font-semibold text-zinc-200">{String(option.title)}</div>
                      <div className="mt-1 text-[11px] leading-4 text-zinc-500">{String(option.description)}</div>
                    </button>
                  ))}</div>}
                </div>
              ))}
            </div>
          </div>

          <div className={`${panel} overflow-hidden`}>
            <div className="border-b border-white/10 px-5 py-4"><h2 className="font-semibold">{L('Fila de ações','Action queue','Cola de acciones','行动队列')}</h2><p className="mt-1 text-xs text-zinc-500">{L('Preparar → aprovar → executar.','Prepare → approve → run.','Preparar → aprobar → ejecutar.','准备 → 批准 → 执行。')}</p></div>
            <div className="divide-y divide-white/5">
              {!data?.actions.length && <div className="px-5 py-8 text-sm text-zinc-500">{L('A fila está vazia.','The queue is empty.','La cola está vacía.','队列为空。')}</div>}
              {data?.actions.slice(0, 12).map((a) => (
                <div key={String(a.id)} className="p-5">
                  <div className="flex items-start justify-between gap-3"><div><div className="text-sm font-medium">{String(a.action)}</div><div className="mt-1 text-xs text-zinc-600">{L('Ação','Action','Acción','行动')} #{a.id}</div></div><span className={`${pill} border-white/10 bg-white/3 text-zinc-400`}>{String(a.status)}</span></div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {a.status === 'prepared' && <button type="button" disabled={busy === `approve-${a.id}`} onClick={() => void mutate(`approve-${a.id}`, `/api/dot/actions/${a.id}/approve`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"><CheckCircle2 size={13}/> {L('Aprovar','Approve','Aprobar','批准')}</button>}
                    {a.status === 'approved' && <button type="button" disabled={busy === `run-${a.id}`} onClick={() => void mutate(`run-${a.id}`, `/api/dot/actions/${a.id}/run`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/20 bg-emerald-400/5 px-3 py-2 text-xs font-semibold text-emerald-200 disabled:opacity-50"><Play size={13}/> {L('Executar','Run','Ejecutar','执行')}</button>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <div className={`${panel} overflow-hidden`}>
            <div className="border-b border-white/10 px-5 py-4"><h2 className="font-semibold">{L('Casos internos','Internal cases','Casos internos','内部案例')}</h2><p className="mt-1 text-xs text-zinc-500">{L('Execução interna rastreável, sem efeitos externos.','Traceable internal execution, with no external effects.','Ejecución interna rastreable, sin efectos externos.','内部执行可追溯，无外部影响。')}</p></div>
            <div className="divide-y divide-white/5">
              {!data?.cases.length && <div className="px-5 py-8 text-sm text-zinc-500">{L('Nenhum caso criado.','No cases created.','Ningún caso creado.','尚未创建案例。')}</div>}
              {data?.cases.slice(0, 10).map((c) => <div key={String(c.id)} className="p-4"><div className="flex justify-between gap-3"><span className="text-sm font-medium">{String(c.summary)}</span><span className="text-[11px] text-zinc-600">{String(c.status)}</span></div><div className="mt-1 text-xs text-zinc-500">{String(c.next_step)}</div></div>)}
            </div>
          </div>
          <div className={`${panel} overflow-hidden`}>
            <div className="border-b border-white/10 px-5 py-4"><h2 className="font-semibold">{L('Acompanhamentos','Follow-ups','Seguimientos','跟进事项')}</h2><p className="mt-1 text-xs text-zinc-500">{L('O resultado da ação volta para o ciclo de decisão.','The action result returns to the decision cycle.','El resultado de la acción vuelve al ciclo de decisión.','行动结果会回到决策循环。')}</p></div>
            <div className="divide-y divide-white/5">
              {!data?.followups.length && <div className="px-5 py-8 text-sm text-zinc-500">{L('Nenhum acompanhamento pendente.','No pending follow-ups.','Ningún seguimiento pendiente.','无待跟进事项。')}</div>}
              {data?.followups.slice(0, 10).map((f) => <div key={String(f.id)} className="p-4"><div className="flex items-center gap-2"><Clock3 size={14} className="text-amber-300"/><span className="text-sm">{String(f.status)}</span><span className="text-[11px] text-zinc-600">#{f.id}</span></div><div className="mt-1 text-xs text-zinc-500">{L('Vencimento','Due','Vencimiento','到期')} : {String(f.due_at || '—')}</div></div>)}
            </div>
          </div>
        </section>

        <section className={`${panel} overflow-hidden`}>
          <div className="border-b border-white/10 px-5 py-4"><h2 className="font-semibold">{L('Sinais recentes','Recent signals','Señales recientes','最近信号')}</h2></div>
          <div className="divide-y divide-white/5">
            {!data?.events.length && <div className="px-5 py-8 text-sm text-zinc-500">{L('Nenhum sinal registrado.','No signals recorded.','Ninguna señal registrada.','尚无信号记录。')}</div>}
            {data?.events.slice(0, 12).map((e) => (
              <div key={String(e.id)} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div><div className="text-sm font-medium">{String(e.title)}</div><div className="mt-1 text-xs text-zinc-500">{String(e.details)}</div></div>
                <span className={`${pill} ${e.severity === 'critical' ? 'border-red-400/20 bg-red-400/5 text-red-200' : 'border-amber-400/20 bg-amber-400/5 text-amber-200'}`}>{String(e.severity)}</span>
              </div>
            ))}
          </div>
        </section>

        <div className="flex items-center gap-2 text-xs text-zinc-600"><ShieldCheck size={14}/> {L('Governança ativa: aprovação explícita e efeitos externos bloqueados por padrão.','Governance active: explicit approval and external effects blocked by default.','Gobernanza activa: aprobación explícita y efectos externos bloqueados por defecto.','治理已启用：需要明确批准，外部影响默认阻止。')}</div>
      </main>
    </div>
  );
}
