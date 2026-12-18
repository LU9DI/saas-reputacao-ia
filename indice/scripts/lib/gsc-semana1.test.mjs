import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
const page = fs.readFileSync(new URL('../../src/app/(br)/[uf]/[municipio]/[segmento]/page.tsx', import.meta.url), 'utf8');
const format = fs.readFileSync(new URL('../../src/lib/format.ts', import.meta.url), 'utf8');
test('plural evita 1 ativos/abertos', () => {
  assert.match(format, /x === 1 \? singular : pluralForma/);
  assert.match(page, /plural\(reg\.a, 'ativo', 'ativos'\)/);
  assert.doesNotMatch(page, /\$\{n\(reg\.a\)\} ativos/);
});
test('teste GSC só muda título/descrição, canonical intacto', () => {
  assert.match(page, /noTesteGsc\(caminho\)/);
  assert.match(page, /alternates: \{ canonical: url \}/);
  assert.doesNotMatch(page, /nota.*Google.*endereço|melhores avaliados/i);
});
