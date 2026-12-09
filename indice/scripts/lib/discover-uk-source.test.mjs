import assert from 'node:assert/strict';
import test from 'node:test';
import { localizarKeyFamily, resumirEstrutura } from '../discover-uk-source.mjs';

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
      Units: { unit: 'local units' },
      ContentTypes: { industry: 'SIC 2007' },
      Codes: { INDUSTRY: ['01110'] },
      DatasetMetadata: { reference: 'March 2026' },
      DimensionMetadata: { INDUSTRY: { version: 'SIC 2007' } },
    },
  });
  assert.equal(r.dataset.id, 'IDBRLU');
  assert.equal(r.dimensions.length, 2);
  assert.equal(r.dimensions[1].id, 'INDUSTRY');
  assert.equal(r.dimensions[1].codeList, 'CL_SIC');
  assert.deepEqual(r.units, { unit: 'local units' });
  assert.deepEqual(r.contentTypes, { industry: 'SIC 2007' });
  assert.deepEqual(r.codes, { INDUSTRY: ['01110'] });
  assert.deepEqual(r.datasetMetadata, { reference: 'March 2026' });
  assert.deepEqual(r.dimensionMetadata, { INDUSTRY: { version: 'SIC 2007' } });
});

test('falha fechada quando Nomis não informa dimensões', () => {
  assert.throws(() => resumirEstrutura({ NOMIS: { DatasetInfo: { id: 'IDBRLU' } } }), /Dimensions/);
});

test('falha fechada quando uma dimensão não tem identificador ou nome', () => {
  assert.throws(
    () => resumirEstrutura({ NOMIS: { Dimensions: [{ id: 'GEOGRAPHY' }] } }),
    /sem nome\/conceito/,
  );
  assert.throws(
    () => resumirEstrutura({ NOMIS: { Dimensions: [{ name: 'Geography' }] } }),
    /sem identificador/,
  );
});


test('localiza somente a KeyFamily do dataset solicitado no documento SDMX', () => {
  const payload = {
    structure: {
      KeyFamilies: {
        KeyFamily: [
          { id: 'OTHER', Name: 'Other dataset' },
          { id: 'IDBRLU', Name: 'UK Business Counts', Components: { Dimension: [] } },
        ],
      },
    },
  };
  assert.equal(localizarKeyFamily(payload).id, 'IDBRLU');
  assert.equal(localizarKeyFamily(payload, 'MISSING'), null);
});
