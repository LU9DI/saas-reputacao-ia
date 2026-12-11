/**
 * Proteção CSRF para mutações autenticadas por cookie.
 *
 * O cookie de sessão é SameSite=None em produção (front e API em origens
 * distintas), então o browser o envia também em form cross-site. CORS não
 * impede o envio — só impede a leitura da resposta. Esta é a barreira:
 *
 * - Só mutações (POST/PUT/PATCH/DELETE) com cookie de sessão e sem
 *   Authorization: Bearer (Bearer não é credencial ambiente; MCP/jobs
 *   seguem funcionando). Webhooks e jobs têm autenticação própria
 *   (assinatura/segredo) e são isentos mesmo com cookie presente.
 * - Origin (ou Referer, na ausência dele) precisa estar na allowlist do
 *   CORS. Form/fetch cross-site de origem estranha = 403.
 * - Além disso, toda mutação por cookie exige header customizado
 *   (x-filtra-request, enviado pelo apiFetch do front) ou corpo JSON —
 *   nenhum dos dois é produzível por um form cross-site simples. Isso
 *   cobre também POST sem corpo e requests sem Origin/Referer.
 */
import type { NextFunction, Request, Response } from 'express';
import { isAllowedBrowserOrigin } from '../lib/cors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const EXEMPT_PREFIXES = ['/api/webhook/', '/api/jobs/', '/api/n8n/'];
const AUTH_COOKIES = ['saas_auth_token', 'auth_token'];

type CsrfEnv = {
  NODE_ENV?: string;
  CORS_ORIGINS?: string;
  APP_URL?: string;
  FRONTEND_URL?: string;
};

function hasAuthCookie(req: Request): boolean {
  const cookies = (req as any).cookies || {};
  if (AUTH_COOKIES.some((name) => Boolean(cookies[name]))) return true;
  // Fallback sem cookie-parser montado antes (defensivo).
  const raw = String(req.headers.cookie || '');
  return AUTH_COOKIES.some((name) => new RegExp(`(?:^|;\\s*)${name}=`).test(raw));
}

function originFromReferer(referer: string | undefined): string | null {
  if (!referer) return null;
  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}

function hasCustomHeaderOrJson(req: Request): boolean {
  if (String(req.headers['x-filtra-request'] || '').trim()) return true;
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  return contentType.includes('application/json') || contentType.includes('+json');
}

export function csrfProtection(env: CsrfEnv = process.env) {
  return function csrfMiddleware(req: Request, res: Response, next: NextFunction) {
    if (SAFE_METHODS.has(req.method.toUpperCase())) return next();

    const path = String(req.path || req.url || '').split('?')[0];
    if (path === '/mcp' || EXEMPT_PREFIXES.some((prefix) => path.startsWith(prefix))) {
      return next();
    }

    // Bearer é credencial explícita (MCP, clientes de API): não é CSRF.
    if (/^Bearer\s+\S+/i.test(String(req.headers.authorization || ''))) return next();

    // Sem cookie de sessão não há credencial ambiente para forjar
    // (login, lead, checkout público, reviews públicas etc.).
    if (!hasAuthCookie(req)) return next();

    const origin = String(req.headers.origin || '').trim();
    const browserOrigin = origin || originFromReferer(req.headers.referer) || '';
    if (browserOrigin && !isAllowedBrowserOrigin(browserOrigin, env)) {
      return res.status(403).json({ error: 'Origem não permitida.', code: 'CSRF_ORIGIN' });
    }

    if (!hasCustomHeaderOrJson(req)) {
      return res
        .status(403)
        .json({ error: 'Requisição bloqueada por proteção CSRF.', code: 'CSRF_HEADER' });
    }

    return next();
  };
}
