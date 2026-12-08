/**
 * Alertas administrativos separados dos e-mails transacionais dos clientes.
 * Falhas administrativas nunca interrompem o fluxo principal da aplicação.
 */
import { enviarEmail } from './mailer.js';

const ADMIN_EMAIL = String(
  process.env.ADMIN_NOTIFICATION_EMAIL || 'projetosaas1@gmail.com'
).trim().toLowerCase();

export async function notificarAdminEvento(
  evento: string,
  detalhes: Record<string, string | number | null | undefined> = {}
): Promise<void> {
  if (!ADMIN_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ADMIN_EMAIL)) return;

  const linhas = Object.entries(detalhes)
    .filter(([, valor]) => valor !== undefined && valor !== null && String(valor).trim() !== '')
    .map(([chave, valor]) => `${chave}: ${String(valor).slice(0, 300)}`);
  const subject = `Filtra.AI — aviso administrativo: ${evento}`;
  const text = [
    'O Filtra.AI registrou um evento operacional.',
    '',
    `Evento: ${evento}`,
    `Data: ${new Date().toISOString()}`,
    ...linhas,
    '',
    'Mensagem automática; não responder aos clientes por este aviso.',
  ].join('\\n');

  try {
    const result = await enviarEmail({ to: ADMIN_EMAIL, subject, text });
    if (!result.ok) {
      console.warn('[admin-notification] envio não confirmado:', result.error || result.mode);
    }
  } catch (error: any) {
    console.warn('[admin-notification] falha:', error?.message || error);
  }
}
