import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { reviewOutcome } from '../services/reviewService.js';

const URL = 'https://search.google.com/local/writereview?placeid=ChIJabc123456';

// Contrato compartilhado com LU9DI/backend (#176): google_review_url sempre
// presente e idêntico para notas 1-5, recuperacao_whatsapp só 1-3, sem
// campo destino por nota. Arquivo unitário (não integration.*) para rodar
// no gate de CI (scripts/dsv4-test-gate.mjs).
describe('anti-review-gating (contrato monorepo)', () => {
  for (const rating of [1, 2, 3, 4, 5]) {
    it(`nota ${rating}: convite Google idêntico, sem destino por nota`, () => {
      const out = reviewOutcome(rating, URL);
      assert.equal(out.google_review_url, URL);
      assert.equal('destino' in out, false);
    });
  }
  it('recuperação WhatsApp só para notas baixas, sem condicionar o convite', () => {
    assert.deepEqual([1, 2, 3, 4, 5].map((r) => reviewOutcome(r, URL).recuperacao_whatsapp),
      [true, true, true, false, false]);
  });
  it('sem URL configurada: null igual para todas as notas', () => {
    for (const rating of [1, 2, 3, 4, 5]) assert.equal(reviewOutcome(rating, null).google_review_url, null);
  });
});
