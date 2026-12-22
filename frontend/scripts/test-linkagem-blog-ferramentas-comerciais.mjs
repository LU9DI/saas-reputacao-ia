import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

// Linkagem interna (ordem Lucas 22/12, dentro do que o Google pede): posts
// de blog relevantes e as ferramentas gratuitas linkam as comerciais de
// segmento/Lote A com âncora descritiva própria, sem repetição entre
// páginas. WhatsApp aparece só como atendimento/resolução de pendências,
// nunca como convite de avaliação; o convite Google é neutro e igual
// para todos (sem review gating).
const LINKS = [
  ['blog/clinica-checklist-avaliacoes-google/page.tsx', '/clinicas/confirmacao-consulta-whatsapp', 'confirmação e remarcação de consultas pelo WhatsApp'],
  ['blog/clinica-checklist-avaliacoes-google/page.tsx', '/clinicas/atendimento-whatsapp', 'atendimento de pacientes no WhatsApp sem sobrecarregar a recepção'],
  ['blog/reputacao-online-clinicas/page.tsx', '/clinicas/confirmacao-consulta-whatsapp', 'confirmação de consultas pelo WhatsApp para clínicas'],
  ['blog/reputacao-online-clinicas/page.tsx', '/clinicas/atendimento-whatsapp', 'atendimento no WhatsApp pensado para clínicas'],
  ['blog/avaliacoes-google-restaurantes/page.tsx', '/restaurantes/recuperar-cliente-insatisfeito', 'recuperar o cliente insatisfeito do restaurante'],
  ['blog/avaliacoes-google-restaurantes/page.tsx', '/restaurantes/atendimento-whatsapp', 'atendimento de clientes do restaurante no WhatsApp'],
  ['blog/whatsapp-pedir-estrela-vs-filtrar-qr/page.tsx', '/como-pedir-avaliacao-google-sem-review-gating', 'como pedir avaliação no Google sem review gating'],
  ['blog/whatsapp-pedir-estrela-vs-filtrar-qr/page.tsx', '/api-oficial-whatsapp-vs-qr-code', 'API oficial do WhatsApp com o QR Code'],
  ['calculadora-nota-google/page.tsx', '/como-pedir-avaliacao-google-sem-review-gating', 'como convidar todos os clientes a avaliar sem filtrar nota'],
  ['calculadora-nota-google/page.tsx', '/saloes/pedir-avaliacao-google', 'pedir avaliação no Google em salões'],
  ['gerador-qr-code-avaliacao-google/page.tsx', '/saloes/pedir-avaliacao-google', 'rotina de avaliação de salões no balcão'],
  ['gerador-qr-code-avaliacao-google/page.tsx', '/pendencias-whatsapp-clientes', 'pendências de clientes no WhatsApp'],
  ['auditoria-gratuita/AuditoriaGratuitaClient.tsx', '/como-pedir-avaliacao-google-sem-review-gating', 'Pedir avaliação sem review gating'],
  ['auditoria-gratuita/AuditoriaGratuitaClient.tsx', '/pendencias-whatsapp-clientes', 'Resolver pendências de clientes no WhatsApp'],
];

const sourceOf = (file) => readFileSync(join(process.cwd(), 'src/app', file), 'utf8');

test('blog e ferramentas linkam as comerciais com a âncora esperada', () => {
  for (const [file, href, anchor] of LINKS) {
    const source = sourceOf(file);
    assert.ok(source.includes(`href="${href}"`), `${file}: sem link para ${href}`);
    assert.ok(source.includes(anchor), `${file}: sem âncora "${anchor}"`);
  }
});

test('âncoras não se repetem entre as páginas de origem', () => {
  const seen = new Map();
  for (const [file, , anchor] of LINKS) {
    assert.ok(!seen.has(anchor), `âncora repetida em ${file} e ${seen.get(anchor)}: ${anchor}`);
    seen.set(anchor, file);
  }
});

test('nenhuma página de origem repete o mesmo destino comercial', () => {
  const seen = new Set();
  for (const [file, href] of LINKS) {
    const key = `${file} -> ${href}`;
    assert.ok(!seen.has(key), `destino repetido: ${key}`);
    seen.add(key);
  }
});
