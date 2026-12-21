import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import nextConfig from '../next.config.mjs';

const root = process.cwd();
const read = (path) => readFileSync(join(root, path), 'utf8');

function cloudflareRedirects() {
  return read('public/_redirects')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => line.split(/\s+/))
    .filter(([, , status]) => status === '301')
    .map(([source, destination]) => ({ source, destination }));
}

test('next.config redirects and public/_redirects stay in parity (301)', async () => {
  const fromNext = (await nextConfig.redirects())
    // A regra de host www só existe no Next; o Cloudflare trata o host fora daqui.
    .filter((rule) => !rule.has)
    .map(({ source, destination, statusCode }) => {
      assert.equal(statusCode, 301, `${source} must redirect with 301`);
      return { source, destination };
    });

  const fromCloudflare = cloudflareRedirects();
  const key = ({ source, destination }) => `${source} -> ${destination}`;

  assert.deepEqual(
    fromCloudflare.map(key).sort(),
    fromNext.map(key).sort(),
    'public/_redirects and next.config.mjs redirects diverged',
  );
});

test('redirect sources are unique and never point to themselves', () => {
  const rules = cloudflareRedirects();
  const sources = rules.map((rule) => rule.source);
  assert.equal(new Set(sources).size, sources.length, 'duplicate redirect source');
  for (const { source, destination } of rules) {
    assert.notEqual(source, destination, `${source} redirects to itself`);
  }
});

test('GSC 404 samples from 06/12/2026 have a 301 to a real equivalent', () => {
  const bySource = new Map(cloudflareRedirects().map((rule) => [rule.source, rule.destination]));
  const expected = {
    '/en/ia': '/en/ai',
    '/zh/ia': '/zh/ai',
    '/zh/marketing-de-reputacao': '/zh/online-reputation-management',
    '/zh/blog/como-pedir-avaliacao-google': '/zh/blog/google-reviews-guide',
    '/es/pedir-estrela-vs-filtrar': '/es/pedir-estrellas-vs-filtrar',
    '/en/como-funciona': '/en/how-it-works',
    '/zh/como-funciona': '/zh/how-it-works',
    '/blog/como-conseguir-mais-avaliacoes-google': '/como-melhorar-avaliacoes-google',
    // Consolidação anti-canibalização 21/12/2026.
    '/blog/como-conseguir-avaliacoes-google': '/como-melhorar-avaliacoes-google',
    '/mg/visconde-do-rio-branco/restaurantes': '/indice/mg/visconde-do-rio-branco/restaurantes',
    '/pr/iguaracu': '/indice/pr/iguaracu',
    // GSC 15/12/2026: legado filtros + sitemaps filhos obsoletos na raiz.
    '/supermercado': '/gestao-de-reputacao-online',
    '/produtos': '/dot',
    '/produtos/supermercado': '/dot',
    '/solucoes': '/gestao-de-reputacao-online',
    '/plataformas/shopify': '/dot',
    '/guias': '/blog',
    '/guias/filtros-de-produtos-para-ecommerce': '/blog',
    '/guides': '/en/blog',
    '/guides/shopify-faceted-search': '/en/blog',
    '/sitemap-us-0.xml': '/indice/sitemap/us-0.xml',
    '/sitemap-uk-0.xml': '/indice/sitemap/uk-0.xml',
    '/sitemap-fr-0.xml': '/indice/sitemap/fr-0.xml',
    '/sitemap-sg-0.xml': '/indice/sitemap/sg-0.xml',
    '/sitemap-ie-0.xml': '/indice/sitemap/ie-0.xml',
    // GSC 16/12/2026: países e rankings sem prefixo /indice/.
    '/us/alabama/elmore-county/health-practitioner-offices': '/indice/us/alabama/elmore-county/health-practitioner-offices',
    '/us/pennsylvania': '/indice/us/pennsylvania',
    '/uk/england/trafford': '/indice/uk/england/trafford',
    '/rankings/ativos/restaurantes/pe': '/indice/rankings/ativos/restaurantes/pe',
  };
  // As regras geográficas são padrões com placeholder; resolver a amostra.
  const resolve = (path) => {
    if (bySource.has(path)) return bySource.get(path);
    for (const [source, destination] of bySource) {
      if (!source.includes(':')) continue;
      const pattern = new RegExp(`^${source.replace(/:[^/]+/g, '([^/]+)')}$`);
      const match = path.match(pattern);
      if (match) {
        let index = 0;
        return destination.replace(/:[^/]+/g, () => match[++index]);
      }
    }
    return undefined;
  };
  for (const [source, destination] of Object.entries(expected)) {
    assert.equal(resolve(source), destination, `${source} must redirect to ${destination}`);
  }
});

test('geographic redirects do not capture Spanish or blog routes', () => {
  const sources = cloudflareRedirects().map((rule) => rule.source);
  // /es é espanhol e também Espírito Santo: nada de padrão genérico que
  // capture /es/blog/<slug> ou as páginas espanholas de um segmento.
  assert.ok(!sources.includes('/es/:cidade/:segmento'));
  assert.ok(!sources.includes('/es/:cidade'));
  assert.ok(!sources.includes('/es'));
  // Limite de regras dinâmicas (com placeholder) do Cloudflare Pages.
  const dynamic = sources.filter((source) => source.includes(':'));
  assert.ok(dynamic.length <= 100, `too many dynamic redirects: ${dynamic.length}`);
});

test('language switcher never invents a slug in another language', () => {
  const source = read('src/app/components/LanguageSwitcher.tsx');
  assert.ok(
    !source.includes('return `/${language}${rest}`'),
    'targetFor must not reuse the same slug under another language prefix',
  );
});

test('robots and sitemap index point to the canonical sitemaps only', () => {
  const robots = read('src/app/robots.ts');
  assert.ok(robots.includes('`${base}/sitemap-index.xml`'), 'robots must declare sitemap-index.xml');
  assert.ok(!/sitemap-(us|uk|fr|sg|ie)-0\.xml/.test(robots), 'robots must not declare stale root child sitemaps');
  const index = read('src/app/sitemap-index.xml/route.ts');
  assert.ok(index.includes('/indice/sitemap/${nome}.xml'), 'index must point to real /indice/sitemap/ leaves');
  assert.ok(!index.includes('${base}/sitemap-us'), 'index must not point to stale root child sitemaps');
});
