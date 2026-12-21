/**
 * Regressão anti-review-gating (backend): o mesmo google_review_url deve
 * ser retornado para qualquer nota (1-5), independente de pendência ou
 * resolução, sem exigir resolução prévia nem mudança de nota.
 * Banco temporário isolado (não toca no database.sqlite de dev).
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'path';
import fs from 'fs';
import os from 'os';

const tmpDb = path.join(os.tmpdir(), `filtra-gating-${Date.now()}.sqlite`);
const GOOGLE_URL = 'https://g.page/r/teste/review';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-secret';
process.env.SQLITE_DB_PATH = tmpDb;
process.env.APP_URL = 'http://localhost:3000';
delete process.env.DATABASE_URL;
delete process.env.N8N_WEBHOOK_URL;

let criarReview: any;

before(async () => {
  const { initDB, getDb } = await import('../lib/db.js');
  await initDB();
  const now = new Date().toISOString();
  await getDb().run(
    `INSERT INTO empresas (id, cnpj, nome_empresa, slug, status, plan, criado_em, expira_em, google_review_url, whatsapp_suporte)
     VALUES (?, ?, ?, ?, 'trial', 'trial', ?, ?, ?, ?)`,
    ['emp-gating', '00000000000100', 'Empresa Teste', 'empresa-teste', now, now, GOOGLE_URL, '5511999998888'],
  );
  ({ criarReview } = await import('../services/reviewService.js'));
});

after(() => {
  try {
    fs.unlinkSync(tmpDb);
  } catch {
    /* ok */
  }
});

describe('anti-review-gating (backend)', () => {
  it('retorna o mesmo google_review_url para notas 1-5', async () => {
    const urls: Array<string | null | undefined> = [];
    const recuperacao: boolean[] = [];
    for (let rating = 1; rating <= 5; rating++) {
      const result = await criarReview({
        name: `Cliente ${rating}`,
        rating,
        comment: rating <= 3 ? `problema nota ${rating} ${Date.now()}` : undefined,
        empresa_id: 'emp-gating',
        client_whatsapp: rating <= 3 ? `1198888000${rating}` : undefined,
        ip: `10.0.0.${rating}`,
      });
      urls.push(result.google_review_url);
      recuperacao.push(result.recuperacao_whatsapp);
      assert.equal('destino' in result, false, 'sem destino por nota');
    }
    assert.deepEqual(urls, [GOOGLE_URL, GOOGLE_URL, GOOGLE_URL, GOOGLE_URL, GOOGLE_URL]);
    assert.deepEqual(recuperacao, [true, true, true, false, false]);
  });
});
