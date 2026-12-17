# Cloudflare SEO / Índice / IndexNow Workers

Sources of truth for the production Workers `filtra-indexnow-key` (`filtra-indexnow-key.js`) and `filtra-indice-proxy` (`filtra-indice-proxy.js`).

## Responsibilities

- Serves the IndexNow verification key at `/a3d7f1c94b2e6a805d1f7c3b9e4a6d82.txt`.
- Serves `/robots.txt` and `/sitemap.xml` on exact routes, with a validated fallback chain.
- On a **GET** to the key file, reads the canonical sitemap and submits its valid, non-`/zh` URLs to IndexNow asynchronously. A successful HTTP response from the key route is not proof that IndexNow accepted the submission.
- Does not maintain a second, hard-coded list of SEO routes. When no integral copy is available, the Worker returns `503` rather than serving stale or divergent SEO metadata.

## Sitemap fallback chain

1. **Primary — Render runtime:** `https://filtra-ai-web-runtime.onrender.com`.
2. **Fallback — Vercel:** `https://saas-reputacao-ia.vercel.app`. The project builds the same `main` and serves `/sitemap.xml` as a `force-static` route, so it is the canonical alternate origin while Render is unavailable.
   Both origins are fetched and the **freshest copy wins** (newest declared `<lastmod>`; ties keep the primary). The origins deploy independently, so a reachable primary can be an old build: on 2026-12-15 Render served the pre-consolidation 109-URL set while Vercel served the current 106-URL set, and the old primary-first chain masked the newer copy at the edge.
3. **Last known-good — internal Cache API:** entries are stored under `https://filtraai.com/__seo-cache-v3/{primary|fallback}/...`. They are considered fresh for 60 seconds and can be served stale for up to 7 days with `Warning: 110`.
4. **503:** only when neither origin answers and there is no integral cached copy.

The retired static export `https://filtra-ai-frontend.filtra-ai.workers.dev` is **not read at runtime**. On 2026-11-11 it served 125 raw URLs, 28 of them `/zh`, and only 97 canonical URLs — 10 fewer than the primary. It remains documented as historical context, not as a fallback.

### Parity guardrail

- The fallback is sanitized to HTTPS `filtraai.com`, without query/hash, trailing slash (except the root), duplicates or `/zh`.
- The fallback must contain at least 100 URLs; a truncated export (such as the 97-URL copy) is rejected. When both origins fail, the freshest last known-good cached copy is served stale; with no cache the Worker returns `503`.
- `CACHE_VERSION` is `v3` (bumped 2026-12-15 for freshest-origin selection). Bumping it invalidates old cache entries without a zone purge and without touching unrelated paths. The previous `__seo-cache` keys are intentionally ignored.

### Public response headers

`/sitemap.xml` and `/robots.txt` are always served with `cache-control: no-store` so an edge copy cannot outlive a deploy. Diagnostic headers:

- `x-filtra-seo-origin`: `render-primary`, `vercel-fallback`, `generated-robots-fallback`.
- `x-filtra-seo-cache`: `fresh`, `miss`, `stale`, `generated`.
- `x-filtra-seo-version`: cache contract version (`v3`).
- `x-filtra-seo-urls`: sitemap URL count (sitemap only).

## Production routing

The Worker is attached to exact routes for the key file, `/robots.txt`, and `/sitemap.xml`. Do not replace the broad `filtraai.com/*` route or alter the fallback Worker without a separate routing audit; those changes can interrupt the live frontend.

## Deployment and validation

The production Workers are updated through the Cloudflare Workers API. After changing a source, deploy the same contents to its matching Worker (`filtra-indexnow-key` or `filtra-indice-proxy`), then verify the latest deployment/version in Cloudflare.

`filtra-indice-proxy.js` caches public HTML/Markdown pages at the edge for 24 hours and sitemap XML for 60 seconds, with a last-known-good fallback for up to 7 days during transient Render outages. It must never cache requests with cookies, authorization, query strings, or responses marked private/no-store.

CI runs both Worker suites:

```bash
node --test infra/cloudflare/filtra-indexnow-key.test.mjs
node --test infra/cloudflare/filtra-indice-proxy.test.mjs
```

The IndexNow suite executes the Worker in a `vm` context with controlled `fetch`/`caches` and covers the 125 → 97 legacy sanitization, 107-URL parity, stale-primary masking regression (2026-12-15), v3 cache isolation, the cold-cache 503 and the IndexNow URL list. It does not depend on the network.

After a deploy, verify production with:

```bash
cd frontend
npm run seo:verify:sitemap-fallback
```

The script compares the primary, Vercel, public edge and retired host sets, and checks the public headers. Public HTTP verification of the domain and confirmation of IndexNow acceptance remain separate checks.

## Índice: sitemaps servidos do KV (sem acordar o Render)

`filtra-indice-proxy.js` serve `/indice/sitemap-index.xml` e `/indice/sitemap/N.xml` a partir do binding Workers KV `SITEMAPS`, antes de qualquer cache, janela de congelamento ou origem. Motivo: fora da janela UTC 03–05 o Worker devolve 503 para sitemap não cacheado naquele data center, e o Search Console reporta "Erro HTTP 503". Sem o binding, ou sem a chave, o comportamento antigo é mantido (fallback seguro).

Passos (ação do dono da conta, nada é aplicado automaticamente):
1. Criar um namespace KV (ex.: `indice-sitemaps`) no plano Free e vincular ao Worker `filtra-indice-proxy` com o nome `SITEMAPS`.
2. Criar os secrets do GitHub: `CLOUDFLARE_API_TOKEN` (permissão Workers KV Storage: Edit), `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_KV_SITEMAPS_ID`.
3. Fazer o deploy deste Worker.
4. Rodar o workflow **Índice – publicar sitemaps no KV** (primeiro com `dry_run`, depois sem). Repetir após cada merge de dados (BR/US/UK).

Limites do plano Free (documentação Cloudflare): 100 mil leituras/dia e 1 mil gravações/dia; cada publicação grava ~6 chaves. Limite por valor (25 MiB) é do conhecimento do autor, não verificado; os shards têm 0,5–1,4 MB.

Páginas prioritárias: o workflow semanal `indice-priority-pages-kv.yml` grava as 400 primeiras URLs do sitemap (hubs, rankings, UFs e municípios maiores) como `page:/indice/...` no mesmo KV, buscando o HTML na origem dentro da janela 03–05 UTC. Fora da janela, cache miss serve essa cópia stale em vez de 503. São 400 writes/semana, abaixo do limite Free de 1.000 writes/dia; leituras só ocorrem em cache miss. Limitação: URLs fora das 400 e nunca cacheadas continuam sujeitas ao 503 fora da janela; rodar manualmente após deploy que mude assets.
