import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

// Rodada Lucas 22/12: home linka comerciais de segmento, comerciais do
// Lote A têm bloco transacional com preço público real e CTA trial
// rastreado no GA4 por página (begin_trial com placement = rota).
const app = (file) => readFileSync(join(process.cwd(), 'src/app', file), 'utf8');

test('home (pt) linka comerciais de segmento com âncora descritiva', () => {
  const home = app('preview/page.tsx');
  for (const href of [
    '/restaurantes/atendimento-whatsapp',
    '/clinicas/confirmacao-consulta-whatsapp',
    '/saloes/pedir-avaliacao-google',
    '/atendimento-whatsapp-fora-do-horario',
    '/gerador-qr-code-avaliacao-google',
    '/calculadora-nota-google',
    '/auditoria-gratuita',
  ]) {
    assert.ok(home.includes(`'${href}'`), `home sem link para ${href}`);
  }
});

test('SeoLanding: bloco transacional só nas 10 comerciais, preço real, sem promessa indevida', () => {
  const seo = app('components/SeoLanding.tsx');
  for (const path of [
    '/restaurantes/atendimento-whatsapp',
    '/restaurantes/recuperar-cliente-insatisfeito',
    '/clinicas/atendimento-whatsapp',
    '/clinicas/confirmacao-consulta-whatsapp',
    '/saloes/atendimento-whatsapp',
    '/saloes/pedir-avaliacao-google',
    '/atendimento-whatsapp-fora-do-horario',
    '/pendencias-whatsapp-clientes',
    '/api-oficial-whatsapp-vs-qr-code',
    '/como-pedir-avaliacao-google-sem-review-gating',
  ]) {
    assert.ok(seo.includes(`'${path}'`), `COMERCIAL_LOTE_A sem ${path}`);
  }
  assert.ok(seo.includes('R$ 69,90') && seo.includes('R$ 999,90'), 'preço público real ausente');
  assert.ok(seo.includes('teste gratuito de 7 dias'), 'trial ausente');
  assert.ok(seo.includes('sem review gating'), 'convite neutro ausente');
  assert.ok(!/24\s?h|24 horas/.test(seo.split('Quanto custa e como começar')[1]?.split('</section>')[0] || ''), 'promessa 24h no bloco');
});

test('CTA trial e planos rastreados no GA4 com placement por página', () => {
  const seo = app('components/SeoLanding.tsx');
  assert.ok(seo.includes('data-ga-cta="trial_start"'), 'CTA sem data-ga-cta trial_start');
  assert.ok(seo.includes("data-ga-placement={breadcrumbHref || 'seo_landing'}"), 'placement por rota ausente');
  assert.ok(seo.includes('data-ga-cta="view_plans"'), 'link planos sem view_plans');
});
