'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useRouteId } from '../../utils/useRouteId';
import { apiFetch } from '../../utils/apiFailover';
import { readApiError } from '../../utils/apiError';
import { useLanguage } from '../../Contexts/LanguageContext';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';
import { BrandMark } from '../../components/BrandMark';

/** Barra de idioma fixa (topo direito). */
function LangBar() {
  return (
    <div className="fixed top-3 right-3 z-50">
      <LanguageSwitcher compact />
    </div>
  );
}

/** Marca no topo, centralizada. */
function BrandTop({ className = '' }: { className?: string }) {
  const { language } = useLanguage();
  const subtitle = language === 'en' ? 'Online reputation' : language === 'es' ? 'Reputación online' : language === 'zh' ? '在线声誉' : 'Reputação online';
  return (
    <div className={`flex justify-center mb-6 ${className}`}>
      <BrandMark href="/" size="sm" centered subtitle={subtitle} />
    </div>
  );
}

/** Cabeçalho com o nome da empresa avaliada. */
function HeaderEmpresa({ nome, tx }: { nome: string; tx: (key: string) => string }) {
  if (!nome) return null;
  return (
    <div className="text-center mb-6 space-y-1">
      <p className="text-[11px] uppercase tracking-widest text-zinc-500 font-medium">{tx('eval_label')}</p>
      <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">{nome}</h1>
    </div>
  );
}

/** Textos da página de avaliação — fallback se a chave faltar no dicionário. */
const EVAL_FALLBACK: Record<string, Record<string, string>> = {
  pt: {
    subtitle: 'Como foi sua experiência conosco hoje?',
    eval_label: 'Avaliação',
    help_improve: 'Sua resposta nos ajuda a melhorar o atendimento.',
    name_label: 'Seu nome (opcional)',
    name_placeholder: 'Como podemos te chamar?',
    rating_label: 'Sua nota',
    rating_hint: 'Toque nas estrelas para avaliar.',
    talk_title: 'Prefere falar com a gente?',
    talk_body: 'Sentimos muito pela experiência. Se puder, chame a empresa no WhatsApp para tentarmos resolver antes — é opcional, e você também pode avaliar no Google quando quiser.',
    google_invite_body: 'Se quiser, você também pode publicar sua avaliação no Google — sua opinião, seja qual for.',
    btn_google: 'Avaliar no Google',
    private_label: 'Prefere falar direto com a empresa? Conte aqui (opcional):',
    comment_label: 'Seu comentário (opcional)',
    comment_placeholder: 'Conte com detalhes para podermos resolver…',
    wpp_label: 'Seu WhatsApp (opcional)',
    wpp_placeholder: 'DDD + número (ex: 11999998888)',
    wpp_hint: 'Opcional. Usamos só para contato sobre esta avaliação, se você autorizar abaixo.',
    proactive_consent: 'Opcional, deixando seu WhatsApp acima: autorizo o Dot (atendente da empresa no WhatsApp) a me chamar em até 24 horas se eu não chamar primeiro, para conversar sobre esta avaliação. Sem marcar, ninguém te chama.',
    wpp_invalid: 'Informe um WhatsApp válido com DDD (ex: 11 99999-8888).',
    wpp_not_configured: 'A empresa ainda não configurou WhatsApp de suporte.',
    required: 'é obrigatório.',
    btn_send_wpp: 'Enviar e falar no WhatsApp',
    btn_send: 'Enviar avaliação',
    btn_open_wpp: 'Abrir WhatsApp da empresa',
    btn_talk_wpp: 'Falar no WhatsApp',
    sending: 'Enviando…',
    send_error: 'Não foi possível enviar. Tente novamente.',
    access_error: 'Não foi possível validar o acesso.',
    try_again: 'Tentar novamente',
    access_closed: 'Este link de avaliação não está disponível.',
    see_plans: 'Ver planos',
    thanks_title: 'Obrigado pelo feedback',
    thanks_body: 'Recebido, obrigado! Se quiser, você ainda pode falar com a empresa no WhatsApp ou avaliar no Google — a escolha é sua.',
    loading: 'Carregando…',
  },
  en: {
    subtitle: 'How was your experience with us today?',
    eval_label: 'Review',
    help_improve: 'Your answer helps us improve our service.',
    name_label: 'Your name (optional)',
    name_placeholder: 'What should we call you?',
    rating_label: 'Your rating',
    rating_hint: 'Tap the stars to rate.',
    talk_title: 'Prefer to talk to us?',
    talk_body: 'We are sorry about your experience. If you can, message the business on WhatsApp so we can try to resolve it first — it is optional, and you can also review on Google whenever you like.',
    google_invite_body: 'If you like, you can also publish your review on Google — your opinion, whatever it is.',
    btn_google: 'Review on Google',
    private_label: 'Prefer to talk directly to the business? Tell us here (optional):',
    comment_label: 'Your comment (optional)',
    comment_placeholder: 'Share details so we can help…',
    wpp_label: 'Your WhatsApp (optional)',
    wpp_placeholder: 'Country code + number',
    wpp_hint: 'Optional. Used only to contact you about this review, if you allow it below.',
    proactive_consent: 'Optional, if I leave my WhatsApp above: I allow Dot (the business WhatsApp assistant) to message me within 24 hours if I do not message first, to talk about this review. If unchecked, no one will message you.',
    wpp_invalid: 'Enter a valid WhatsApp number with area code.',
    wpp_not_configured: 'This business has not set up support WhatsApp yet.',
    required: 'is required.',
    btn_send_wpp: 'Send and open WhatsApp',
    btn_send: 'Send review',
    btn_open_wpp: 'Open business WhatsApp',
    btn_talk_wpp: 'Chat on WhatsApp',
    sending: 'Sending…',
    send_error: 'Could not send. Please try again.',
    access_error: 'Could not validate access.',
    try_again: 'Try again',
    access_closed: 'This review link is not available.',
    see_plans: 'See plans',
    thanks_title: 'Thank you for your feedback',
    thanks_body: 'Received, thank you! If you like, you can still message the business on WhatsApp or review on Google — the choice is yours.',
    loading: 'Loading…',
  },
  es: {
    subtitle: '¿Cómo fue su experiencia con nosotros hoy?',
    eval_label: 'Evaluación',
    help_improve: 'Tu respuesta nos ayuda a mejorar el servicio.',
    name_label: 'Tu nombre (opcional)',
    name_placeholder: '¿Cómo podemos llamarte?',
    rating_label: 'Tu nota',
    rating_hint: 'Toca las estrellas para evaluar.',
    talk_title: '¿Prefieres hablar con nosotros?',
    talk_body: 'Sentimos mucho tu experiencia. Si puedes, escribe a la empresa por WhatsApp para intentar resolverlo antes: es opcional, y también puedes evaluar en Google cuando quieras.',
    google_invite_body: 'Si quieres, también puedes publicar tu evaluación en Google: tu opinión, sea cual sea.',
    btn_google: 'Evaluar en Google',
    private_label: '¿Prefieres hablar directo con la empresa? Cuéntanos aquí (opcional):',
    comment_label: 'Tu comentario (opcional)',
    comment_placeholder: 'Cuéntanos con detalle para poder ayudar…',
    wpp_label: 'Tu WhatsApp (opcional)',
    wpp_placeholder: 'Código de país + número',
    wpp_hint: 'Opcional. Solo para contactarte sobre esta evaluación, si lo autorizas abajo.',
    proactive_consent: 'Opcional, dejando tu WhatsApp arriba: autorizo a Dot (asistente de la empresa en WhatsApp) a escribirme en 24 horas si no escribo primero, para conversar sobre esta evaluación. Si no lo marcas, nadie te escribirá.',
    wpp_invalid: 'Indica un WhatsApp válido con código de área.',
    wpp_not_configured: 'La empresa aún no configuró WhatsApp de soporte.',
    required: 'es obligatorio.',
    btn_send_wpp: 'Enviar y abrir WhatsApp',
    btn_send: 'Enviar evaluación',
    btn_open_wpp: 'Abrir WhatsApp de la empresa',
    btn_talk_wpp: 'Hablar por WhatsApp',
    sending: 'Enviando…',
    send_error: 'No se pudo enviar. Inténtalo de nuevo.',
    access_error: 'No se pudo validar el acceso.',
    try_again: 'Intentar de nuevo',
    access_closed: 'Este enlace de evaluación no está disponible.',
    see_plans: 'Ver planes',
    thanks_title: 'Gracias por tu feedback',
    thanks_body: 'Recibido, ¡gracias! Si quieres, aún puedes escribir a la empresa por WhatsApp o evaluar en Google: la elección es tuya.',
    loading: 'Cargando…',
  },
  zh: {
    subtitle: '您今天的体验如何？',
    eval_label: '评价',
    help_improve: '您的反馈有助于我们改进服务。',
    name_label: '您的姓名（可选）',
    name_placeholder: '我们如何称呼您？',
    rating_label: '您的评分',
    rating_hint: '点击星星评分。',
    talk_title: '想和我们聊聊吗？',
    talk_body: '很抱歉这次体验不佳。如果方便，请通过 WhatsApp 联系商家，让我们先尝试解决——这是可选的，您也可以随时到 Google 评价。',
    google_invite_body: '如果您愿意，也可以到 Google 发布您的评价——无论您的看法如何。',
    btn_google: '在 Google 评价',
    private_label: '想直接联系商家？在这里留言（可选）：',
    comment_label: '您的留言（可选）',
    comment_placeholder: '请详细说明，以便我们处理…',
    wpp_label: '您的 WhatsApp（可选）',
    wpp_placeholder: '国家代码 + 号码',
    wpp_hint: '可选。仅在您下方授权时，用于就本次评价联系您。',
    proactive_consent: '可选（留下上方 WhatsApp 时）：我同意 Dot（商家的 WhatsApp 助手）在我 24 小时内没有主动联系时联系我，聊聊本次评价。不勾选则无人联系您。',
    wpp_invalid: '请输入有效的 WhatsApp 号码。',
    wpp_not_configured: '商家尚未配置客服 WhatsApp。',
    required: '为必填项。',
    btn_send_wpp: '发送并打开 WhatsApp',
    btn_send: '发送评价',
    btn_open_wpp: '打开商家 WhatsApp',
    btn_talk_wpp: '通过 WhatsApp 联系',
    sending: '发送中…',
    send_error: '无法发送，请重试。',
    access_error: '无法验证访问权限。',
    try_again: '重试',
    access_closed: '此评价链接不可用。',
    see_plans: '查看套餐',
    thanks_title: '感谢您的反馈',
    thanks_body: '已收到，谢谢！如果您愿意，仍可通过 WhatsApp 联系商家或到 Google 评价——由您决定。',
    loading: '加载中…',
  },
};

/** Aceita BR (10/11 dígitos) ou internacional (12–15 com DDI). */
function whatsappValido(raw: string): boolean {
  const d = String(raw || '').replace(/\D/g, '');
  if (d.length === 10 || d.length === 11) return true; // BR sem DDI
  if (d.length >= 12 && d.length <= 15) return true;
  return false;
}

export default function PaginaAvaliacao() {
  const searchParams = useSearchParams();
  const empresaId = useRouteId();
  const unidadeId = searchParams.get('unidade_id') || searchParams.get('unidade') || '';
  const { language, t } = useLanguage();
  const tx = useMemo(() => {
    const fb = EVAL_FALLBACK[language] || EVAL_FALLBACK.pt;
    return (key: string) => {
      const fromDict = t?.[key];
      if (fromDict && String(fromDict).trim() && String(fromDict) !== key) return String(fromDict);
      return fb[key] || EVAL_FALLBACK.pt[key] || key;
    };
  }, [language, t]);

  const [name, setName] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [clientWhatsapp, setClientWhatsapp] = useState('');
  const [proactiveConsent, setProactiveConsent] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');
  const [trialValido, setTrialValido] = useState<boolean | null>(null);
  const [erroValidacao, setErroValidacao] = useState(false);
  const [nomeEmpresa, setNomeEmpresa] = useState('');
  const [googleReviewUrl, setGoogleReviewUrl] = useState('');
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);

  const totalStars = Array.from({ length: 5 }, (_, i) => i + 1);
  const validarAcesso = async () => {
    setErroValidacao(false);
    try {
      const response = await apiFetch(`/api/empresa/${empresaId}/validar`);
      const data = await response.json();
      if (data.valido) {
        setTrialValido(true);
        setNomeEmpresa(data.nome || '');
        setGoogleReviewUrl(data.google_review_url || '');
        setWhatsappUrl(data.whatsapp_url || null);
      } else {
        setTrialValido(false);
        setNomeEmpresa(data.nome || '');
      }
    } catch {
      setErroValidacao(true);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- validação inicial do link via API
    validarAcesso();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId]);

  const payloadBase = (selectedRating: number) => ({
    name: name || undefined,
    rating: selectedRating,
    comment,
    empresa_id: empresaId,
    website: '',
    client_whatsapp: clientWhatsapp.trim() || undefined,
    proactive_consent: proactiveConsent,
    canal: searchParams.get('canal') || undefined,
    locale: language,
    ...(unidadeId ? { unidade_id: unidadeId } : {}),
  });

  const mensagemClienteParaEmpresa = () => {
    const empresa =
      nomeEmpresa.trim() ||
      (language === 'en' ? 'your company' : language === 'es' ? 'su empresa' : 'vocês');
    const cliente = name.trim();
    const texto =
      language === 'en'
        ? `Hi, ${empresa}!\n\nI'd like to talk about my experience.${comment.trim() ? `\n\nWhat happened: ${comment.trim().slice(0, 280)}` : ''}\n\nThanks!${cliente ? `\n\n— ${cliente}` : ''}`
        : language === 'es'
          ? `¡Hola, ${empresa}!\n\nQuisiera hablar sobre mi experiencia.${comment.trim() ? `\n\nLo que ocurrió: ${comment.trim().slice(0, 280)}` : ''}\n\n¡Gracias!${cliente ? `\n\n— ${cliente}` : ''}`
          : `Olá, ${empresa}!\n\nGostaria de falar sobre minha experiência.${comment.trim() ? `\n\nO que aconteceu: ${comment.trim().slice(0, 280)}` : ''}\n\nObrigado!${cliente ? `\n\n— ${cliente}` : ''}`;
    return texto;
  };

  // Ordem de Lucas (2026-12-17): aviso educado de WhatsApp somente nas
  // notas 1-3; notas 4-5 redirecionam ao Google após enviar. O link do
  // Google segue visível para qualquer nota antes do envio.
  const handleStarClick = (selectedRating: number) => {
    if (loading) return;
    setRating(selectedRating);
    setErro('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) return;
    if (clientWhatsapp.trim() && !whatsappValido(clientWhatsapp)) {
      setErro(tx('wpp_invalid'));
      return;
    }
    setLoading(true);
    setErro('');
    try {
      const response = await apiFetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadBase(rating)),
      });
      if (!response.ok) {
        setErro(await readApiError(response, tx('send_error')));
        return;
      }
      const data = await response.json().catch(() => ({}));
      const destinoGoogle = data.google_review_url || googleReviewUrl;
      if (rating >= 4 && destinoGoogle) {
        window.location.href = destinoGoogle;
        return;
      }
      setSubmitted(true);
    } catch {
      setErro(tx('send_error'));
    } finally {
      setLoading(false);
    }
  };

  if (erroValidacao)
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-black text-zinc-100 p-4">
        <LangBar />
        <BrandTop />
        <p className="text-zinc-300 mb-4">{tx('access_error')}</p>
        <button
          type="button"
          onClick={validarAcesso}
          className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-semibold"
        >
          {tx('try_again')}
        </button>
      </div>
    );
  if (trialValido === null)
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-black text-zinc-400 gap-4">
        <LangBar />
        <BrandMark href={null} size="sm" centered />
        <span>{tx('loading')}</span>
      </div>
    );
  if (!trialValido)
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-zinc-950 text-white p-4">
        <LangBar />
        <BrandTop />
        {nomeEmpresa && <p className="text-lg font-semibold text-zinc-300 mb-2">{nomeEmpresa}</p>}
        <h1 className="text-2xl font-bold mb-4">{tx('access_closed')}</h1>
        <Link href="/" className="bg-indigo-600 px-6 py-3 rounded-xl font-semibold">
          {tx('see_plans')}
        </Link>
      </div>
    );
  if (submitted)
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-black text-white p-4">
        <LangBar />
        <BrandTop />
        <HeaderEmpresa nome={nomeEmpresa} tx={tx} />
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold mb-3">{tx('thanks_title')}</h1>
          <p className="text-zinc-400">{tx('thanks_body')}</p>
          <div className="space-y-3 mt-6">
            {rating !== null && rating <= 3 && (
              <p className="text-sm text-zinc-300">{tx('talk_body')}</p>
            )}
            {rating !== null && rating <= 3 && whatsappUrl && (
              <a href={`${whatsappUrl}${whatsappUrl.includes('?') ? '&' : '?'}text=${encodeURIComponent(mensagemClienteParaEmpresa())}`} className="block rounded-xl bg-emerald-600 text-white px-4 py-3 font-semibold text-center">
                {tx('btn_talk_wpp')}
              </a>
            )}
            {googleReviewUrl && (
              <>
                <p className="text-sm text-zinc-300">{tx('google_invite_body')}</p>
                <a href={googleReviewUrl} className="block rounded-xl bg-white text-zinc-900 px-4 py-3 font-semibold text-center">
                  {tx('btn_google')}
                </a>
              </>
            )}
          </div>
        </div>
      </div>
    );

  return (
    <div className="min-h-screen bg-black text-white p-4 sm:p-8">
      <LangBar />
      <div className="max-w-xl mx-auto pt-8">
        <BrandTop />
        <HeaderEmpresa nome={nomeEmpresa} tx={tx} />
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-5 sm:p-8 shadow-2xl">
          <p className="text-zinc-300 text-center mb-6">{tx('subtitle')}</p>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">{tx('name_label')}</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tx('name_placeholder')}
                className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-4 py-3 text-white outline-hidden focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">{tx('rating_label')}</label>
              <div className="flex justify-center gap-2">
                {totalStars.map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => handleStarClick(star)}
                    className={`text-4xl leading-none ${
                      rating && star <= rating ? 'text-yellow-400' : 'text-zinc-700'
                    }`}
                    aria-label={`${star} estrelas`}
                  >
                    ★
                  </button>
                ))}
              </div>
              <p className="text-xs text-zinc-500 text-center mt-2">{tx('rating_hint')}</p>
            </div>
            {rating !== null && (
              <div className="space-y-3 text-center">
                <p className="text-sm text-zinc-300">{tx('google_invite_body')}</p>
                {googleReviewUrl ? (
                  <a href={googleReviewUrl} className="block rounded-xl bg-white text-zinc-900 px-4 py-3 font-semibold text-center">
                    {tx('btn_google')}
                  </a>
                ) : (
                  <p className="text-xs text-amber-400">{tx('wpp_not_configured')}</p>
                )}
              </div>
            )}
            {rating !== null && rating <= 3 && (
              <>
                <div className="text-center space-y-1">
                  <p className="font-semibold text-white">{tx('talk_title')}</p>
                  <p className="text-sm text-zinc-400">{tx('talk_body')}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-300 mb-2">{tx('comment_label')}</label>
                  <textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={tx('comment_placeholder')}
                    rows={5}
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-4 py-3 text-white outline-hidden focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-300 mb-2">{tx('wpp_label')}</label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={clientWhatsapp}
                    onChange={(e) => setClientWhatsapp(e.target.value)}
                    placeholder={tx('wpp_placeholder')}
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-4 py-3 text-white outline-hidden focus:border-indigo-500"
                  />
                  <p className="text-xs text-zinc-500 mt-2">{tx('wpp_hint')}</p>
                </div>
                <label className="flex items-start gap-3 rounded-xl bg-zinc-900 border border-zinc-800 px-4 py-3 text-left cursor-pointer">
                  <input
                    type="checkbox"
                    checked={proactiveConsent}
                    onChange={(e) => setProactiveConsent(e.target.checked)}
                    className="mt-1 h-4 w-4 shrink-0 accent-indigo-600"
                  />
                  <span className="text-sm text-zinc-300">{tx('proactive_consent')}</span>
                </label>
              </>
            )}
            {rating !== null && (
              <>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-3 font-semibold"
                >
                  {loading ? tx('sending') : tx('btn_send')}
                </button>
                {rating <= 3 && whatsappUrl && (
                  <a
                    href={`${whatsappUrl}${whatsappUrl.includes('?') ? '&' : '?'}text=${encodeURIComponent(mensagemClienteParaEmpresa())}`}
                    className="block rounded-xl bg-emerald-600 text-white px-4 py-3 font-semibold text-center"
                  >
                    {tx('btn_talk_wpp')}
                  </a>
                )}
                {erro && <p className="text-sm text-red-400 text-center">{erro}</p>}
              </>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
