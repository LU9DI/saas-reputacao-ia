/**
 * CORS com lista de origens em produção.
 *
 * Env:
 *   CORS_ORIGINS=https://app.vercel.app,https://seudominio.com
 *   Se vazio em prod: usa APP_URL + FRONTEND_URL.
 *   Em development: reflete qualquer origin (credentials ok).
 *   Em produção sem allowlist: bloqueia Origin de browser (permite sem Origin = health/webhooks).
 */
import type { CorsOptions } from 'cors';

type CorsEnv = {
  NODE_ENV?: string;
  CORS_ORIGINS?: string;
  APP_URL?: string;
  FRONTEND_URL?: string;
};

/** Allowlist de origens do browser (mesma fonte do CORS e do CSRF). */
export function corsAllowlist(env: CorsEnv = process.env): string[] {
  const fromEnv = (env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
  const defaults = [env.APP_URL, env.FRONTEND_URL]
    .filter(Boolean)
    .map((s) => String(s).replace(/\/$/, ''));
  return [...new Set([...fromEnv, ...defaults])];
}

function isLoopbackOrigin(origin: string): boolean {
  try {
    const { hostname, protocol } = new URL(origin);
    return (
      (protocol === 'http:' || protocol === 'https:') &&
      (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1')
    );
  } catch {
    return false;
  }
}

/**
 * Origem de browser confiável para mutação autenticada por cookie.
 * Produção: só a allowlist do CORS (fail-closed se vazia).
 * Fora de produção: allowlist + loopback (front local em outra porta).
 */
export function isAllowedBrowserOrigin(origin: string, env: CorsEnv = process.env): boolean {
  const normalized = String(origin || '').trim().replace(/\/$/, '');
  if (!normalized || normalized === 'null') return false;
  if (corsAllowlist(env).includes(normalized)) return true;
  if (env.NODE_ENV !== 'production' && isLoopbackOrigin(normalized)) return true;
  return false;
}

export function buildCorsOptions(): CorsOptions {
  const isProd = process.env.NODE_ENV === 'production';

  const allowlist = corsAllowlist();

  if (!isProd) {
    return { origin: true, credentials: true };
  }

  if (allowlist.length === 0) {
    console.warn(
      '[cors] PRODUÇÃO sem CORS_ORIGINS/APP_URL/FRONTEND_URL — requests com Origin serão bloqueados.'
    );
  }

  return {
    origin(origin, callback) {
      // curl, healthchecks, webhooks server-to-server
      if (!origin) return callback(null, true);
      if (allowlist.includes(origin)) return callback(null, true);
      console.warn(`[cors] origem bloqueada: ${origin}`);
      callback(new Error(`Origin não permitida: ${origin}`));
    },
    credentials: true,
  };
}
