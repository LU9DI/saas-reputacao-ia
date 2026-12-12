/** Regras de autenticação de clientes (empresa). */
import type { Database } from 'sqlite';
import type { Response, Request } from 'express';
import { getDb } from '../lib/db.js';
import { setAuthCookie, signAccessToken, signBillingToken } from '../lib/auth.js';
import { writeAudit, clientIp } from '../lib/auditLog.js';
import { verifyPasswordTimingSafe } from '../lib/passwordVerify.js';
import { empresaTemAcesso } from './billingService.js';
import {
  hasAdminPrivilege,
  isAdminRecord,
  mfaEnabled,
} from '../lib/adminIdentity.js';

export type LoginInput = {
  email?: string;
  login?: string;
  senha: string;
};

export type LoginResult = {
  success: true;
  /** Fase 1 JWT: cookie httpOnly setado; front não grava token. */
  cookie_session: true;
  token: string;
  tokenPayload: { id: string; nome_funcionario: string; empresa_id: string };
  /** true quando a empresa está expirada: token escopado só p/ checkout. */
  billing_only?: boolean;
  scope?: string;
  message?: string;
};

export class AuthUnauthorizedError extends Error {
  status = 401;
  constructor(message = 'Credenciais inválidas.') {
    super(message);
    this.name = 'AuthUnauthorizedError';
  }
}

export class AuthAccessDeniedError extends Error {
  status = 403;
  code?: string;
  constructor(
    message = 'Acesso encerrado. Renove a assinatura para continuar.',
    code?: string
  ) {
    super(message);
    this.name = 'AuthAccessDeniedError';
    this.code = code;
  }
}

async function findUsuario(db: Database, email: string): Promise<any | null> {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return null;
  return db.get(`SELECT * FROM usuarios WHERE lower(email) = lower(?) LIMIT 1`, [normalized]);
}

export async function loginEmpresa(
  input: LoginInput,
  res: Response,
  db: Database = getDb(),
  req?: Request
): Promise<LoginResult> {
  const senha = String(input.senha || '');
  const identifier = String(input.email || '').trim().toLowerCase();
  const ip = req ? clientIp(req) : null;
  const ua = req ? String(req.headers['user-agent'] || '').slice(0, 200) : null;

  if (!identifier || !senha) throw new AuthUnauthorizedError();

  let billingOnly = false;
  const usuario = await findUsuario(db, identifier);
  // Roda o bcrypt mesmo sem conta (hash dummy): timing não revela cadastro.
  const senhaOk = await verifyPasswordTimingSafe(senha, usuario?.senha_hash);
  if (!usuario?.senha_hash) {
    await writeAudit(db, {
      action: 'auth.login_failed',
      result: 'denied',
      target: identifier.slice(0, 64),
      ip,
      user_agent: ua,
      detail: 'usuário não encontrado',
    });
    throw new AuthUnauthorizedError();
  }

  if (!senhaOk) {
    await writeAudit(db, {
      action: 'auth.login_failed',
      actor_user_id: usuario.id,
      empresa_id: usuario.empresa_id,
      result: 'denied',
      target: identifier.slice(0, 64),
      ip,
      user_agent: ua,
      detail: 'senha inválida',
    });
    throw new AuthUnauthorizedError();
  }

  // Conta admin nunca recebe sessão pelo login de empresa sem passar pelo
  // fluxo admin: com MFA ativo, o TOTP é obrigatório (sem bypass); sem
  // registro admin válido (ADMIN_EMAIL ausente/divergente), fail-closed.
  if (hasAdminPrivilege(usuario) && (!isAdminRecord(usuario) || mfaEnabled(usuario))) {
    await writeAudit(db, {
      action: 'auth.login_denied_admin_flow',
      actor_user_id: usuario.id,
      empresa_id: usuario.empresa_id,
      actor_role: 'admin',
      result: 'denied',
      ip,
      user_agent: ua,
      detail: mfaEnabled(usuario)
        ? 'admin com MFA tentou login de empresa'
        : 'registro admin sem ADMIN_EMAIL correspondente',
    });
    throw new AuthAccessDeniedError(
      'Conta administrativa: faça login pelo painel admin (/admin/login), com MFA se ativo.',
      'ADMIN_LOGIN_REQUIRED'
    );
  }

  if (String(usuario.empresa_id) !== 'admin') {
    const empresa = await db.get('SELECT status, expira_em FROM empresas WHERE id = ?', [
      usuario.empresa_id,
    ]);
    if (!empresa) {
      await writeAudit(db, {
        action: 'auth.login_denied_access',
        actor_user_id: usuario.id,
        empresa_id: usuario.empresa_id,
        result: 'denied',
        ip,
        user_agent: ua,
        detail: 'empresa inexistente',
      });
      throw new AuthAccessDeniedError();
    }
    if (!empresaTemAcesso(empresa)) {
      // Credencial válida, assinatura expirada: emite token escopado
      // (scope='billing', 2h) só para checkout/renovação da própria
      // empresa. Sem acesso a painel/produto (autenticarToken rejeita).
      billingOnly = true;
    }
  }

  const tokenPayload = {
    id: usuario.id,
    nome_funcionario: usuario.nome_funcionario,
    empresa_id: usuario.empresa_id,
    // role 'admin' só para o registro admin válido; role gravada no banco
    // nunca eleva conta comum a admin.
    role: isAdminRecord(usuario)
      ? 'admin'
      : usuario.role && String(usuario.role) !== 'admin'
        ? String(usuario.role)
        : 'empresa',
  };
  const token = billingOnly ? signBillingToken(tokenPayload) : signAccessToken(tokenPayload);
  setAuthCookie(res, token, billingOnly ? 2 * 60 * 60 * 1000 : undefined);
  await writeAudit(db, {
    action: billingOnly ? 'auth.login_billing_only' : 'auth.login',
    actor_user_id: usuario.id,
    actor_role: usuario.empresa_id === 'admin' ? 'admin' : 'empresa',
    empresa_id: usuario.empresa_id,
    result: 'ok',
    ip,
    user_agent: ua,
  });
  return {
    success: true,
    // Fase 1 JWT: cookie httpOnly já setado; front não grava token.
    cookie_session: true,
    token,
    ...(billingOnly
      ? {
          billing_only: true,
          scope: 'billing',
          message:
            'Assinatura expirada. Escolha um plano para renovar; após o pagamento, faça login novamente.',
        }
      : {}),
    tokenPayload: {
      id: tokenPayload.id,
      nome_funcionario: tokenPayload.nome_funcionario,
      empresa_id: tokenPayload.empresa_id,
    },
  };
}
