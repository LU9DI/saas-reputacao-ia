/** A1: aplica checkoutEmpresaAuthError com o token da requisição. */
import type { Request, Response } from 'express';
import { extrairToken, verifyAccessToken } from './auth.js';
import { checkoutEmpresaAuthError } from './paymentGuard.js';

/** Retorna true se pode seguir; se false, a resposta de erro já foi enviada. */
export function assertCheckoutEmpresa(req: Request, res: Response, empresaId: string | null): boolean {
  if (!empresaId) return true;
  const token = extrairToken(req);
  let payload: { empresa_id?: string; role?: string; scope?: string } | null = null;
  if (token) {
    try {
      payload = verifyAccessToken(token);
    } catch {
      payload = null;
    }
  }
  const err = checkoutEmpresaAuthError(empresaId, payload, Boolean(token));
  if (err) {
    res.status(err.status).json({ error: err.error });
    return false;
  }
  return true;
}
