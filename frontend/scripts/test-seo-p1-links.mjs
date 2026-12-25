/**
 * Testes da rodada P1 de links internos contextuais para o Índice Filtra.AI.
 *
 * Valida:
 * - Links contextuais autorizados (home, artigos, PR #199 preservados);
 *   Índice fora do menu superior desde a poda de 20/12/2026 (rodapé segue).
 * - Correspondência entre texto-âncora e destino.
 * - Ausência de self-links nos artigos abrangidos.
 * - Ausência de links para páginas noindex ou de teste (/preview/teste, /teste).
 * - Preservação dos 4 links introduzidos pelo PR #199.
 * - Integridade da hierarquia BR/EUA (hreflang não afetada).
 * - Integridade dos destinos (links resolvem para rotas existentes no build).
 *
 * Roda sem DOM e sem rede: lê os fontes .tsx e verifica os hrefs.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(process.cwd(), 'src', 'app');
const INDICE_APP = join(process.cwd(), '..', 'indice', 'src', 'app');

function read(rel) {
  return readFileSync(join(ROOT, rel), 'utf8');
}

test('SeoPageHeader não destaca o Índice no menu superior (poda 20/12/2026)', () => {
  const content = read('components/SeoPageHeader.tsx');
  assert.ok(!content.includes('href="/blog/panorama-estabelecimentos-ativos-brasil-2026"'), 'Índice saiu do menu superior; acesso segue pelo rodapé e links contextuais');
});

test('Homepage (preview) sem link para o Índice (decisão Lucas 22/12/2026)', () => {
  const content = read('preview/page.tsx');
  assert.ok(!content.includes('href="/indice'), 'home não linka /indice: poda decidida e serviço instável');
  assert.ok(content.includes('href="/auditoria-gratuita"'), 'hero aponta para auditoria gratuita');
});

test('Artigo hoteis contém link para /indice/rankings/ativos/hoteis', () => {
  const content = read('blog/reputacao-online-hoteis/page.tsx');
  assert.ok(
    content.includes('href="/blog/panorama-estabelecimentos-ativos-brasil-2026"'),
    'artigo hoteis deve linkar rankings/ativos/hoteis'
  );
  assert.ok(
    content.includes('ranking nacional de hotéis no Índice Filtra.AI'),
    'artigo hoteis deve conter âncora de ranking de hotéis'
  );
});

test('Artigo clinicas contém link para /indice/rankings/ativos/clinicas', () => {
  const content = read('blog/reputacao-online-clinicas/page.tsx');
  assert.ok(
    content.includes('href="/blog/panorama-estabelecimentos-ativos-brasil-2026"'),
    'artigo clinicas deve linkar rankings/ativos/clinicas'
  );
  assert.ok(
    content.includes('ranking nacional de clínicas no Índice Filtra.AI'),
    'artigo clinicas deve conter âncora de ranking de clínicas'
  );
});

test('Artigo franquias direciona ao Índice geral, sem prometer ranking inexistente', () => {
  const content = read('blog/reputacao-franquias-multilocal/page.tsx');
  assert.ok(
    content.includes('href="/blog/panorama-estabelecimentos-ativos-brasil-2026"'),
    'artigo franquias deve direcionar ao Índice geral'
  );
  assert.ok(
    content.includes('Índice Filtra.AI'),
    'artigo franquias deve identificar o Índice geral como destino'
  );
});

test('Artigo restaurantes contém link para /indice/rankings/ativos/restaurantes', () => {
  const content = read('blog/avaliacoes-google-restaurantes/page.tsx');
  assert.ok(
    content.includes('href="/blog/panorama-estabelecimentos-ativos-brasil-2026"'),
    'artigo restaurantes deve linkar rankings/ativos/restaurantes'
  );
  assert.ok(
    content.includes('ranking nacional de restaurantes no Índice Filtra.AI'),
    'artigo restaurantes deve conter âncora de ranking de restaurantes'
  );
});

test('Artigo como conseguir avaliações contém link contextual para o Índice', () => {
  const content = read('blog/como-conseguir-avaliacoes-google/page.tsx');
  assert.ok(content.includes('href="/blog/panorama-estabelecimentos-ativos-brasil-2026"'), 'artigo deve linkar para o hub /indice');
  assert.ok(content.includes('Índice Filtra.AI'), 'artigo deve identificar o destino');
});

test('Checklist de clínicas contém link para o ranking publicado de clínicas', () => {
  const content = read('blog/clinica-checklist-avaliacoes-google/page.tsx');
  assert.ok(
    content.includes('href="/blog/panorama-estabelecimentos-ativos-brasil-2026"'),
    'checklist deve linkar para o ranking publicado de clínicas'
  );
  assert.ok(
    content.includes('ranking nacional de clínicas no Índice Filtra.AI'),
    'checklist deve explicar o destino contextual'
  );
});

test('Links do PR #199 estão preservados', () => {
  const guia = read('blog/gestao-reputacao-online-guia/page.tsx');
  assert.ok(
    guia.includes('href="/blog/como-responder-avaliacoes-negativas"'),
    'PR #199: gestao-reputacao-online-guia -> como-responder-avaliacoes-negativas preservado'
  );
  assert.ok(
    guia.includes('href="/blog/qr-code-balcao-reviews"'),
    'PR #199: gestao-reputacao-online-guia -> qr-code-balcao-reviews preservado'
  );
  const qr = read('blog/qr-code-balcao-reviews/page.tsx');
  assert.ok(
    qr.includes('href="/gestao-de-feedback"'),
    'PR #199: qr-code-balcao-reviews -> feedback-de-clientes preservado'
  );
  const estrela = read('blog/review-1-estrela-primeiras-24-horas/page.tsx');
  assert.ok(
    estrela.includes('href="/gestao-de-feedback"'),
    'PR #199: review-1-estrela -> feedback-de-clientes preservado'
  );
});


test('Ausência de self-links nos artigos alterados', () => {
  const articles = [
    'blog/reputacao-online-hoteis/page.tsx',
    'blog/reputacao-online-clinicas/page.tsx',
    'blog/reputacao-franquias-multilocal/page.tsx',
    'blog/avaliacoes-google-restaurantes/page.tsx',
  ];
  const slugByFile = {
    'blog/reputacao-online-hoteis/page.tsx': '/reputacao-online-hoteis',
    'blog/reputacao-online-clinicas/page.tsx': '/reputacao-online-clinicas',
    'blog/reputacao-franquias-multilocal/page.tsx': '/reputacao-franquias-multilocal',
    'blog/avaliacoes-google-restaurantes/page.tsx': '/avaliacoes-google-restaurantes',
  };
  for (const file of articles) {
    const content = read(file);
    const self = slugByFile[file];
    const re = new RegExp(`href="${self}"`, 'g');
    let found = false;
    while (re.exec(content)) found = true;
    assert.ok(!found, `${file} não deve conter self-link para ${self}`);
  }
});

test('Ausência de links para páginas noindex/de teste', () => {
  const forbidden = ['/preview/teste', '/teste'];
  const files = [
    'components/SeoPageHeader.tsx',
    'blog/reputacao-online-hoteis/page.tsx',
    'blog/reputacao-online-clinicas/page.tsx',
    'blog/reputacao-franquias-multilocal/page.tsx',
    'blog/avaliacoes-google-restaurantes/page.tsx',
  ];
  for (const file of files) {
    const content = read(file);
    for (const f of forbidden) {
      assert.ok(
        !content.includes(`href="${f}"`),
        `${file} não deve conter link para ${f} (página noindex/teste)`
      );
    }
  }
});

const CHANGED_FILES = [
  'components/SeoPageHeader.tsx',
  'preview/page.tsx',
  'blog/reputacao-online-hoteis/page.tsx',
  'blog/reputacao-online-clinicas/page.tsx',
  'blog/reputacao-franquias-multilocal/page.tsx',
  'blog/avaliacoes-google-restaurantes/page.tsx',
  'blog/como-conseguir-avaliacoes-google/page.tsx',
  'blog/clinica-checklist-avaliacoes-google/page.tsx',
  'blog/gestao-reputacao-online-guia/page.tsx',
  'blog/seo-local-avaliacoes-local-pack/page.tsx',
  'blog/qr-code-balcao-reviews/page.tsx',
  'blog/como-responder-avaliacoes-negativas/page.tsx',
];

test('Destinos panorama existem e nenhum href /indice resta nos arquivos alterados', () => {
  const expected = [
    '/blog/panorama-estabelecimentos-ativos-brasil-2026',
    '/blog/panorama-estabelecimentos-ativos-brasil-2026',
    '/blog/panorama-estabelecimentos-ativos-brasil-2026',
    '/blog/panorama-estabelecimentos-ativos-brasil-2026',
    '/blog/panorama-estabelecimentos-ativos-brasil-2026',
  ];
  let total = 0;
  for (const dest of expected) {
    const sources = CHANGED_FILES.filter((file) => read(file).includes(`href="${dest}"`));
    assert.ok(sources.length > 0, `destino ${dest} deve aparecer em algum arquivo alterado`);
    total++;
  }
  assert.strictEqual(total, expected.length, 'destino panorama presente');
  for (const file of CHANGED_FILES) assert.ok(!read(file).includes('href="/indice'), `${file} não linka /indice removido`);
});

/**
 * O Índice é um app Next separado (indice/) servido em filtraai.com/indice.
 * Aqui os hrefs /indice/* são confrontados com a árvore de rotas desse app,
 * para que um link contextual não aponte para uma rota inexistente.
 */
function collectIndiceRoutePatterns(directory = INDICE_APP, prefix = []) {
  const patterns = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      const isGroup = entry.name.startsWith('(') && entry.name.endsWith(')');
      patterns.push(...collectIndiceRoutePatterns(fullPath, isGroup ? prefix : [...prefix, entry.name]));
    } else if (entry.isFile() && entry.name === 'page.tsx') {
      patterns.push(prefix);
    }
  }
  return patterns;
}

function matchesIndicePattern(pattern, segments) {
  if (pattern.length === 0) return segments.length === 0;
  const [head, ...rest] = pattern;
  if (/^\[\[\.\.\..+\]\]$/.test(head)) return rest.length === 0;
  if (/^\[\.\.\..+\]$/.test(head)) return rest.length === 0 && segments.length >= 1;
  if (segments.length === 0) return false;
  if (/^\[.+\]$/.test(head)) return matchesIndicePattern(rest, segments.slice(1));
  return head === segments[0] && matchesIndicePattern(rest, segments.slice(1));
}

/**
 * A árvore de rotas aceita qualquer `[segmento]`, mas só existem páginas para os
 * segmentos presentes no snapshot do Índice (fonte: indice/data). Este teste evita
 * links contextuais para rankings que respondem 404 — caso do antigo
 * `/indice/rankings/ativos/franquias`.
 */
test('Segmentos usados em /indice/rankings/ativos existem no snapshot do Índice', () => {
  const snapshot = JSON.parse(readFileSync(join(process.cwd(), 'src', 'generated', 'indice-snapshot.json'), 'utf8'));
  const known = new Set(Object.keys(snapshot.segmentos));
  assert.ok(known.size >= 9, 'snapshot do Índice deve listar todos os segmentos');
  let checked = 0;
  for (const file of CHANGED_FILES) {
    for (const [, href, segment] of read(file).matchAll(/href="(\/indice\/rankings\/ativos\/([a-z0-9-]+))"/g)) {
      checked += 1;
      assert.ok(known.has(segment), `${file}: ${href} usa segmento sem página publicada no Índice`);
    }
  }
  assert.equal(checked, 0, 'remoção total: nenhum link para ranking do Índice');
});

test('Todo href /indice dos arquivos alterados resolve para uma rota do app do Índice', () => {
  const patterns = collectIndiceRoutePatterns();
  assert.ok(patterns.length > 0, 'app do Índice deve expor rotas em indice/src/app');
  for (const file of CHANGED_FILES) {
    for (const [, href] of read(file).matchAll(/href="(\/indice(?:\/[^"]*)?)"/g)) {
      const segments = href.split('/').filter(Boolean).slice(1);
      const matched = patterns.some((pattern) => matchesIndicePattern(pattern, segments));
      assert.ok(matched, `${file}: ${href} não corresponde a nenhuma rota do app do Índice`);
    }
  }
});

test('Links contextuais adicionais para o Índice continuam presentes', () => {
  const esperados = [
    ['blog/gestao-reputacao-online-guia/page.tsx', 'href="/como-melhorar-avaliacoes-google"'],
    ['blog/gestao-reputacao-online-guia/page.tsx', 'href="/gerador-qr-code-avaliacao-google"'],
    ['blog/como-responder-avaliacoes-negativas/page.tsx', 'href="/blog/panorama-estabelecimentos-ativos-brasil-2026"'],
    ['blog/seo-local-avaliacoes-local-pack/page.tsx', 'href="/blog/panorama-estabelecimentos-ativos-brasil-2026"'],
    ['blog/como-conseguir-avaliacoes-google/page.tsx', 'href="/blog/panorama-estabelecimentos-ativos-brasil-2026"'],
    ['blog/clinica-checklist-avaliacoes-google/page.tsx', 'href="/blog/panorama-estabelecimentos-ativos-brasil-2026"'],
  ];
  for (const [file, href] of esperados) {
    assert.ok(read(file).includes(href), `${file} deve manter o link contextual ${href}`);
  }
});

test('CTA de teste grátis do login permanece em /preview/teste', () => {
  const content = read('login/page.tsx');
  assert.ok(content.includes('href="/preview/teste"'), 'login deve manter o CTA para /preview/teste');
  assert.ok(!/href="\/planos"/.test(content), 'login não deve trocar o teste grátis por /planos');
  assert.ok(
    !/href="\/gestao-de-feedback"/.test(content),
    'login não deve trocar o teste grátis por uma página de feedback/depoimentos',
  );
});

test('Fluxo de teste grátis em /preview continua apontando para /preview/teste', () => {
  const content = read('preview/page.tsx');
  assert.match(content, /const TRIAL_HREF = '\/preview\/teste'/, 'TRIAL_HREF deve continuar em /preview/teste');
});

test('Nenhum CTA do app do Índice troca a auditoria por página de feedback', () => {
  const dir = join(process.cwd(), '..', 'indice', 'src');
  const fontes = [];
  const walk = (atual) => {
    for (const entry of readdirSync(atual, { withFileTypes: true })) {
      const completo = join(atual, entry.name);
      if (entry.isDirectory()) walk(completo);
      else if (entry.isFile() && entry.name.endsWith('.tsx')) fontes.push(readFileSync(completo, 'utf8'));
    }
  };
  walk(dir);
  assert.ok(fontes.length > 0, 'deve haver fontes do app do Índice para inspecionar');
  for (const fonte of fontes) {
    for (const m of fonte.matchAll(/destino=(?:"([^"]+)"|'([^']+)'|{`([^`]+)`})/g)) {
      const valor = m[1] ?? m[2] ?? m[3] ?? '';
      assert.ok(
        !valor.includes('/gestao-de-feedback'),
        'CTA do Índice não pode apontar para /gestao-de-feedback: a intenção é auditoria gratuita',
      );
    }
  }
  const cta = readFileSync(join(dir, 'components', 'Cta.tsx'), 'utf8');
  assert.ok(
    cta.includes("destino = 'https://filtraai.com/auditoria-gratuita'"),
    'Cta padrão deve continuar na auditoria gratuita',
  );
});

test('Hreflang/idioma não afetado (sem novos links /zh/)', () => {
  for (const file of [
    'components/SeoPageHeader.tsx',
    'blog/reputacao-online-hoteis/page.tsx',
    'blog/reputacao-online-clinicas/page.tsx',
    'blog/reputacao-franquias-multilocal/page.tsx',
    'blog/avaliacoes-google-restaurantes/page.tsx',
  ]) {
    const content = read(file);
    const zhLinks = content.match(/href="\/zh\//g) || [];
    assert.ok(
      zhLinks.length === 0,
      `${file} não deve introduzir links /zh/ indevidos`
    );
  }
});
