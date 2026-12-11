/**
 * A1 + checkout órfão: aplica checkoutEmpresaAuthError com o token da
 * requisição e exige empresa_id. Checkout que ativa plano sem empresa
 * capturava dinheiro sem ativar ninguém (sem vínculo pagamento→conta):
 * agora é fail-closed (401 EMPRESA_ID_REQUIRED) — login/trial primeiro,
 * depois assinar vinculado à empresa. Renovação de expirado segue pelo
 * token billing escopado (#285), que passa por checkoutEmpresaAuthError.
 */
import type { Request, Response } from 'express';
import { extrairToken, verifyAccessToken } from './auth.js';
import { checkoutEmpresaAuthError } from './paymentGuard.js';
import { checkoutEmpresaRequiredError } from './paymentHighGuards.js';

/** Retorna true se pode seguir; se false, a resposta de erro já foi enviada. */
export function assertCheckoutEmpresa(req: Request, res: Response, empresaId: string | null): boolean {
  const required = checkoutEmpresaRequiredError(empresaId);
  if (required) {
    res.status(required.status).json({ error: required.error, code: required.code });
    return false;
  }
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
