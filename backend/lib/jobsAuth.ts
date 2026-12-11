/**
 * Autorização dos endpoints internos (jobs/metrics) via JOBS_SECRET.
 *
 * Fail-closed em produção: sem JOBS_SECRET configurado ninguém entra
 * (antes /api/metrics ficava público quando o secret faltava).
 * Fora de produção segue aberto para desenvolvimento local, como os
 * jobs já faziam. Comparação em tempo constante via hash dos dois lados.
 */
import crypto from 'crypto';

export function timingSafeEqualStr(a: string, b: string): boolean {
  const digest = (v: string) => crypto.createHash('sha256').update(v).digest();
  return crypto.timingSafeEqual(digest(a), digest(b));
}

/** True se algum dos valores apresentados confere com o JOBS_SECRET. */
export function isJobsSecretAuthorized(
  env: { NODE_ENV?: string; JOBS_SECRET?: string },
  presented: Array<string | undefined>
): boolean {
  const secret = env.JOBS_SECRET?.trim();
  if (!secret) return env.NODE_ENV !== 'production';
  return presented.some((v) => !!v && timingSafeEqualStr(v, secret));
}
