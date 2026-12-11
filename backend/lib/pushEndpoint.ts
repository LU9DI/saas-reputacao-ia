/**
 * Validação de endpoint Web Push (anti-SSRF).
 * Só push services conhecidos, HTTPS, sem credenciais/porta customizada
 * e sem IP literal (privado/loopback/link-local nunca passa).
 */
const ALLOWED_SUFFIXES = [
  'fcm.googleapis.com',
  'android.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
  'notify.windows.com',
  'wns.windows.com',
];

export function isAllowedPushEndpoint(endpoint: unknown): boolean {
  if (typeof endpoint !== 'string' || endpoint.length > 2048) return false;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  if (url.username || url.password) return false;
  if (url.port && url.port !== '443') return false;
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host === 'localhost') return false;
  // IP literal (v4 ou v6) nunca é push service.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) return false;
  return ALLOWED_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`));
}
