import crypto from 'crypto';
import type { Database } from 'sqlite';
import { getDb } from '../lib/db.js';
import { notifyN8n } from '../lib/n8n.js';
import { ativarTrial, type TrialResult } from './trialService.js';
import { TrialConflictError } from './trialService.js';
import { isReservedAdminEmail } from '../lib/adminIdentity.js';

export type LeadInput = {
  nome_empresa: string;
  email: string;
  senha: string;
  google_review_url?: string;
  whatsapp?: string;
  locale?: string;
  signup_ip: string;
  consent: boolean;
  source?: string;
};

/**
 * Resposta única e genérica (anti-enumeração e anti-pré-hijacking):
 * nunca expõe token, empresa_id, slug ou link, e é idêntica para e-mail
 * novo, e-mail já cadastrado e IP que já usou o trial. O trial só fica
 * utilizável depois da prova de posse do e-mail (verificação existente
 * em trialService.verificarTrialEmail).
 */
export type LeadResult = {
  success: true;
  lead_captured: true;
  verification_required: true;
  message: string;
};
import { TrialConflictError } from './trialService.js';

const GENERIC_MESSAGE =
  'Se o e-mail puder ser cadastrado, enviaremos um link de confirmação para ativar o teste. Verifique sua caixa de entrada.';

function genericResult(): LeadResult {
  return {
    success: true,
    lead_captured: true,
    verification_required: true,
    message: GENERIC_MESSAGE,
  };
}

export async function ensureLeadSchema(db: Database = getDb()): Promise<void> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      nome_empresa TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      google_review_url TEXT,
      whatsapp TEXT,
      source TEXT NOT NULL DEFAULT 'website',
      consent INTEGER NOT NULL DEFAULT 0,
      consent_at TIMESTAMPTZ,
      status TEXT NOT NULL DEFAULT 'captured',
      trial_empresa_id TEXT,
      trial_slug TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.exec('CREATE INDEX IF NOT EXISTS idx_leads_status_created ON leads(status, created_at)');
  await db.exec('CREATE INDEX IF NOT EXISTS idx_leads_trial_empresa ON leads(trial_empresa_id)');
}

export async function createLead(
  input: LeadInput,
  db: Database = getDb(),
): Promise<LeadResult> {
  const email = input.email.trim().toLowerCase();
  if (!input.consent) throw new Error('Consentimento explícito é necessário.');
  // E-mail admin reservado: lead público nunca registra essa conta.
  if (isReservedAdminEmail(email)) {
    throw new TrialConflictError('Este e-mail já utilizou o período de testes.');
  }

  await ensureLeadSchema(db);

  // Trial primeiro, sempre com verificação de e-mail: conta nasce
  // trial_pending, sem token/cookie, e só ativa pelo link enviado ao
  // dono da caixa. Conflito (e-mail ou IP já usados) vira a mesma
  // resposta genérica — sem criar nem sobrescrever nada.
  let trial;
  try {
    trial = await ativarTrial(
      {
        nome_empresa: input.nome_empresa,
        email,
        senha: input.senha,
        google_review_url: input.google_review_url,
        whatsapp: input.whatsapp,
        locale: input.locale,
        signup_ip: input.signup_ip,
      },
      db,
    );
  } catch (error) {
    if (error instanceof TrialConflictError || (error as any)?.name === 'TrialConflictError') {
      return genericResult();
    }
    throw error;
  }

  // Lead gravado sem sobrescrever registro existente do mesmo e-mail.
  const leadId = crypto.randomUUID();
  await db.run(
    `INSERT INTO leads
      (id,nome_empresa,email,google_review_url,whatsapp,source,consent,consent_at,status,trial_empresa_id,trial_slug,updated_at)
     VALUES (?,?,?,?,?,?,1,CURRENT_TIMESTAMP,'trial_pending',?,?,CURRENT_TIMESTAMP)
     ON CONFLICT(email) DO NOTHING`,
    [
      leadId,
      input.nome_empresa.trim(),
      email,
      input.google_review_url || null,
      input.whatsapp || null,
      (input.source || 'website').slice(0, 120),
      trial.empresa_id || null,
      trial.slug || null,
    ],
  );
  // Lead legado sem trial vinculado: vincula sem tocar nos demais campos.
  await db.run(
    `UPDATE leads
        SET status='trial_pending', trial_empresa_id=?, trial_slug=?, updated_at=CURRENT_TIMESTAMP
      WHERE lower(email)=lower(?) AND trial_empresa_id IS NULL`,
    [trial.empresa_id || null, trial.slug || null, email],
  ).catch(() => undefined);

  notifyN8n('lead.capturado', {
    nome_empresa: input.nome_empresa.trim(),
    email,
    source: input.source || 'website',
    consent: true,
  });

  return genericResult();
}
