/**
 * Regressão anti-review-gating (frontend): aviso WhatsApp somente 1-3 e redirect Google 4-5 (ordem Lucas
 * 2026-12-17); link Google visível p/ qualquer nota antes do envio.
 * Teste unitário estático — sem banco nem dependências externas.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Normaliza CRLF e forma Unicode: checkout/CI pode entregar acentos decompostos
// (NFD) ou fim de linha diferente do ambiente local, sem mudar a copy.
const readSource = (rel: string) =>
  fs.readFileSync(path.join(__dirname, rel), 'utf8').replace(/\r\n/g, '\n').normalize('NFC');
const client = readSource('../../frontend/src/app/avaliacao/[id]/Client.tsx');
const preview = readSource('../../frontend/src/app/preview/page.tsx');

describe('anti-review-gating (frontend copy/condição)', () => {
  it('aviso WhatsApp só 1-3; 4-5 redireciona Google após enviar', () => {
    assert.ok(client.includes("tx('google_invite_body')"));
    assert.equal(client.split("tx('google_invite_body')").length - 1, 2);
    assert.ok(client.includes('rating <= 3'), 'aviso WhatsApp condicionado a nota <= 3');
    assert.ok(client.includes('rating >= 4 && destinoGoogle'), 'redirect Google p/ 4-5');
    assert.ok(client.includes('window.location.href = destinoGoogle'));
    assert.ok(client.includes("tx('talk_body')"), 'aviso educado de WhatsApp 1-3');
    assert.ok(client.includes('Se quiser ajuda, a empresa pode atender você pelo WhatsApp'), 'aviso neutro de ajuda');
    assert.ok(!/resolver antes|antes de avaliar|resolve it first/i.test(client), 'sem desencorajar avaliação');
    assert.ok(client.includes('Você também pode avaliar no Google quando quiser'), 'Google visível em 1-3');
    assert.ok(!client.includes('seja qual for sua nota'));
    assert.ok(client.includes('clientWhatsapp.trim() && !whatsappValido'), 'WhatsApp opcional: valida só se preenchido');
    assert.ok(client.includes('proactive_consent: proactiveConsent'), 'consentimento Dot 24h');
  });

  it('convite neutro nos 4 idiomas, sem pedir nota alta/positiva', () => {
    const bodies = [...client.matchAll(/google_invite_body: '((?:\\'|[^'])+)'/g)].map((m) => m[1]);
    const buttons = [...client.matchAll(/btn_google: '((?:\\'|[^'])+)'/g)].map((m) => m[1]);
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
