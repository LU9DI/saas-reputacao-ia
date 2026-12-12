/**
 * Login do painel administrativo (e-mail + senha [+ MFA se ativo]).
 * JWT com rotação de chave (signAccessToken / verifyAccessToken).
 */
import type { Express, Request, Response } from 'express';
import type { Database } from 'sqlite';
import rateLimit from 'express-rate-limit';
import { ensureMfaColumns, issueMfaChallenge } from './mfa.js';
import { signAccessToken, verifyAccessToken, isBillingOnlyPayload } from './lib/auth.js';
import { verifyPasswordTimingSafe } from './lib/passwordVerify.js';
import { isAdminRecord } from './lib/adminIdentity.js';

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Muitas tentativas de login. Tente novamente mais tarde.' },
});

// Fail-closed: admin é o registro semeado (empresa_id='admin') com e-mail
// igual ao ADMIN_EMAIL configurado. Sem ADMIN_EMAIL, sem fallback público.
function isAdminUser(usuario: any): boolean {
  return isAdminRecord(usuario);
}

export function mountAdminLoginRoute(
  app: Express,
  getDb: () => Database,
  opts: {
    setAuthCookie: (res: Response, token: string) => void;
    JWT_SECRET: string;
  }
) {
  app.post('/api/admin/login', adminLoginLimiter, async (req: Request, res: Response) => {
    try {
      const email = String(req.body.email || '')
        .trim()
        .toLowerCase();
      const senha = String(req.body.senha || '');

      if (!email || !senha) {
        return res.status(400).json({ error: 'E-mail e senha são obrigatórios.' });
      }

      const db = getDb();
      await ensureMfaColumns(db);
      const usuario = await db.get('SELECT * FROM usuarios WHERE email = ?', [email]);

      // Bcrypt roda mesmo sem conta (hash dummy) e o 403 de não-admin só
      // sai após senha correta: nem timing nem status revelam cadastro/papel.
      const ok = await verifyPasswordTimingSafe(senha, usuario?.senha_hash);
      if (!usuario || !ok) {
        return res.status(401).json({ error: 'Credenciais inválidas.' });
      }

      if (!isAdminUser(usuario)) {
        return res.status(403).json({
          error:
            'Acesso restrito ao painel administrativo. Use /login com e-mail e senha para o painel da empresa.',
        });
      }

      if (usuario.mfa_enabled) {
        const challenge = issueMfaChallenge(usuario, opts.JWT_SECRET);
        return res.json({
          success: true,
          ...challenge,
          message: 'Informe o código do autenticador.',
        });
      }

      const token = signAccessToken({
        id: usuario.id,
        nome_funcionario: usuario.nome_funcionario,
        empresa_id: usuario.empresa_id,
        role: 'admin',
      });

      opts.setAuthCookie(res, token);

      return res.json({
        success: true,
        mfa_required: false,
        cookie_session: true,
        token,
        tokenPayload: {
          id: usuario.id,
          nome_funcionario: usuario.nome_funcionario,
          empresa_id: usuario.empresa_id,
          role: 'admin',
        },
      });
    } catch (e) {
      console.error('Erro no admin login:', e);
      return res.status(500).json({ error: 'Erro interno do servidor.' });
    }
  });

  app.get('/api/admin/me', async (req: Request, res: Response) => {
    try {
      const raw =
        (req as any).cookies?.auth_token ||
        (req as any).cookies?.saas_auth_token ||
        (req.headers.authorization?.startsWith('Bearer ')
          ? req.headers.authorization.slice(7)
          : null);

      if (!raw) {
        return res.status(401).json({ error: 'Não autenticado.' });
      }

      const decoded = verifyAccessToken(raw);
      if (isBillingOnlyPayload(decoded) || (decoded.role !== 'admin' && decoded.empresa_id !== 'admin')) {
        return res.status(403).json({ error: 'Não é admin.' });
      }

      return res.json({
        id: decoded.id,
        role: 'admin',
        empresa_id: decoded.empresa_id,
        nome_funcionario: decoded.nome_funcionario,
      });
    } catch {
      return res.status(401).json({ error: 'Sessão inválida ou expirada.' });
    }
  });

  app.post('/api/admin/logout', (_req: Request, res: Response) => {
    res.clearCookie('auth_token', { path: '/' });
    res.clearCookie('saas_auth_token', { path: '/' });
    return res.json({ success: true });
  });
}
