'use client';

/**
 * Ponte React → GA4. Monta uma única vez no layout raiz:
 * - carrega a tag em toda rota pública com Consent Mode negado por padrão;
 *   cookies/conversões só após aceite;
 * - registra `page_view` em cada mudança de rota do App Router (SPA);
 * - captura `contact` e `cta_click` por delegação de eventos, sem alterar
 *   cada link individualmente.
 */

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import {
  CONSENT_CHANGE_EVENT,
  isAnalyticsConfigured,
  isEnvironmentTrackable,
  loadAnalytics,
  readConsent,
  trackEvent,
  trackPageView,
} from '../lib/analytics';
import { contactChannelFromHref, isPageViewPath } from '../lib/analyticsPolicy';

export function GoogleAnalytics() {
  const pathname = usePathname();

  // Mudança de rota (inclui a primeira carga): um page_view por rota pública.
  useEffect(() => {
    if (!pathname) return;
    if (!isPageViewPath(pathname)) return;
    void loadAnalytics();
    trackPageView(pathname);
    if (pathname === '/planos') trackEvent('view_planos', { source: 'planos_page' });
  }, [pathname]);

  // Consentimento concedido depois do carregamento: mede a rota atual uma vez.
  useEffect(() => {
    if (!isAnalyticsConfigured()) return;
    const onConsent = () => {
      void loadAnalytics();
      if (readConsent() !== 'granted') return;
      // Sem reenviar page_view: o ping agregado da rota já saiu; o aceite
      // passa a valer para os próximos eventos e rotas com cookie.
      if (pathname === '/planos') trackEvent('view_planos', { source: 'planos_page' });
    };
    window.addEventListener(CONSENT_CHANGE_EVENT, onConsent);
    return () => window.removeEventListener(CONSENT_CHANGE_EVENT, onConsent);
  }, [pathname]);

  // Delegação: `contact` para links de contato e `cta_click` para [data-ga-cta].
  useEffect(() => {
    if (!isAnalyticsConfigured() || !isEnvironmentTrackable()) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      const anchor = target?.closest?.('a[href], [data-ga-cta]') as HTMLElement | null;
      if (!anchor) return;
      const cta = anchor.getAttribute('data-ga-cta');
      if (cta) {
        trackEvent('cta_click', {
          cta,
          placement: anchor.getAttribute('data-ga-placement') || undefined,
        });
      }
      const href = anchor.getAttribute('href');
      const channel = contactChannelFromHref(href);
      if (channel) trackEvent('contact', { channel });
      // Funil: clique para /teste inicia o trial; clique para planos registra
      // a intenção de ver preços. Sem PII: só plano genérico e placement.
      const path = (href || '').split(/[?#]/)[0];
      const placement = anchor.getAttribute('data-ga-placement') || window.location.pathname;
      if (path === '/teste' || cta === 'trial_start') {
        trackEvent('begin_trial', { plan: 'trial_7d', placement });
      }
      if (path === '/planos' || (href || '').endsWith('#planos') || cta === 'view_plans') {
        trackEvent('view_planos', { source: placement });
      }
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  return null;
}
