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
    low_title: 'Podemos resolver com você?',
    low_body: 'Sentimos muito pela experiência. Se puder, chame a empresa no WhatsApp para tentarmos resolver antes. Você também pode avaliar no Google quando quiser.',
    high_body: 'Que bom! Publique sua avaliação no Google.',
    btn_google: 'Avaliar no Google',
    private_label: 'Prefere falar direto com a empresa? Conte aqui (opcional):',
    comment_label: 'Seu comentário (opcional)',
    comment_placeholder: 'Conte com detalhes para podermos resolver…',
    wpp_label: 'Seu WhatsApp (opcional)',
    wpp_placeholder: 'DDD + número (ex: 11999998888)',
    wpp_hint: 'Usamos só para a empresa entrar em contato sobre esta reclamação.',
    wpp_invalid: 'Informe um WhatsApp válido com DDD (ex: 11 99999-8888).',
    wpp_not_configured: 'A empresa ainda não configurou WhatsApp de suporte.',
    required: 'é obrigatório.',
    btn_send_wpp: 'Enviar e falar no WhatsApp',
    btn_send_private: 'Enviar e resolver no WhatsApp',
    btn_open_wpp: 'Abrir WhatsApp da empresa',
    btn_talk_wpp: 'Falar no WhatsApp',
    sending: 'Enviando…',
    send_error: 'Não foi possível enviar. Tente novamente.',
    access_error: 'Não foi possível validar o acesso.',
    try_again: 'Tentar novamente',
    access_closed: 'Este link de avaliação não está disponível.',
    see_plans: 'Ver planos',
    thanks_title: 'Obrigado pelo feedback',
    thanks_body: 'Recebido. Se você deixou seu WhatsApp, a empresa vai falar com você para resolver.',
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
    low_title: 'Can we make it right?',
    low_body: 'We are sorry about your experience. If you can, message the business on WhatsApp so we can try to resolve it first. You can also review us on Google whenever you like.',
    high_body: 'Great! Publish your review on Google.',
    btn_google: 'Review on Google',
    private_label: 'Prefer to talk directly to the business? Tell us here (optional):',
    comment_label: 'Your comment (optional)',
    comment_placeholder: 'Share details so we can help…',
    wpp_label: 'Your WhatsApp (optional)',
    wpp_placeholder: 'Country code + number',
    wpp_hint: 'Used only so the business can contact you about this feedback.',
    wpp_invalid: 'Enter a valid WhatsApp number with area code.',
    wpp_not_configured: 'This business has not set up support WhatsApp yet.',
    required: 'is required.',
    btn_send_wpp: 'Send and open WhatsApp',
    btn_send_private: 'Send and resolve on WhatsApp',
    btn_open_wpp: 'Open business WhatsApp',
    btn_talk_wpp: 'Chat on WhatsApp',
    sending: 'Sending…',
    send_error: 'Could not send. Please try again.',
    access_error: 'Could not validate access.',
    try_again: 'Try again',
    access_closed: 'This review link is not available.',
    see_plans: 'See plans',
    thanks_title: 'Thank you for your feedback',
    thanks_body: 'Received. If you left your WhatsApp, the business will contact you to resolve it.',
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
    low_title: '¿Podemos resolverlo contigo?',
    low_body: 'Lamentamos tu experiencia. Si puedes, escribe a la empresa por WhatsApp para intentar resolverlo antes. También puedes evaluarnos en Google cuando quieras.',
    high_body: '¡Qué bueno! Publica tu evaluación en Google.',
    btn_google: 'Evaluar en Google',
    private_label: '¿Prefieres hablar directo con la empresa? Cuéntanos aquí (opcional):',
    comment_label: 'Tu comentario (opcional)',
    comment_placeholder: 'Cuéntanos con detalle para poder ayudar…',
    wpp_label: 'Tu WhatsApp (opcional)',
    wpp_placeholder: 'Código de país + número',
    wpp_hint: 'Solo para que la empresa contacte sobre este comentario.',
    wpp_invalid: 'Indica un WhatsApp válido con código de área.',
    wpp_not_configured: 'La empresa aún no configuró WhatsApp de soporte.',
    required: 'es obligatorio.',
    btn_send_wpp: 'Enviar y abrir WhatsApp',
    btn_send_private: 'Enviar y resolver por WhatsApp',
    btn_open_wpp: 'Abrir WhatsApp de la empresa',
    btn_talk_wpp: 'Hablar por WhatsApp',
    sending: 'Enviando…',
    send_error: 'No se pudo enviar. Inténtalo de nuevo.',
    access_error: 'No se pudo validar el acceso.',
    try_again: 'Intentar de nuevo',
    access_closed: 'Este enlace de evaluación no está disponible.',
    see_plans: 'Ver planes',
    thanks_title: 'Gracias por tu feedback',
    thanks_body: 'Recibido. Si dejaste tu WhatsApp, la empresa te contactará para resolverlo.',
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
    low_title: '我们可以为您解决问题吗？',
    low_body: '很抱歉这次体验不佳。如果方便，请先通过 WhatsApp 联系商家，我们会尽量先解决问题。您也可以随时在 Google 评价。',
    high_body: '太好了！请在 Google 发布您的评价。',
    btn_google: '在 Google 评价',
    private_label: '想直接联系商家？在这里留言（可选）：',
    comment_label: '您的留言（可选）',
    comment_placeholder: '请详细说明，以便我们处理…',
    wpp_label: '您的 WhatsApp（可选）',
    wpp_placeholder: '国家代码 + 号码',
    wpp_hint: '仅用于商家就本次反馈联系您。',
    wpp_invalid: '请输入有效的 WhatsApp 号码。',
    wpp_not_configured: '商家尚未配置客服 WhatsApp。',
    required: '为必填项。',
    btn_send_wpp: '发送并打开 WhatsApp',
    btn_send_private: '发送并通过 WhatsApp 处理',
    btn_open_wpp: '打开商家 WhatsApp',
    btn_talk_wpp: '通过 WhatsApp 联系',
    sending: '发送中…',
    send_error: '无法发送，请重试。',
    access_error: '无法验证访问权限。',
    try_again: '重试',
    access_closed: '此评价链接不可用。',
    see_plans: '查看套餐',
    thanks_title: '感谢您的反馈',
    thanks_body: '已收到。如果您留下了 WhatsApp，商家会联系您处理。',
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

  // Nota 1-3: aviso educado para resolver no WhatsApp antes, com botão
  // do Google visível. Nota 4-5: Google direto.
  const handleStarClick = (selectedRating: number) => {
    if (loading) return;
    setRating(selectedRating);
    setErro('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) return;
    if (rating <= 3 && clientWhatsapp.trim() && !whatsappValido(clientWhatsapp)) {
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
          {googleReviewUrl && (
            <a href={googleReviewUrl} className="mt-5 block rounded-xl bg-white text-zinc-900 px-4 py-3 font-semibold text-center">
              {tx('btn_google')}
            </a>
          )}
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
            {rating !== null && rating >= 4 && (
              <div className="space-y-3 text-center">
                <p className="text-sm text-zinc-300">{tx('high_body')}</p>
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
                  <p className="font-semibold text-white">{tx('low_title')}</p>
                  <p className="text-sm text-zinc-400">{tx('low_body')}</p>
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
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-3 font-semibold"
                >
                  {loading ? tx('sending') : tx('btn_send_private')}
                </button>
                {whatsappUrl && (
                  <a
                    href={`${whatsappUrl}${whatsappUrl.includes('?') ? '&' : '?'}text=${encodeURIComponent(mensagemClienteParaEmpresa())}`}
                    className="block rounded-xl bg-emerald-600 text-white px-4 py-3 font-semibold text-center"
                  >
                    {tx('btn_talk_wpp')}
                  </a>
                )}
                {googleReviewUrl && (
                  <a href={googleReviewUrl} className="block rounded-xl bg-white text-zinc-900 px-4 py-3 font-semibold text-center">
                    {tx('btn_google')}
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
