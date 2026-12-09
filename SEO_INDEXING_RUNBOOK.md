# Filtra.AI — SEO indexing runbook

This runbook is for a future production publication window. It describes a **candidate snapshot** and the checks required before publication; it does not assert that a deploy, sitemap submission, or Search Console submission has already happened. Do not submit URLs before the production hostname serves the expected artifact.

## Candidate snapshot status

Keep these three states separate:

- **Generated locally:** the snapshot and static artifact produced from `indice/data`, `indice/data-us`, and `indice/data-uk`. The current candidate totals **151,685** URLs (28,853 Brazil + 91,497 US + 31,335 UK) in **16** shards.
- **Validated in CI:** only the total reported by a successful workflow on the exact commit, plus the static-artifact `--check`. A green unit test or a local build alone does not establish this state.
- **Published and served:** only after the production endpoints and shard responses have been verified after an authorized deploy. This runbook makes no such claim for the candidate snapshot.

## Before publishing

1. Wait for the full GitHub Actions CI to complete successfully, including the static export and `seo:audit` job.
2. Confirm the Render frontend service answered 200 for the changed routes and that `https://filtraai.com/robots.txt` and `/sitemap.xml` reflect the merged change (these are served by the exact-route Worker proxying the Vercel deployment). A successful deploy alone does not prove that `https://filtraai.com` serves that deployment.
3. Check these public endpoints in a browser or with HTTP requests:
   - `https://filtraai.com/robots.txt`
   - `https://filtraai.com/sitemap.xml`
   - `https://filtraai.com/sitemap-index.xml`
   - `https://filtraai.com/`
   - `https://filtraai.com/en`, `/es`, and `/zh`
   - At least one public landing page and one blog article per language.
4. Inspect the returned HTML, not only the rendered browser view. Confirm each indexable page has a self-referencing canonical, useful title and description, and expected language alternates. Confirm private routes carry `noindex`.

## Google Search Console

1. Open the verified Domain property for `filtraai.com`. If no Domain property exists, verify it using the DNS TXT method in Search Console.
2. Open **Sitemaps** and submit the central index `https://filtraai.com/sitemap-index.xml` (not only `/sitemap.xml`). The central index lists the main site sitemap plus **all 16** Índice shards (0–15), covering **151,685** URLs (28,853 Brazil + 91,497 US + 31,335 UK). If Search Console shows only about 106 discovered URLs, first verify which sitemap entry was submitted and whether the central index was successfully read.
3. Review the sitemap status and discovered URL count. Resolve fetch/parsing errors before requesting individual indexing.
4. Use **URL inspection** for a small priority set after deployment: homepage, core product/solution pages, free audit page, and representative translated pages.
5. Use **Test live URL** first. If the page is accessible and indexable, request indexing. Requests are rate-limited and do not guarantee inclusion.
6. Review **Page indexing** and **Manual actions / Security issues** reports over subsequent days. Distinguish crawled-not-indexed, duplicate/canonical, blocked, and server errors instead of repeatedly resubmitting the same URL.

## Central sitemap index

`https://filtraai.com/sitemap-index.xml` is the **primary sitemap to submit in Search Console** for the canonical host. `robots.txt` may also list leaf sitemap URLs; that does not replace submitting the central index. The central index is a `<sitemapindex>` that lists only sitemap files:

- `https://filtraai.com/sitemap.xml` — the main site leaf (same directory).
- `https://filtraai.com/indice/sitemap/0.xml` — 10,000 URLs, Brazil only.
- `https://filtraai.com/indice/sitemap/1.xml` — 10,000 URLs, Brazil only.
- `https://filtraai.com/indice/sitemap/2.xml` — 10,000 URLs: 8,853 Brazil + 1,147 US.
- `https://filtraai.com/indice/sitemap/3.xml` through `11.xml` — 10,000 US URLs each (9 shards).
- `https://filtraai.com/indice/sitemap/12.xml` — 10,000 URLs: 350 US + 9,650 UK.
- `https://filtraai.com/indice/sitemap/13.xml` — 10,000 UK URLs.
- `https://filtraai.com/indice/sitemap/14.xml` — 10,000 UK URLs.
- `https://filtraai.com/indice/sitemap/15.xml` — 1,685 UK URLs.

Current candidate total: **151,685** URLs (28,853 Brazil + 91,497 US + 31,335 UK) in **16** shards; shards 0–14 have 10,000 URLs and shard 15 has 1,685. This is a generated/CI-checked snapshot reference, not evidence that the production deployment is serving it. Do **not** read the sitemap API's `indexed` field as a measurement — it is deprecated and always `0` for domain properties. The only real per-bucket numbers come from the **Page indexing** report export.

Rules this artifact must keep satisfying:

1. Every child sitemap must be on the same site as the index. Cross-site submission is not configured, so a child on another host is an error.
2. Every child must be in the same directory as the index or lower in the site hierarchy.
3. List leaves, not nested indexes. `/indice/sitemap-index.xml` is itself a `<sitemapindex>` and is not referenced by the central index.
4. Never list page URLs here. Pages belong to the leaves; duplicating them makes counts unreliable.
5. No `<lastmod>` in the index. Index-level `lastmod` describes the sitemap file, not the pages. The UTF-8 `<lastmod>` that matters lives on each URL inside the leaves.

`frontend/src/app/sitemap-index.xml/route.ts` derives the shard count from `frontend/src/generated/indice-snapshot.json`; do not hardcode a shard list. Adding a shard means: regenerate the snapshot, run `npm run seo:validate`, and rebuild the static artifact.

`/sitemap.xml` stays a `<urlset>` leaf on purpose. `scripts/submit-indexnow.mjs` and external consumers read that exact URL.

### Precondition before submitting

The Índice app must answer consistently before the index points at it. On 2026-10-28 the same shard alternated between `200` and `502` across consecutive requests (`200, 502, 200, 502, 200`), and `/indice/metodologia`, `/indice/llms.txt`, and `/indice/llms-full.txt` returned `502` with `X-Indice-Origem: render`. Require at least 20 consecutive `200` responses from **every current Índice shard**, deriving the range from `ceil(snapshot.urls.total / 10,000)` (for this candidate: `/indice/sitemap/0.xml` through `/indice/sitemap/15.xml`), after `npm run seo:verify-production` before submitting or re-submitting the central index. Recalculate this range from the exact snapshot under review; never rely on a hard-coded shard count. A few successful responses from one shard do not establish stability for the whole sitemap set.

Before touching Search Console, reproduce the artifact locally and compare it with the snapshot:

    cd indice
    node scripts/check-data.mjs
    node scripts/build-static-sitemaps.mjs
    node scripts/build-static-sitemaps.mjs --check
    # expect: 151,685 URLs in 16 shards (15 x 10,000 + 1,685)
    cd ../frontend
    node scripts/sync-indice-snapshot.mjs --check
    npm run seo:validate

The static check must report the exact same total as `frontend/src/generated/indice-snapshot.json`. If either count differs, stop: the central index would advertise a shard that the app does not publish.

On 2026-10-31 the Render service `filtra-indice` was **suspended by billing** (`503`,
`This service has been suspended.`). Every `/indice` page returned `503`, shard 1
returned `429`, and shards 0 and 2 returned `200` **from the Worker cache only**
(`x-indice-proxy: render-cache`, `cf-cache-status: STALE`, `age ≈ 107.8k s`). The
lesson is fixed in the process: **a cached 200 is not availability**. Always check
`x-indice-proxy` / `cf-cache-status` and hit the origin host directly before
declaring a sitemap healthy.

Automated gate (run before and after every publish):

    cd frontend && npm run seo:verify-production
    # 20 requests per shard, no 429/503, worker-cache responses flagged as WARN,
    # shard count == snapshot.urls.total, leaf URLs all 200 with self canonical,
    # no zh alternates, x-default present, required pages present, llms.txt links 200.

Static sitemap fallback (removes the runtime dependency):

    cd indice && npm run sitemaps:static && npm run sitemaps:static:check
    # .static-sitemaps/sitemap-index.xml + sitemap-0..15.xml, same URL set as iterarCaminhos()


### Tracking each group separately

Search Console reports indexing per property, not per sitemap. The Sitemaps report shows read status and discovered URLs, not indexed coverage per file. To isolate the Índice:

- Keep the Domain property for `filtraai.com` and submit the central index as the primary sitemap. The index references the main sitemap and all Índice shards. Other sitemap directives in `robots.txt` may remain for compatibility.
- Add a URL-prefix property for `https://filtraai.com/indice` (no trailing slash — the canonical form of the Índice home is `/indice` without a slash) and verify it with the same DNS TXT record.

## Bing Webmaster Tools and IndexNow

1. Verify `filtraai.com` in Bing Webmaster Tools and import the verified Search Console property if offered.
2. Submit `https://filtraai.com/sitemap-index.xml` in the Sitemaps area so the main sitemap and Índice shards share one discovery entry.
3. There is no deploy workflow in the repository: deployments are handled by the providers' own integrations (Render, Vercel). IndexNow submission is triggered by the exact-route Worker `filtra-indexnow-key` on a GET to the public key file, and can be run manually with `npm run seo:indexnow` (frontend) or `npm run seo:indexnow` (indice). The public key file must remain reachable at the exact URL declared by `frontend/scripts/submit-indexnow.mjs`.
4. Treat an accepted IndexNow request as a notification, not proof of crawling or indexing. Check Bing Webmaster Tools for crawl and indexing results.

## Post-deploy smoke checks

- Confirm all sitemap URLs return the intended page (not a generic shell, 404, login, or fallback error).
- Confirm redirects and canonical URLs converge on HTTPS `filtraai.com` and do not point to an obsolete deployment host.
- Confirm the sitemap contains only public, canonical URLs; private dashboard, evaluation, widget, admin, recovery, and test routes must not appear.
- Confirm `robots.txt` does not block pages whose HTML must communicate `noindex`. Blocking crawling can prevent search engines from observing that directive.
- **Confirm the reciprocal hub links are live.** `curl https://filtraai.com/indice | grep -c 'href="/indice/us"'` must be ≥ 1 and `curl https://filtraai.com/indice/us | grep -c 'href="/indice"'` must be ≥ 1. Regression guard: `indice/scripts/lib/hub-links.test.mjs`. Until 2026-11-03 the US hub had **zero** internal links, so its only discovery path was the sitemap.
- Re-run the CI audit on every material SEO or routing change.

## Priority

- Core: homepage, `/filtra-ai`, `/gestao-de-reputacao-online`, `/avaliacoes-google`, `/reputacao-google`, `/analise-de-avaliacoes-com-ia`, `/feedback-de-clientes`, `/como-melhorar-avaliacoes-google`, `/monitoramento-reputacao-online`, and `/gestao-de-feedback`.
- Next: free audit and industry pages; then related articles and their translations.
- This strategy aims to improve discovery and competitiveness for relevant Top 3/Top 10 queries, but does not promise rankings or immediate indexing.

## Important limitations

Sitemaps and IndexNow help discovery but do not guarantee indexing, ranking, or a timeline. Do not request indexing for URLs that are unavailable, thin, duplicate, or intentionally private. Do not publish until production routing has been verified; the Render deploy status alone is not evidence that the main domain serves it. Google Search Console submission and inspection require authorized access to the property and must not be reported as completed without confirmation there.
