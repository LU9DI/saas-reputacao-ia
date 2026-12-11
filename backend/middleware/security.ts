/**
 * Headers de segurança + request id (sem dependência helmet pesada).
 */
import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

/** Só charset conservador: o id é refletido no header e vai para logs. */
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;

export function sanitizeRequestId(value: string | undefined): string {
  return value && REQUEST_ID_PATTERN.test(value) ? value : crypto.randomUUID();
}

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction) {
  const id = sanitizeRequestId(String(req.headers['x-request-id'] || '').trim() || undefined);
  (req as any).requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}

export function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), interest-cohort=()'
  );
  // CSP report-only: observa violações sem quebrar clientes da API.
  res.setHeader(
    'Content-Security-Policy-Report-Only',
    "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
  );
  // API JSON — CSP restritiva no próprio browser do client é do Next; aqui só API
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  }
  next();
}
