const STATE_KEY = 'active_origin';
/**
 * Janela sticky de failover (DSV4 REQ-STATE-04 / D-13): após entrar em fallback,
 * nenhuma sondagem é permitida antes de `changedAt + STICKY_WINDOW_MS`.
 * DEVE permanecer alinhada a `frontend/src/app/lib/failoverState.ts`.
 */
const STICKY_WINDOW_MS = 6 * 60 * 60 * 1000;
const STICKY_JITTER_RATIO = 0.15;
const PUBLIC_HTML_CACHE_TTL_SECONDS = 86400; // 24h: cota Workers Free 100k/dia (23/12/2026)
const RETRYABLE = new Set([402, 429, 500, 502, 503, 504, 521, 522, 523, 524]);
const WEBHOOK_PATH = '/_failover/vercel';
const STATIC_ORIGIN = 'https://filtra-ai-frontend.filtra-ai.workers.dev';
const API_ORIGIN = 'https://filtra-ia-api.onrender.com';
const CACHEABLE_PREFIXES = [
  '/', '/en', '/es', '/zh',
  '/filtra-ai', '/avaliacoes-google', '/feedback-de-clientes',
  '/analise-de-avaliacoes-com-ia', '/gestao-de-reputacao-online',
  '/agencias', '/clinicas', '/franquias', '/auditoria-gratuita', '/planos',
  '/pedir-estrela-vs-filtrar', '/tourism', '/restaurants', '/hotels', '/associations', '/partners',
  '/reputacao-google', '/como-melhorar-avaliacoes-google',
  '/monitoramento-reputacao-online', '/gestao-de-feedback', '/blog',
  // Paginas comerciais/SEO publicas (Batch A e anteriores) que ficavam fora
  // do cache de HTML: cada crawl/pageview batia na origem.
  '/saloes', '/pendencias-whatsapp-clientes',
  '/como-pedir-avaliacao-google-sem-review-gating',
  '/api-oficial-whatsapp-vs-qr-code', '/atendimento-whatsapp-fora-do-horario',
  '/atendimento-whatsapp-controle-humano', '/atendente-whatsapp',
  '/recuperar-cliente-insatisfeito-whatsapp', '/restaurantes', '/hoteis',
  '/associacoes', '/parceiros', '/como-funciona', '/sobre', '/metodologia',
  '/glossario', '/calculadora-nota-google',
  '/comparativo-software-gestao-reputacao', '/privacidade', '/exclusao-de-dados',
];

function normalizeOrigin(value) { return new URL(value).origin; }

function publicPath(pathname) {
  const privatePrefixes = [
    '/painel', '/admin', '/login', '/widget',
    '/recuperar-senha', '/redefinir-senha',
    '/forgot-password', '/reset-password', '/password-reset',
  ];
  if (
    pathname.startsWith('/api/') ||
    privatePrefixes.some((prefix) => pathname === prefix || pathname.startsWith(prefix + '/')) ||
    pathname === WEBHOOK_PATH
  ) return false;
  return CACHEABLE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + '/'));
}

/**
 * Sitemaps e robots.txt são ativos de descoberta estática: nunca devem ficar
 * indisponíveis por causa da janela de failover nem depender exclusivamente do
 * processo do Render (free tier adormece e gera cold-start 502/503). Eles são
 * buscados da origem confiável (Vercel, que não adormece) mesmo durante failover.
 */
function isSitemapPath(pathname) {
  return pathname === '/robots.txt' || pathname === '/sitemap.xml' || pathname === '/sitemap-comercial.xml' || pathname === '/sitemap-index.xml';
}

const DISCOVERY_CACHE_CONTROL = 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600';
const STATIC_ASSET_PATH = /^\/_next\/static\//;

function isDiscoveryCacheRequest(request) {
  if (!['GET', 'HEAD'].includes(request.method)) return false;
  const url = new URL(request.url);
  return isSitemapPath(url.pathname) && !url.search &&
    !request.headers.has('authorization') && !request.headers.has('cookie');
}

function isStaticAssetRequest(request) {
  if (!['GET', 'HEAD'].includes(request.method)) return false;
  const url = new URL(request.url);
  return STATIC_ASSET_PATH.test(url.pathname) &&
    !request.headers.has('authorization') && !request.headers.has('cookie');
}

async function readEdgeCache(request) {
  try {
    const cached = await caches.default.match(new Request(request.url, { method: 'GET' }));
    return cached || null;
  } catch { return null; }
}

function storeEdgeCache(request, response, cacheControl, ctx) {
  // GET-only: um HEAD miss gravaria corpo vazio sob a chave GET e o GET
  // seguinte receberia sitemap/asset vazio do cache (bloqueador GPT #319).
  if (request.method !== 'GET') return;
  if (!response || response.status !== 200 || response.headers.has('set-cookie')) return;
  const stored = response.clone();
  const headers = new Headers(stored.headers);
  headers.set('cache-control', cacheControl);
  headers.delete('content-length'); headers.delete('content-encoding');
  const write = caches.default.put(
    new Request(request.url, { method: 'GET' }),
    new Response(stored.body, { status: 200, headers }),
  ).catch(() => {});
  if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(write);
  return write;
}

function buildTarget(origin, requestUrl) {
  const incoming = new URL(requestUrl);
  const target = new URL(normalizeOrigin(origin));
  target.pathname = incoming.pathname;
  target.search = incoming.search;
  return target.toString();
}

async function readState(env) {
  let raw;
  try {
    raw = await env.FAILOVER_ORIGIN.get(STATE_KEY);
  } catch {
    // REQ-STATE-06: indisponibilidade do KV não pode derrubar a requisição.
    return { origin: 'primary', changedAt: 0, reason: 'kv-unavailable', nextProbeAt: 0 };
  }
  if (!raw) return { origin: 'primary', changedAt: 0, reason: 'default', nextProbeAt: 0 };
  try {
    const state = JSON.parse(raw);
    const origin = state.origin === 'fallback' ? 'fallback' : 'primary';
    const changedAt = Number(state.changedAt) || 0;
    const rawNext = state.nextProbeAt;
    const hasNext = rawNext !== undefined && rawNext !== null && rawNext !== '';
    const parsedNext = hasNext ? Number(rawNext) : Number.NaN;
    // EF-03: um `nextProbeAt` explícito e numérico (inclusive 0 = "vencido") é
    // autoridade; ausência ou valor inválido NÃO pode abrir a janela e é
    // derivado de changedAt para estado legado em fallback.
    const nextProbeAt = hasNext && Number.isFinite(parsedNext)
      ? parsedNext
      : origin === 'fallback' && changedAt > 0
        ? changedAt + STICKY_WINDOW_MS
        : 0;
    return {
      origin,
      changedAt,
      reason: String(state.reason || 'unknown'),
      nextProbeAt,
      eventId: state.eventId ? String(state.eventId) : undefined,
    };
  } catch {
    return { origin: 'primary', changedAt: 0, reason: 'invalid-state', nextProbeAt: 0 };
  }
}

/** Instante mínimo da próxima sondagem, com jitter (REQ-STATE-04/08). */
function stickyNextProbeAt(changedAt) {
  const jitter = Math.round(STICKY_WINDOW_MS * STICKY_JITTER_RATIO * Math.random());
  return changedAt + STICKY_WINDOW_MS + jitter;
}

async function writeState(env, state) { await env.FAILOVER_ORIGIN.put(STATE_KEY, JSON.stringify(state)); }

async function eventProcessed(env, eventId) {
  if (!eventId) return false;
  return (await env.FAILOVER_ORIGIN.get('processed_event:' + eventId)) !== null;
}

async function markEventProcessed(env, eventId) {
  if (!eventId) return;
  await env.FAILOVER_ORIGIN.put('processed_event:' + eventId, JSON.stringify({ processedAt: Date.now() }), { expirationTtl: 86400 });
}

function safeEqualHex(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i += 1) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

function bytesToHex(bytes) {
  return Array.from(new Uint8Array(bytes)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function hmacSha1(body, secret) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return bytesToHex(signature);
}

async function sha256(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return bytesToHex(digest);
}

async function handleFailoverWebhook(request, env) {
  const body = await request.text();
  let payload;
  try { payload = JSON.parse(body); } catch {
    return new Response(JSON.stringify({ error: 'invalid_json' }), { status: 400, headers: { 'content-type': 'application/json' } });
  }

  const vercelSignature = request.headers.get('x-vercel-signature');
  const monitorSignature = request.headers.get('x-filtra-monitor-secret');
  let source = 'vercel';
  let valid = false;

  if (monitorSignature && env.FAILOVER_MONITOR_SECRET) {
    valid = safeEqualHex(await hmacSha1(body, env.FAILOVER_MONITOR_SECRET), monitorSignature);
    source = '90pct-monitor';
  } else if (vercelSignature && env.VERCEL_WEBHOOK_SECRET) {
    valid = safeEqualHex(await hmacSha1(body, env.VERCEL_WEBHOOK_SECRET), vercelSignature);
  }

  if (!valid) {
    return new Response(JSON.stringify({ error: 'invalid_signature' }), { status: 403, headers: { 'content-type': 'application/json' } });
  }

  const eventId = String(payload.eventId || await sha256(body));
  if (await eventProcessed(env, eventId)) {
    return new Response(JSON.stringify({ ok: true, duplicate: true }), { status: 200, headers: { 'content-type': 'application/json' } });
  }

  const threshold = Number(payload.thresholdPercent);
  let action = 'ignore';
  if (threshold >= 90) action = 'failover';
  else if (threshold === 50 || threshold === 75) action = 'observe';

  if (action === 'failover') {
    const current = await readState(env);
    const now = Date.now();
    const inWindow = current.origin === 'fallback' && current.changedAt > 0 && now < current.nextProbeAt;

    // T2: dentro da janela, o evento não renova changedAt/nextProbeAt (REQ-STATE-04).
    if (!inWindow) {
      await writeState(env, {
        origin: 'fallback',
        changedAt: now,
        reason: source === '90pct-monitor' ? 'spend-90-monitor' : 'spend-threshold-' + String(threshold),
        nextProbeAt: stickyNextProbeAt(now),
        eventId,
      });
    }
  }

  await markEventProcessed(env, eventId);

  return new Response(JSON.stringify({
    ok: true,
    action,
    source,
    thresholdPercent: Number.isFinite(threshold) ? threshold : null,
  }), { status: 200, headers: { 'content-type': 'application/json' } });
}

/**
 * Redirects da origem precisam chegar ao navegador/Google. Se o Worker
 * seguir o 301 internamente, ele entrega o destino na URL antiga e o
 * redirect permanente nunca existe para o buscador. Locations absolutas
 * apontando para a origem interna são reescritas para o domínio público;
 * redirects externos legítimos ficam intactos.
 */
function rewriteOriginRedirect(response, targetUrl, requestUrl) {
  if (response.status < 300 || response.status >= 400) return response;
  const location = response.headers.get('location');
  if (!location) return response;
  try {
    const target = new URL(targetUrl);
    const request = new URL(requestUrl);
    const destination = new URL(location, target);
    if (destination.origin !== target.origin) return response;
    destination.protocol = request.protocol;
    destination.host = request.host;
    const headers = new Headers(response.headers);
    headers.set('location', destination.toString());
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } catch {
    return response;
  }
}

async function fetchOrigin(request, origin) {
  const target = buildTarget(origin, request.url);
  const response = await fetch(target, new Request(request, { redirect: 'manual' }));
  return rewriteOriginRedirect(response, target, request.url);
}

async function fetchFallback(request, env) {
  try {
    const response = await fetchOrigin(request, env.FALLBACK_ORIGIN);
    return { response, retryable: RETRYABLE.has(response.status) };
  } catch {
    return { response: null, retryable: true };
  }
}

async function fetchStatic(request) {
  try {
    const response = await fetchOrigin(request, STATIC_ORIGIN);
    return { response, retryable: RETRYABLE.has(response.status) };
  } catch { return { response: null, retryable: true }; }
}

async function fetchRuntime(request, env) {
  try {
    const response = await fetchOrigin(request, env.FALLBACK_ORIGIN);
    return { response, retryable: RETRYABLE.has(response.status) };
  } catch { return { response: null, retryable: true }; }
}

async function fetchRuntimeFast(request, env) {
  try {
    const u = new URL(request.url);
    const target = new URL(u.pathname + u.search, env.FALLBACK_ORIGIN);
    const headers = new Headers(request.headers);
    // O host é controlado pela URL do Request; não definir o cabeçalho Host
    // manualmente (é um cabeçalho reservado pelo Fetch e pode ser rejeitado).
    const fetched = await fetch(new Request(target.toString(), { method: request.method, headers, body: ['GET','HEAD'].includes(request.method) ? undefined : request.body, redirect: 'manual' }));
    const response = rewriteOriginRedirect(fetched, target.toString(), request.url);
    return { response, retryable: RETRYABLE.has(response.status) };
  } catch { return { response: null, retryable: true }; }
}

async function fetchApi(request) {
  try {
    const response = await fetchOrigin(request, API_ORIGIN);
    return { response, retryable: RETRYABLE.has(response.status) };
  } catch { return { response: null, retryable: true }; }
}

async function fetchPrimary(request, env) {
  try {
    const response = await fetchOrigin(request, env.PRIMARY_ORIGIN);
    return { response, retryable: RETRYABLE.has(response.status) };
  } catch {
    return { response: null, retryable: true };
  }
}

function isPublicHtmlCacheRequest(request) {
  if (!request || request.method !== 'GET') return false;
  const url = new URL(request.url);
  if (!publicPath(url.pathname) || url.search) return false;
  if (
    request.headers.has('authorization') ||
    request.headers.has('cookie') ||
    request.headers.has('range') ||
    request.headers.has('upgrade') ||
    request.headers.has('rsc') ||
    request.headers.has('next-router-state-tree') ||
    request.headers.has('next-router-prefetch') ||
    request.headers.has('next-router-segment-prefetch')
  ) return false;
  const purpose = (request.headers.get('purpose') || '') + ' ' + (request.headers.get('sec-purpose') || '');
  return !/prefetch/i.test(purpose);
}

function isPublicHtmlCacheCandidate(request, response) {
  if (!isPublicHtmlCacheRequest(request) || !response || response.status !== 200) return false;
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('text/html') || response.headers.has('set-cookie')) return false;
  const cacheControl = (response.headers.get('cache-control') || '').toLowerCase();
  if (/(?:^|,)\s*(?:private|no-store|no-cache)\b/.test(cacheControl)) return false;
  const vary = (response.headers.get('vary') || '').split(',').map((value) => value.trim());
  return !vary.some((value) => value === '*');
}

function applyPublicHtmlCachePolicy(request, response, headers) {
  if (!isPublicHtmlCacheCandidate(request, response)) return;
  headers.set(
    'cache-control',
    `public, max-age=0, s-maxage=${PUBLIC_HTML_CACHE_TTL_SECONDS}, stale-while-revalidate=86400`,
  );
  headers.delete('cdn-cache-control');
  headers.delete('cloudflare-cdn-cache-control');
  headers.delete('pragma');
  headers.delete('expires');
  headers.set('x-filtra-cache-policy', `public-html-s-maxage-${PUBLIC_HTML_CACHE_TTL_SECONDS}`);
}

/**
 * Aquece o cache sem bloquear a resposta (REQ-CACHE-08 / EF-12).
 * Em Workers, a promessa vai para `ctx.waitUntil`; fora dele é aguardada com
 * erro descartado. Falha de cache nunca altera a resposta entregue.
 */
function cacheResponse(request, response, ctx) {
  if (!isPublicHtmlCacheCandidate(request, response)) return;

  const write = (async () => {
    const cached = response.clone();
    const headers = new Headers(cached.headers);
    applyPublicHtmlCachePolicy(request, cached, headers);
    headers.set('cache-control', `public, max-age=${PUBLIC_HTML_CACHE_TTL_SECONDS}, stale-while-revalidate=86400`);

    await caches.default.put(request, new Response(cached.body, {
      status: cached.status,
      statusText: cached.statusText,
      headers,
    }));
  })().catch(() => {});

  if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(write);
    return;
  }
  return write;
}

async function readCache(request) {
  if (!isPublicHtmlCacheRequest(request)) return null;
  try {
    const cached = await caches.default.match(request);
    if (!cached || !(cached.headers.get('content-type') || '').toLowerCase().includes('text/html')) return null;
    return new Response(cached.body, cached);
  } catch {
    // Cache indisponível é equivalente a miss (EF-12).
    return null;
  }
}

async function decorate(response, origin, requestUrl = response.url, request = null) {
  const headers = new Headers(response.headers);
  headers.set('x-filtra-failover-origin', origin);
  applyPublicHtmlCachePolicy(request, response, headers);
  const contentType = headers.get('content-type') || '';
  let body = response.body;
  try {
    if (requestUrl && ['/', '/preview'].includes(new URL(requestUrl).pathname) && contentType.includes('text/html')) {
      let html = await response.text();
      body = html;
      headers.delete('content-length');
      headers.delete('content-encoding');
      headers.delete('etag');
    }
  } catch {}
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
}

async function fallbackResponse(request, reason, env, ctx) {
  const fallback = await fetchFallback(request, env);
  if (fallback.response && !fallback.retryable) {
    cacheResponse(request, fallback.response, ctx);
    return decorate(fallback.response, 'cloudflare-fallback', request.url, request);
  }
  if (publicPath(new URL(request.url).pathname)) {
    const cached = await readCache(request);
    if (cached) {
      const headers = new Headers(cached.headers);
      headers.set('x-filtra-failover-origin', 'cloudflare-cache');
      headers.set('x-filtra-failover-reason', reason);
      return decorate(new Response(cached.body, {
        status: cached.status,
        statusText: cached.statusText,
        headers,
      }), 'cloudflare-cache', request.url, request);
    }
  }
  return new Response('Filtra.AI temporarily unavailable', {
    status: 503,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'x-filtra-failover-origin': 'cloudflare-fallback',
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === WEBHOOK_PATH && request.method === 'POST') {
      return handleFailoverWebhook(request, env);
    }

    // Descoberta (robots/sitemaps) e assets imutaveis: hit de borda antes de
    // ler o KV de failover e antes de qualquer origem. Antes, sitemap nunca
    // entrava no cache (candidato exigia text/html) e cada asset do Next
    // batia na origem, queimando cota de Workers e de origem.
    if (isDiscoveryCacheRequest(request) || isStaticAssetRequest(request)) {
      const cached = await readEdgeCache(request);
      if (cached) {
        const headers = new Headers(cached.headers);
        headers.set('x-filtra-cache', 'hit');
        return new Response(request.method === 'HEAD' ? null : cached.body,
          { status: cached.status, headers });
      }
    }

    const probeInterval = Math.max(60000, Number(env.RECOVERY_PROBE_INTERVAL_MS || 300000));
    let state = await readState(env);

    // In primary mode, serve a fresh public HTML cache hit before contacting
    // Render. Private, personalized, query-string and Next.js RSC requests bypass it.
    if (state.origin === 'primary') {
      const cached = await readCache(request);
      if (cached) {
        const headers = new Headers(cached.headers);
        headers.set('x-filtra-cache', 'hit');
        return decorate(new Response(cached.body, {
          status: cached.status,
          statusText: cached.statusText,
          headers,
        }), 'cloudflare-cache', request.url, request);
      }
    }

    if (state.origin === 'fallback' && !isSitemapPath(url.pathname)) {
      if (Date.now() >= state.nextProbeAt) {
        state = { ...state, nextProbeAt: Date.now() + probeInterval };
        await writeState(env, state);

        const primary = await fetchPrimary(request, env);
        if (primary.response && !primary.retryable) {
          await writeState(env, {
            origin: 'primary',
            changedAt: Date.now(),
            reason: 'automatic-recovery',
            nextProbeAt: 0,
          });

          cacheResponse(request, primary.response, ctx);
          return decorate(primary.response, 'primary', request.url, request);
        }
      }

      return fallbackResponse(request, 'configured-fallback', env, ctx);
    }

    // Sitemaps e robots.txt: origem confiável (Vercel) primeiro. O host legado
    // aposentado pode conter sitemap desatualizado (ex.: /sitemap.xml com 97
    // URLs antigas) e nunca deve ser consultado antes da Vercel.
    // Qualquer resposta não-2xx (incluindo 404) de uma origem dispara a
    // tentativa da próxima, em vez de interromper a cadeia de fallback.
    if (isSitemapPath(url.pathname)) {
      const origins = [
        { name: 'vercel-origin', try: () => fetchRuntimeFast(request, env) },
        { name: 'render-origin', try: () => fetchPrimary(request, env) },
        { name: 'cloudflare-static', try: () => fetchStatic(request) },
      ];
      for (const { name, try: tryOrigin } of origins) {
        const result = await tryOrigin();
        if (result.response && result.response.ok) {
          storeEdgeCache(request, result.response, DISCOVERY_CACHE_CONTROL, ctx);
          const headers = new Headers(result.response.headers);
          headers.set('cache-control', DISCOVERY_CACHE_CONTROL);
          headers.set('x-filtra-failover-origin', name);
          headers.delete('content-length'); headers.delete('content-encoding');
          return new Response(request.method === 'HEAD' ? null : result.response.body,
            { status: result.response.status, headers });
        }
      }
      return new Response('Sitemap temporarily unavailable', {
        status: 503,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'no-store',
          'retry-after': '60',
          'x-content-type-options': 'nosniff',
        },
      });
    }

    if (url.pathname.startsWith('/api/')) {
      const api = await fetchApi(request);
      if (api.response && !api.retryable) return decorate(api.response, 'render-api', request.url, request);
      const primary = await fetchPrimary(request, env);
      if (primary.response && !primary.retryable) return decorate(primary.response, 'primary', request.url, request);
      return new Response('API temporarily unavailable', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }

    if (isStaticAssetRequest(request)) {
      const asset = await fetchRuntimeFast(request, env);
      if (asset.response && asset.response.ok) {
        const cc = 'public, max-age=31536000, immutable';
        storeEdgeCache(request, asset.response, cc, ctx);
        const headers = new Headers(asset.response.headers);
        headers.set('cache-control', cc);
        headers.set('x-filtra-cache', 'miss');
        headers.delete('content-length'); headers.delete('content-encoding');
        return new Response(request.method === 'HEAD' ? null : asset.response.body,
          { status: asset.response.status, headers });
      }
      if (asset.response && !asset.retryable) return decorate(asset.response, 'render-frontend-runtime', request.url, request);
    }

    const runtime = await fetchRuntimeFast(request, env);
    if (runtime.response && !runtime.retryable) {
      cacheResponse(request, runtime.response, ctx);
      return decorate(runtime.response, 'render-frontend-runtime', request.url, request);
    }

    const primary = await fetchPrimary(request, env);
    if (primary.response && !primary.retryable) {
      cacheResponse(request, primary.response, ctx);
      return decorate(primary.response, 'primary', request.url, request);
    }
    return fallbackResponse(request, runtime.response ? 'runtime-http-' + runtime.response.status : 'runtime-network-error', env, ctx);
  },
};
