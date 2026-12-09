import assert from 'node:assert/strict';
import test from 'node:test';
import { resumirEstrutura } from '../discover-uk-source.mjs';

test('normaliza dimensões Nomis sem inventar códigos', () => {
  const r = resumirEstrutura({
    NOMIS: {
      DatasetInfo: { id: 'IDBRLU', name: 'UK Business Counts - local units' },
      Dimensions: [
        { id: 'GEOGRAPHY', name: 'Geography', codelist: 'CL_GEO' },
        { id: 'INDUSTRY', name: 'Industry', codelist: 'CL_SIC' },
      ],
      DateMetadata: { latest: '2026' },
      Coverage: { geography: 'United Kingdom' },
    },
  });
  assert.equal(r.dataset.id, 'IDBRLU');
  assert.equal(r.dimensions.length, 2);
  assert.equal(r.dimensions[1].id, 'INDUSTRY');
  assert.equal(r.dimensions[1].codeList, 'CL_SIC');
});

test('falha fechada quando Nomis não informa dimensões', () => {
  assert.throws(() => resumirEstrutura({ NOMIS: { DatasetInfo: { id: 'IDBRLU' } } }), /Dimensions/);
});
