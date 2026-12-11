import { resolveClientIp } from '../lib/paymentGuard.js';
import type { Express, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { validateBody, type Schema } from '../middleware/validate.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { createLead } from '../services/leadService.js';
import { TrialConflictError, TrialValidationError } from '../services/trialService.js';

const schemaLead: Schema = {
  nome_empresa: { required: true, type: 'string', min: 2, max: 120, message: 'Nome da empresa inválido.' },
  email: { required: true, type: 'email' },
  senha: { required: true, type: 'password_empresa' },
  google_review_url: { required: false, type: 'url', max: 500 },
  whatsapp: { required: false, type: 'string', max: 20 },
  locale: { required: false, type: 'string', max: 8 },
  consent: { required: true, type: 'boolean', message: 'Consentimento explícito é necessário.' },
  source: { required: false, type: 'string', max: 120 },
};

function clientIp(req: Request): string {
  // A3: req.ip (trust proxy=1), não o X-Forwarded-For cru forjável.
  return resolveClientIp(req);
}

const leadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Limite de captações excedido. Tente novamente mais tarde.' },
});

export function mountLeadRoutes(app: Express) {
  app.post(
    '/api/lead',
    leadLimiter,
    validateBody(schemaLead),
    asyncHandler(async (req: Request, res: Response) => {
      try {
        const result = await createLead(
          {
            nome_empresa: String(req.body.nome_empresa),
            email: String(req.body.email),
            senha: String(req.body.senha),
            google_review_url: req.body.google_review_url ? String(req.body.google_review_url) : undefined,
            whatsapp: req.body.whatsapp ? String(req.body.whatsapp) : undefined,
            locale: req.body.locale ? String(req.body.locale) : undefined,
            consent: req.body.consent === true,
            source: req.body.source ? String(req.body.source) : 'website',
            signup_ip: clientIp(req),
          },
          undefined,
        );
        return res.status(201).json(result);
      } catch (e: any) {
        if (e instanceof TrialConflictError || e?.name === 'TrialConflictError') {
          // Anti-enumeração: conflito responde igual ao sucesso genérico.
          return res.status(201).json({
            success: true,
            lead_captured: true,
            verification_required: true,
            message:
              'Se o e-mail puder ser cadastrado, enviaremos um link de confirmação para ativar o teste. Verifique sua caixa de entrada.',
          });
        }
        if (e instanceof TrialValidationError || e?.name === 'TrialValidationError') {
          return res.status(400).json({ error: e.message });
        }
        console.error('[lead]', e?.code, e?.message || e);
        return res.status(500).json({ error: 'Não foi possível processar sua inscrição.' });
      }
    }),
  );
}
