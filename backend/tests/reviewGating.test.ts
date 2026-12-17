/**
 * Regressão anti-review-gating (frontend): convite Google idêntico para
 * qualquer nota, sem condição de nota alta; copy sem filtro por nota.
 * Teste unitário estático — sem banco nem dependências externas.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const client = fs.readFileSync(
  path.join(__dirname, '../../frontend/src/app/avaliacao/[id]/Client.tsx'),
  'utf8',
);
const preview = fs.readFileSync(
  path.join(__dirname, '../../frontend/src/app/preview/page.tsx'),
  'utf8',
);

describe('anti-review-gating (frontend copy/condição)', () => {
  it('convite Google não é condicionado a nota alta', () => {
    assert.ok(!client.includes('rating >= 4'), 'bloco Google não pode exigir rating >= 4');
    assert.ok(client.includes("tx('google_invite_body')"));
    // convite no formulário (qualquer nota) + tela pós-envio
    assert.equal(client.split("tx('google_invite_body')").length - 1, 2);
    // sem ramo por nota: WhatsApp opcional idêntico p/ 1-5, sem gating
    assert.ok(!client.includes('rating <= 3'), 'nenhum bloco pode ser condicionado a nota <= 3');
    assert.ok(client.includes("tx('talk_body')"), 'aviso educado de WhatsApp p/ todas as notas');
    assert.ok(client.includes('clientWhatsapp.trim() && !whatsappValido'), 'WhatsApp opcional: valida só se preenchido');
    assert.ok(client.includes('proactive_consent: proactiveConsent'), 'consentimento Dot 24h enviado p/ qualquer nota');
  });

  it('convite neutro nos 4 idiomas, sem pedir nota alta/positiva', () => {
    const bodies = [...client.matchAll(/google_invite_body: '([^']+)'/g)].map((m) => m[1]);
    const buttons = [...client.matchAll(/btn_google: '([^']+)'/g)].map((m) => m[1]);
    assert.equal(bodies.length, 4, 'pt/en/es/zh');
    assert.equal(buttons.length, 4, 'pt/en/es/zh');
    for (const copy of [...bodies, ...buttons]) {
      assert.doesNotMatch(copy, /positiv|5 estrelas|five|nota alta|high rating|好评|五星/i, copy);
    }
  });

  it('copy pública não descreve filtro por nota', () => {
    assert.ok(!preview.includes('Nota 4 e 5 vai para o Google'));
    assert.ok(!preview.includes('Ratings 4 and 5 go to Google'));
  });
});
