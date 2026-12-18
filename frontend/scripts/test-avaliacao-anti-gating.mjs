import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const client = readFileSync(join(process.cwd(), 'src/app/avaliacao/[id]/Client.tsx'), 'utf8');

test('avaliacao: aviso WhatsApp somente 1-3, redirect Google 4-5', () => {
  assert.match(client, /rating <= 3/);
  assert.match(client, /if \(rating >= 4 && destinoGoogle\) \{\s+window\.location\.href = destinoGoogle;/);
  assert.match(client, /talk_body: 'Sentimos muito pela experiência\. Se puder, chame a empresa no WhatsApp para tentarmos resolver antes — é opcional, e você também pode avaliar no Google quando quiser\.'/);
  assert.doesNotMatch(client, /seja qual for sua nota/);
});

test('avaliacao: link Google visivel antes do envio p/ qualquer nota', () => {
  assert.match(client, /google_invite_body/);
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
