import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const client = readFileSync(join(process.cwd(), 'src/app/avaliacao/[id]/Client.tsx'), 'utf8');

test('avaliacao: nenhum ramo por nota (sem review gating)', () => {
  assert.doesNotMatch(client, /rating\s*<=\s*3|selectedRating\s*<=\s*3/);
  assert.doesNotMatch(client, /low_title|low_body|btn_send_private/);
});

test('avaliacao: convite Google neutro + aviso WhatsApp educado para 1-5', () => {
  assert.match(client, /google_invite_body/);
  assert.match(client, /talk_body: 'Se quiser conversar sobre sua experiência ou resolver qualquer pendência, chame a empresa no WhatsApp — é opcional, seja qual for sua nota\.'/);
  assert.match(client, /\{rating !== null && \(/);
});

test('avaliacao: WhatsApp opcional, validado só se preenchido', () => {
  assert.match(client, /wpp_label: 'Seu WhatsApp \(opcional\)'/);
  assert.match(client, /if \(clientWhatsapp\.trim\(\) && !whatsappValido\(clientWhatsapp\)\)/);
});

test('avaliacao: consentimento opcional claro Dot 24h se nao contatar', () => {
  assert.match(client, /autorizo o Dot \(atendente da empresa no WhatsApp\) a me chamar em até 24 horas se eu não chamar primeiro/);
  assert.match(client, /Sem marcar, ninguém te chama/);
  assert.match(client, /proactive_consent: proactiveConsent,/);
  assert.match(client, /type="checkbox"/);
});
