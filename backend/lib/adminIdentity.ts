/**
 * Identidade do admin — fail-closed.
 *
 * Admin NÃO é "quem tiver o e-mail X": é o registro semeado no banco
 * (empresa_id = 'admin') cujo e-mail confere com ADMIN_EMAIL configurado.
 * Sem ADMIN_EMAIL não há fallback público: nenhum login admin é concedido
 * por igualdade de e-mail, e o e-mail admin (configurado ou o legado
 * público das docs) é reservado — trial/lead/cadastro público nunca pode
 * registrá-lo, senão um atacante criaria a conta antes do seed e entraria
 * como admin com senha própria.
 */

/** E-mail que já foi fallback público no código/docs — sempre reservado. */
export const LEGACY_PUBLIC_ADMIN_EMAIL = 'admin@seusaas.com';

export function configuredAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
}

export function normalizeEmail(value: unknown): string {
  return String(value || '').trim().toLowerCase();
}

/** E-mail que nenhum fluxo público (trial/lead/cadastro) pode registrar. */
export function isReservedAdminEmail(value: unknown): boolean {
  const email = normalizeEmail(value);
  if (!email) return false;
  const configured = configuredAdminEmail();
  return email === LEGACY_PUBLIC_ADMIN_EMAIL || (configured !== '' && email === configured);
}

/**
 * Registro admin legítimo: semeado (empresa_id='admin') E e-mail igual ao
 * ADMIN_EMAIL configurado. Sem ADMIN_EMAIL => false (fail-closed); conta
 * comum com o e-mail admin, mas empresa_id != 'admin', também é false.
 */
export function isAdminRecord(usuario: any): boolean {
  if (!usuario || String(usuario.empresa_id) !== 'admin') return false;
  const configured = configuredAdminEmail();
  if (!configured) return false;
  return normalizeEmail(usuario.email) === configured;
}

/**
 * Conta com privilégio admin potencial (registro admin ou role admin no
 * banco) — usada para nunca emitir sessão admin fora do fluxo admin/MFA.
 */
export function hasAdminPrivilege(usuario: any): boolean {
  if (!usuario) return false;
  return (
    String(usuario.empresa_id) === 'admin' ||
    String(usuario.role || '') === 'admin' ||
    isAdminRecord(usuario)
  );
}

export function mfaEnabled(usuario: any): boolean {
  return Boolean(usuario && Number(usuario.mfa_enabled) === 1);
}
