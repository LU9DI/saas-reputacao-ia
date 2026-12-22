import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

// Lote A comercial: cada página responde perguntas de cauda longa (8+
// palavras, o padrão de consulta específica do GSC) na seção FAQ visível,
// que o SeoLanding espelha no FAQPage JSON-LD com o mesmo texto.
const PAGES = [
  'restaurantes/atendimento-whatsapp',
  'restaurantes/recuperar-cliente-insatisfeito',
  'clinicas/atendimento-whatsapp',
  'clinicas/confirmacao-consulta-whatsapp',
  'saloes/atendimento-whatsapp',
  'saloes/pedir-avaliacao-google',
  'atendimento-whatsapp-fora-do-horario',
  'pendencias-whatsapp-clientes',
  'api-oficial-whatsapp-vs-qr-code',
  'como-pedir-avaliacao-google-sem-review-gating',
];

const questionsOf = (page) => {
  const source = readFileSync(join(process.cwd(), 'src/app', page, 'page.tsx'), 'utf8');
  return [...source.matchAll(/question: '([^']+)'/g)].map((m) => m[1]);
};

test('cada comercial do Lote A tem ao menos 3 perguntas de cauda longa (8+ palavras)', () => {
  for (const page of PAGES) {
    const longTail = questionsOf(page).filter((q) => q.replace('?', '').trim().split(/\s+/).length >= 8);
    assert.ok(longTail.length >= 3, `${page}: só ${longTail.length} perguntas de cauda longa`);
  }
});

test('perguntas do FAQ não se repetem entre as comerciais', () => {
  const seen = new Map();
  for (const page of PAGES) {
    for (const question of questionsOf(page)) {
      assert.ok(!seen.has(question), `pergunta repetida em ${page} e ${seen.get(question)}: ${question}`);
      seen.set(question, page);
    }
  }
});

test('cada comercial linka uma ferramenta gratuita com âncora própria', () => {
  const anchors = new Set();
  for (const page of PAGES) {
    const source = readFileSync(join(process.cwd(), 'src/app', page, 'page.tsx'), 'utf8');
    const tool = source.match(/href: '\/(gerador-qr-code-avaliacao-google|calculadora-nota-google|auditoria-gratuita)', title: '([^']+)'/);
    assert.ok(tool, `${page}: sem link para ferramenta gratuita`);
    assert.ok(!anchors.has(tool[2]), `âncora repetida: ${tool[2]}`);
    anchors.add(tool[2]);
  }
});
