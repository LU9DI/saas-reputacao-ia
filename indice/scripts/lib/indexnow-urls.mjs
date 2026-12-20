// Allowlist do IndexNow: só URLs comerciais e os 39 hubs mantidos do
// /indice/ (poda aprovada em 20/12/2026). Folha município×segmento,
// município, ranking segmento×UF, aberturas e país estrangeiro NUNCA entram,
// mesmo com --all ou --urls-file: notificar massa podada recria o problema
// que a poda remove. Espelho idêntico em frontend/ e indice/ (deploys
// separados); o teste trava o comportamento nos dois.

export const INDEXNOW_HOST = 'filtraai.com';
export const INDEXNOW_MAX_URLS = 1000;

const UFS = new Set([
  'ac', 'al', 'ap', 'am', 'ba', 'ce', 'df', 'es', 'go', 'ma', 'mt', 'ms', 'mg',
  'pa', 'pb', 'pr', 'pe', 'pi', 'rj', 'rn', 'rs', 'ro', 'rr', 'sc', 'sp', 'se', 'to',
]);
const SEGMENTOS = new Set([
  'restaurantes', 'hoteis', 'clinicas', 'profissionais-de-saude',
  'saloes-de-beleza', 'academias', 'farmacias', 'oficinas', 'supermercados',
]);

/** Os 39 hubs mantidos: núcleo de 12 + 27 UFs multissegmento. */
export function isIndiceHubPath(pathname) {
  const p = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  if (p === '/indice' || p === '/indice/metodologia' || p === '/indice/rankings/ativos') return true;
  const uf = p.match(/^\/indice\/([a-z]{2})$/);
  if (uf) return UFS.has(uf[1]);
  const seg = p.match(/^\/indice\/rankings\/ativos\/([a-z-]+)$/);
  if (seg) return SEGMENTOS.has(seg[1]);
  return false;
}

/** Comercial = fora do /indice/; dentro dele, só hub mantido. */
export function isIndexNowUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.hostname !== INDEXNOW_HOST) return false;
    if (url.pathname === '/indice' || url.pathname.startsWith('/indice/')) {
      return isIndiceHubPath(url.pathname);
    }
    return true;
  } catch {
    return false;
  }
}

/** Filtra, deduplica e impõe o teto anti-massa. */
export function filterIndexNowUrls(candidates) {
  const urls = new Set();
  for (const candidate of candidates) {
    if (!isIndexNowUrl(candidate)) continue;
    const url = new URL(candidate);
    url.hash = '';
    url.search = '';
    urls.add(url.toString());
  }
  const list = [...urls];
  if (list.length > INDEXNOW_MAX_URLS) {
    throw new Error(
      `IndexNow allowlist excedeu o teto de ${INDEXNOW_MAX_URLS} URLs (${list.length}); ` +
      'envio em massa está bloqueado por desenho (poda do /indice/).'
    );
  }
  return list;
}
