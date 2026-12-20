// PODA:INICIO — espelho de indice/src/lib/poda.ts (lote 1 ativo: estrangeiras
// 410; lote 2 desligado aguardando exceções do GSC). Não editar só aqui:
// poda.test.mjs trava a sincronia entre app, scripts e Workers.
const PODA_LOTE1_ATIVA = true;
const PODA_LOTE2_ATIVA = false;

/** Caminhos (relativos ao basePath /indice) preservados mesmo se podados. Vazia aguardando export do GSC. */
const EXCECOES_PODA = [];

/** Países do lote 1. */
const PAISES_PODADOS = ['us', 'uk', 'fr', 'ie', 'sg'];

/** Slugs de UF do Brasil (página /<uf> é hub mantido; /<uf>/<município> é folha do lote 2). */
const UFS_SLUGS = [
  'ac', 'al', 'ap', 'am',
  'ba', 'ce', 'df', 'es',
  'go', 'ma', 'mt', 'ms',
  'mg', 'pa', 'pb', 'pr',
  'pe', 'pi', 'rj', 'rn',
  'rs', 'ro', 'rr', 'sc',
  'sp', 'se', 'to',
];

/** Segmentos acompanhados (mesmos slugs de data/meta.json). */
const SEGMENTOS_BR = [
  'restaurantes', 'hoteis', 'clinicas', 'profissionais-de-saude',
  'saloes-de-beleza', 'academias', 'farmacias', 'oficinas',
  'supermercados',
];

const MIN_MUNICIPIOS_RANKING_UF_MANTIDO = 100;
const RANKINGS_UF_MANTIDOS = [
  '/rankings/ativos/restaurantes/ba', '/rankings/ativos/restaurantes/ce', '/rankings/ativos/restaurantes/go', '/rankings/ativos/restaurantes/ma',
  '/rankings/ativos/restaurantes/mg', '/rankings/ativos/restaurantes/mt', '/rankings/ativos/restaurantes/pa', '/rankings/ativos/restaurantes/pb',
  '/rankings/ativos/restaurantes/pe', '/rankings/ativos/restaurantes/pi', '/rankings/ativos/restaurantes/pr', '/rankings/ativos/restaurantes/rn',
  '/rankings/ativos/restaurantes/rs', '/rankings/ativos/restaurantes/sc', '/rankings/ativos/restaurantes/sp', '/rankings/ativos/hoteis/mg',
  '/rankings/ativos/hoteis/sp', '/rankings/ativos/clinicas/ba', '/rankings/ativos/clinicas/go', '/rankings/ativos/clinicas/mg',
  '/rankings/ativos/clinicas/pr', '/rankings/ativos/clinicas/rs', '/rankings/ativos/clinicas/sc', '/rankings/ativos/clinicas/sp',
  '/rankings/ativos/profissionais-de-saude/ba', '/rankings/ativos/profissionais-de-saude/go', '/rankings/ativos/profissionais-de-saude/mg', '/rankings/ativos/profissionais-de-saude/pr',
  '/rankings/ativos/profissionais-de-saude/rs', '/rankings/ativos/profissionais-de-saude/sc', '/rankings/ativos/profissionais-de-saude/sp', '/rankings/ativos/saloes-de-beleza/ba',
  '/rankings/ativos/saloes-de-beleza/ce', '/rankings/ativos/saloes-de-beleza/go', '/rankings/ativos/saloes-de-beleza/mg', '/rankings/ativos/saloes-de-beleza/mt',
  '/rankings/ativos/saloes-de-beleza/pa', '/rankings/ativos/saloes-de-beleza/pe', '/rankings/ativos/saloes-de-beleza/pr', '/rankings/ativos/saloes-de-beleza/rn',
  '/rankings/ativos/saloes-de-beleza/rs', '/rankings/ativos/saloes-de-beleza/sc', '/rankings/ativos/saloes-de-beleza/sp', '/rankings/ativos/academias/mg',
  '/rankings/ativos/academias/rs', '/rankings/ativos/academias/sp', '/rankings/ativos/farmacias/ba', '/rankings/ativos/farmacias/ce',
  '/rankings/ativos/farmacias/go', '/rankings/ativos/farmacias/ma', '/rankings/ativos/farmacias/mg', '/rankings/ativos/farmacias/pa',
  '/rankings/ativos/farmacias/pe', '/rankings/ativos/farmacias/pr', '/rankings/ativos/farmacias/rs', '/rankings/ativos/farmacias/sc',
  '/rankings/ativos/farmacias/sp', '/rankings/ativos/oficinas/ba', '/rankings/ativos/oficinas/ce', '/rankings/ativos/oficinas/go',
  '/rankings/ativos/oficinas/mg', '/rankings/ativos/oficinas/mt', '/rankings/ativos/oficinas/pe', '/rankings/ativos/oficinas/pr',
  '/rankings/ativos/oficinas/rs', '/rankings/ativos/oficinas/sc', '/rankings/ativos/oficinas/sp', '/rankings/ativos/supermercados/mg',
  '/rankings/ativos/supermercados/pr', '/rankings/ativos/supermercados/rs', '/rankings/ativos/supermercados/sp',
];


/** Normaliza para o caminho relativo ao /indice, sem gêmea Markdown nem barra final. */
function normalizarCaminhoPoda(caminho) {
  let p = caminho.split(/[?#]/)[0];
  if (p === '/indice') p = '/';
  else if (p.startsWith('/indice/')) p = p.slice('/indice'.length);
  if (p === '/md') p = '/';
  else if (p.startsWith('/md/')) p = p.slice('/md'.length);
  if (p.endsWith('.md')) p = p.slice(0, -'.md'.length);
  if (p === '/index') p = '/';
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p || '/';
}

/**
 * Lote ao qual o caminho pertence pelo padrão, ignorando flags e exceções:
 * 1 = estrangeiro, 2 = folha BR, 0 = hub mantido ou caminho desconhecido
 * (desconhecido continua 404, não vira 410).
 */
function loteDoCaminho(caminho) {
  const p = normalizarCaminhoPoda(caminho);
  const partes = p.split('/').filter(Boolean);
  if (partes.length === 0) return 0;
  if (PAISES_PODADOS.includes(partes[0])) return 1;
  if (partes[0] === 'rankings') {
    if (
      partes.length === 4 &&
      partes[1] === 'ativos' &&
      SEGMENTOS_BR.includes(partes[2]) &&
      UFS_SLUGS.includes(partes[3]) &&
      !RANKINGS_UF_MANTIDOS.includes(p)
    ) {
      return 2;
    }
    return 0;
  }
  if (partes[0] === 'metodologia') return 0;
  if (UFS_SLUGS.includes(partes[0])) {
    if (partes.length === 1) return 0;
    if (partes.length === 2) return 2;
    if (partes.length === 3 && SEGMENTOS_BR.includes(partes[2])) return 2;
    return 0;
  }
  return 0;
}

/** Exceção sempre vence a poda (página com sinal no GSC continua 200). */
function ehExcecaoPoda(caminho, excecoes = EXCECOES_PODA) {
  const p = normalizarCaminhoPoda(caminho);
  return excecoes.some((e) => normalizarCaminhoPoda(e) === p);
}

/** True se o caminho deve sair do sitemap/export e responder 410. */
function ehCaminhoPodado(caminho, opcoes = {}) {
  if (ehExcecaoPoda(caminho, opcoes.excecoes ?? EXCECOES_PODA)) return false;
  const lote = loteDoCaminho(caminho);
  if (lote === 1) return opcoes.lote1 ?? PODA_LOTE1_ATIVA;
  if (lote === 2) return opcoes.lote2 ?? PODA_LOTE2_ATIVA;
  return false;
}

/** Shard de sitemap de país podado (us-0.xml etc.): também 410, não 404. */
function ehShardSitemapPodado(caminho, opcoes = {}) {
  const p = normalizarCaminhoPoda(caminho);
  const m = p.match(/^\/sitemap\/(us|uk|fr|ie|sg)-\d+\.xml$/);
  return Boolean(m) && (opcoes.lote1 ?? PODA_LOTE1_ATIVA);
}
// PODA:FIM

const ORIGEM = "https://filtra-indice.onrender.com";
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504, 521, 522, 523, 524]);
const CACHEABLE_PATH = /^\/indice\/(?:sitemap-index\.xml|sitemap\/(?:\d+|(?:br|us|uk|fr|ie|sg|hubs-core|entities-tier1|longtail)-\d+)\.xml)$/;
// Sitemaps só mudam quando os dados mensais são reingeridos ou há deploy.
// Renovar a cada 60 s acordava o Render o tempo todo durante o crawl.
const FRESH_CACHE_MS = 86_400_000;
const PAGE_FRESH_CACHE_MS = 86_400_000;
const STALE_CACHE_SECONDS = 604800;
const RETRY_DELAYS_MS = [250, 750, 1500, 3000];
const PAGE_CACHEABLE_PATH = /^\/indice(?:\/.*)?$/;

// Proteção da cota Free do Render (nov/2026): fora da janela diária o Worker
// não acorda o Render para HTML nem sitemap. O que já está em cache continua
// sendo servido; URLs nunca vistas recebem 503 temporário. Assets imutáveis do
// Next.js são a exceção: cada chunk é buscado uma vez e cacheado por um ano.
const STATIC_ASSET_PATH = /^\/indice\/_next\/static\//;

// Janela em que a origem pode ser acordada. Fora dela o Render fica dormindo.
const originWindow = {
  enabled: true,
  startHour: 3,
  endHour: 5,
  now: () => new Date(),
};

function originWindowOpen() {
  const hour = originWindow.now().getUTCHours();
  return hour >= originWindow.startHour && hour < originWindow.endHour;
}

// Ponto de ajuste usado pelos testes; em produção fica sempre no padrão acima.
export function configureOriginWindow(next) {
  Object.assign(originWindow, next);
}

// Sitemaps estáticos publicados no KV (binding SITEMAPS). Servidos sem tocar no
// Render, a qualquer hora e em qualquer data center. Sem binding, ou sem a chave,
// o Worker segue o caminho antigo (cache + origem + janela).
// /indice/sitemap-index.xml -> "sitemap-index.xml"; /indice/sitemap/3.xml -> "sitemap/3.xml"
export function chaveSitemapKv(pathname) {
  return CACHEABLE_PATH.test(pathname) ? pathname.replace(/^\/indice\//, "") : null;
}

async function lerSitemapKv(env, pathname) {
  const chave = chaveSitemapKv(pathname);
  if (!chave || !env || !env.SITEMAPS || typeof env.SITEMAPS.get !== "function") return null;
  try {
    const xml = await env.SITEMAPS.get(chave);
    return typeof xml === "string" && xml.startsWith("<?xml") ? xml : null;
  } catch {
    return null;
  }
}

function cacheKeyFor(url) {
  return new Request(`${url.origin}${url.pathname}`, { method: "GET" });
}

function withHeaders(response, updates) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(updates)) headers.set(name, value);
  headers.delete("content-length");
  headers.delete("content-encoding");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function cacheAgeMs(response) {
  const storedAt = Number(response.headers.get("x-indice-cached-at"));
  return Number.isFinite(storedAt) && storedAt > 0 ? Date.now() - storedAt : Infinity;
}

async function readCache(cache, key) {
  if (!cache) return null;
  try {
    return await cache.match(key);
  } catch {
    return null;
  }
}

function isSafePublicPageResponse(response) {
  if (response.status !== 200 || response.headers.has("set-cookie")) return false;
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html") && !contentType.includes("text/markdown")) return false;
  const policy = response.headers.get("cache-control") || "";
  if (/private|no-store|no-cache/i.test(policy)) return false;
  const vary = (response.headers.get("vary") || "").split(",").map((value) => value.trim());
  return !vary.some((value) => value === "*");
}

async function storeSuccessfulPage(cache, key, response) {
  if (!cache || !isSafePublicPageResponse(response)) return;
  const stored = withHeaders(response.clone(), {
    "cache-control": `public, max-age=${STALE_CACHE_SECONDS}`,
    "x-indice-cached-at": String(Date.now()),
  });
  try {
    await cache.put(key, stored);
  } catch {
    // Cache is an optimization only; origin success must still be returned.
  }
}

async function storeSuccessfulSitemap(cache, key, response) {
  if (!cache || response.status !== 200) return;
  const stored = withHeaders(response.clone(), {
    "cache-control": `public, max-age=${STALE_CACHE_SECONDS}`,
    "x-indice-cached-at": String(Date.now()),
  });
  try {
    await cache.put(key, stored);
  } catch {
    // Cache is an optimization only; origin success must still be returned.
  }
}

async function fetchOrigin(target, init) {
  return fetch(new Request(target.toString(), init), {
    cf: { cacheEverything: false, cacheTtl: 0 },
  });
}

function isRetryable(response) {
  return RETRYABLE_STATUSES.has(response.status);
}

async function wait(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(target, init, shouldRetry) {
  let lastResponse = null;
  let lastError = null;
  const attempts = shouldRetry ? RETRY_DELAYS_MS.length + 1 : 1;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetchOrigin(target, init);
      if (!shouldRetry || !isRetryable(response) || attempt === attempts - 1) {
        return { response, error: null };
      }
      lastResponse = response;
      try { await response.body?.cancel(); } catch {}
    } catch (error) {
      lastError = error;
      if (!shouldRetry || attempt === attempts - 1) break;
    }

    await wait(RETRY_DELAYS_MS[attempt]);
  }

  return { response: lastResponse, error: lastError };
}

export default {
  async fetch(request, env) {
    const incoming = new URL(request.url);
    if (incoming.pathname !== "/indice" && !incoming.pathname.startsWith("/indice/")) {
      return fetch(request);
    }

    // Poda (lote 1 ativo, lote 2 desligado — ver indice/src/lib/poda.ts):
    // 410 antes de cache/KV/origem, para nunca servir cópia velha de URL
    // podada nem acordar o Render por ela. Exceção do GSC passa direto.
    if (
      (request.method === "GET" || request.method === "HEAD") &&
      (ehCaminhoPodado(incoming.pathname) || ehShardSitemapPodado(incoming.pathname))
    ) {
      return new Response(request.method === "HEAD" ? null : "410 Gone — página removida do Índice Filtra.AI.\n", {
        status: 410,
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "x-robots-tag": "noindex",
          "cache-control": "public, max-age=3600, s-maxage=86400",
          "x-indice-proxy": "poda-410",
        },
      });
    }

    const isStaticAsset = STATIC_ASSET_PATH.test(incoming.pathname) &&
      (request.method === "GET" || request.method === "HEAD") &&
      !request.headers.has("authorization") &&
      !request.headers.has("cookie");

    if (isStaticAsset) {
      const assetCache = globalThis.caches?.default;
      const assetKey = new Request(`${incoming.origin}${incoming.pathname}${incoming.search}`, { method: "GET" });
      const cachedAsset = await readCache(assetCache, assetKey);
      if (cachedAsset) {
        return withHeaders(cachedAsset.clone(), {
          "cache-control": "public, max-age=31536000, immutable",
          "x-indice-proxy": "static-cache",
          "x-indice-cache": "hit",
        });
      }

      const assetTarget = new URL(incoming.pathname + incoming.search, ORIGEM);
      const assetHeaders = new Headers(request.headers);
      assetHeaders.delete("host");
      assetHeaders.delete("cf-connecting-ip");
      assetHeaders.delete("cf-ipcountry");
      assetHeaders.delete("cf-ray");
      assetHeaders.delete("x-forwarded-host");
      assetHeaders.set("x-forwarded-host", incoming.host);
      assetHeaders.set("x-forwarded-proto", "https");
      const assetFetch = await fetchWithRetry(
        assetTarget,
        { method: "GET", headers: assetHeaders, redirect: "manual" },
        false,
      );

      if (assetFetch.response) {
        const headers = new Headers(assetFetch.response.headers);
        headers.set("cache-control", "public, max-age=31536000, immutable");
        headers.set("x-indice-proxy", "static-origin");
        headers.set("x-indice-cache", assetFetch.response.ok ? "refreshed" : "miss");
        headers.delete("content-length");
        headers.delete("content-encoding");
        const response = new Response(assetFetch.response.body, {
          status: assetFetch.response.status,
          statusText: assetFetch.response.statusText,
          headers,
        });
        if (assetFetch.response.ok && assetCache) {
          try {
            await assetCache.put(assetKey, withHeaders(response.clone(), {
              "cache-control": "public, max-age=31536000, immutable",
            }));
          } catch {
            // Cache is an optimization only.
          }
        }
        return response;
      }

      return new Response("Filtra Índice: asset temporariamente indisponível.", {
        status: 503,
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "no-store",
          "retry-after": "3600",
          "x-indice-proxy": "static-fetch-failed",
        },
      });
    }

    const isSitemap = CACHEABLE_PATH.test(incoming.pathname) &&
      (request.method === "GET" || request.method === "HEAD") &&
      incoming.search === "" &&
      !request.headers.has("authorization") &&
      !request.headers.has("cookie");

    // Sitemap publicado no KV: resposta imediata, sem cache por colo e sem Render.
    if (isSitemap) {
      const xml = await lerSitemapKv(env, incoming.pathname);
      if (xml !== null) {
        return new Response(request.method === "HEAD" ? null : xml, {
          status: 200,
          headers: {
            "content-type": "application/xml; charset=utf-8",
            "cache-control": "public, max-age=3600, s-maxage=86400",
            "x-indice-proxy": "kv-static",
            "x-indice-cache": "kv",
          },
        });
      }
    }

    const isPublicPage = (request.method === "GET" || request.method === "HEAD") &&
      PAGE_CACHEABLE_PATH.test(incoming.pathname) &&
      !CACHEABLE_PATH.test(incoming.pathname) &&
      incoming.search === "" &&
      !request.headers.has("authorization") &&
      !request.headers.has("cookie");
    const isCacheable = isSitemap || isPublicPage;
    const cache = isCacheable ? globalThis.caches?.default : null;
    const cacheKey = isCacheable ? cacheKeyFor(incoming) : null;
    const cached = isCacheable ? await readCache(cache, cacheKey) : null;
    const freshFor = isSitemap ? FRESH_CACHE_MS : PAGE_FRESH_CACHE_MS;

    if (cached && cacheAgeMs(cached) <= freshFor) {
      const hit = withHeaders(cached.clone(), {
        "cache-control": isSitemap
          ? "public, max-age=3600, s-maxage=86400"
          : "public, max-age=60, s-maxage=86400",
        "x-indice-proxy": "render-cache",
        "x-indice-cache": "hit",
        "x-indice-upstream-status": "200",
      });
      return request.method === "HEAD"
        ? new Response(null, { status: hit.status, headers: hit.headers })
        : hit;
    }

    // Congelamento: fora da janela diária nada acorda o Render para página.
    // Cache conhecido continua no ar. Para sitemaps sem cache, tenta a origem
    // uma vez (o Render pode estar acordado fora da janela); só recorre ao 503
    // se a origem também falhar, para não deixar sitemaps inacessíveis a
    // crawlers fora da janela. Páginas HTML seguem sem tocar na origem.
    if (originWindow.enabled && isCacheable && !originWindowOpen()) {
      if (cached) {
        const stale = withHeaders(cached.clone(), {
          "cache-control": isSitemap
            ? "public, max-age=3600, s-maxage=86400"
            : "public, max-age=60, s-maxage=86400",
          "x-indice-proxy": "frozen-cache",
          "x-indice-cache": "stale",
          "x-indice-upstream-status": "frozen",
          warning: '110 - "Response is stale"',
        });
        return request.method === "HEAD"
          ? new Response(null, { status: stale.status, headers: stale.headers })
          : stale;
      }

      if (isSitemap) {
        const target = new URL(incoming.pathname + incoming.search, ORIGEM);
        const headers = new Headers(request.headers);
        headers.delete("host");
        headers.delete("cf-connecting-ip");
        headers.delete("cf-ipcountry");
        headers.delete("cf-ray");
        headers.delete("x-forwarded-host");
        headers.set("x-forwarded-host", incoming.host);
        headers.set("x-forwarded-proto", "https");
        const init = {
          method: request.method,
          headers,
          redirect: "manual",
        };
        if (request.method !== "GET" && request.method !== "HEAD") init.body = request.body;

        const { response: upstream } = await fetchWithRetry(target, init, false);
        if (upstream && upstream.ok) {
          const responseHeaders = new Headers(upstream.headers);
          responseHeaders.set("x-indice-proxy", "render-origin");
          responseHeaders.set("x-indice-upstream-status", String(upstream.status));
          responseHeaders.set("cache-control", "public, max-age=3600, s-maxage=86400");
          responseHeaders.delete("content-length");
          responseHeaders.delete("content-encoding");
          const response = new Response(request.method === "HEAD" ? null : upstream.body, {
            status: upstream.status,
            statusText: upstream.statusText,
            headers: responseHeaders,
          });
          if (request.method === "GET") {
            await storeSuccessfulSitemap(cache, cacheKey, response.clone());
          }
          return response;
        }
      }

      return new Response("Índice temporariamente em manutenção. Tente novamente mais tarde.", {
        status: 503,
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "no-store",
          "retry-after": "3600",
          "x-indice-proxy": "frozen-miss",
        },
      });
    }

    const target = new URL(incoming.pathname + incoming.search, ORIGEM);
    const headers = new Headers(request.headers);
    headers.delete("host");
    headers.delete("cf-connecting-ip");
    headers.delete("cf-ipcountry");
    headers.delete("cf-ray");
    headers.delete("x-forwarded-host");
    headers.set("x-forwarded-host", incoming.host);
    headers.set("x-forwarded-proto", "https");

    const init = {
      method: request.method,
      headers,
      redirect: "manual",
    };
    if (request.method !== "GET" && request.method !== "HEAD") init.body = request.body;

    const { response: upstream, error } = await fetchWithRetry(target, init, isSitemap);

    if (upstream && upstream.ok) {
      const responseHeaders = new Headers(upstream.headers);
      responseHeaders.set("x-indice-proxy", "render-origin");
      responseHeaders.set("x-indice-upstream-status", String(upstream.status));
      const canCachePage = isPublicPage && request.method === "GET" && isSafePublicPageResponse(upstream);
      // Clone before transferring the upstream body into the outgoing Response.
      const pageToCache = canCachePage ? upstream.clone() : null;
      responseHeaders.set("cache-control", isSitemap
        ? "public, max-age=3600, s-maxage=86400"
        : canCachePage ? "public, max-age=60, s-maxage=86400"
          : isPublicPage ? (upstream.headers.get("cache-control") || "no-store")
            : "public, max-age=60, s-maxage=60");
      if (isSitemap && request.method === "GET") responseHeaders.set("x-indice-cache", "refreshed");
      else if (canCachePage) responseHeaders.set("x-indice-cache", "refreshed");
      responseHeaders.delete("content-length");
      responseHeaders.delete("content-encoding");
      const response = new Response(request.method === "HEAD" ? null : upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: responseHeaders,
      });
      if (isSitemap && request.method === "GET") {
        await storeSuccessfulSitemap(cache, cacheKey, response.clone());
      } else if (pageToCache) {
        await storeSuccessfulPage(cache, cacheKey, pageToCache);
      }
      return response;
    }

    const retryableFailure = error || (upstream && isRetryable(upstream));
    if (isCacheable && cached && cacheAgeMs(cached) <= STALE_CACHE_SECONDS * 1000 && retryableFailure) {
      return withHeaders(cached.clone(), {
        "cache-control": "no-store",
        "x-indice-proxy": "render-stale-cache",
        "x-indice-cache": "stale",
        "x-indice-upstream-status": upstream ? String(upstream.status) : "network-error",
        warning: '110 - "Response is stale"',
      });
    }

    if (upstream) {
      const responseHeaders = new Headers(upstream.headers);
      responseHeaders.set("x-indice-proxy", "render-origin");
      responseHeaders.set("x-indice-upstream-status", String(upstream.status));
      responseHeaders.set("cache-control", "no-store");
      responseHeaders.delete("content-length");
      responseHeaders.delete("content-encoding");
      return new Response(request.method === "HEAD" ? null : upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: responseHeaders,
      });
    }

    return new Response("Filtra Índice: falha de conexão com a origem Render.", {
      status: 502,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
        "x-indice-proxy": "origin-fetch-failed",
        "x-indice-target": target.origin,
      },
    });
  },
};
