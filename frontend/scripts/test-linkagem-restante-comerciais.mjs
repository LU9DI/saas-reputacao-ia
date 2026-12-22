import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

// Linkagem interna restante (auditoria 22/12 pós-#357): das 10 comerciais do
// sitemap-comercial.xml, /saloes/atendimento-whatsapp e
// /atendimento-whatsapp-fora-do-horario só recebiam link do hub e da página
// irmã, sem inbound de blog/ferramenta/home. Correção com link contextual
// relevante e âncora descritiva própria em post de blog afim, sem tocar a
// home (que já linka os hubs de segmento e duas comerciais). WhatsApp só
// como atendimento/resolução de pendências, nunca convite de avaliação.
const LINKS = [
  ['blog/como-conseguir-avaliacoes-google/page.tsx', '/saloes/atendimento-whatsapp', 'atendimento de clientes do salão no WhatsApp'],
  ['blog/whatsapp-pedir-estrela-vs-filtrar-qr/page.tsx', '/atendimento-whatsapp-fora-do-horario', 'atendimento no WhatsApp fora do horário comercial'],
];

const sourceOf = (file) => readFileSync(join(process.cwd(), 'src/app', file), 'utf8');

test('blog relevante linka as comerciais que só tinham hub/irmã', () => {
  for (const [file, href, anchor] of LINKS) {
    const source = sourceOf(file);
    assert.ok(source.includes(`href="${href}"`), `${file}: sem link para ${href}`);
    assert.ok(source.includes(anchor), `${file}: sem âncora "${anchor}"`);
  }
});

test('âncoras novas não repetem as do #357 nem entre si', () => {
  const anteriores = readFileSync(
    join(process.cwd(), 'scripts/test-linkagem-blog-ferramentas-comerciais.mjs'),
    'utf8',
  );
  const seen = new Set();
  for (const [, , anchor] of LINKS) {
    assert.ok(!seen.has(anchor), `âncora repetida: ${anchor}`);
    assert.ok(!anteriores.includes(anchor), `âncora já usada no #357: ${anchor}`);
    seen.add(anchor);
  }
});
