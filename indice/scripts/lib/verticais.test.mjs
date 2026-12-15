// Ponte Índice BR → verticais comerciais: só segmentos mapeados exibem o
// bloco, destinos são páginas comerciais reais e o hub de município não
// repete link quando dois segmentos caem na mesma vertical.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ATENDENTE_WHATSAPP,
  VERTICAIS_POR_SEGMENTO,
  verticalDoSegmento,
  verticaisDosSegmentos,
} from '../../src/lib/verticais.ts';

test('segmentos com vertical comercial estão mapeados', () => {
  assert.equal(verticalDoSegmento('restaurantes')?.destino, '/restaurantes');
  assert.equal(verticalDoSegmento('hoteis')?.destino, '/hoteis');
  assert.equal(verticalDoSegmento('clinicas')?.destino, '/clinicas');
  assert.equal(verticalDoSegmento('profissionais-de-saude')?.destino, '/clinicas');
  assert.equal(verticalDoSegmento('saloes-de-beleza')?.destino, ATENDENTE_WHATSAPP);
});

test('segmentos sem vertical não exibem bloco', () => {
  for (const slug of ['academias', 'farmacias', 'oficinas', 'supermercados', 'inexistente']) {
    assert.equal(verticalDoSegmento(slug), undefined, slug);
  }
});

test('destinos são caminhos comerciais absolutos, sem barra final', () => {
  for (const [slug, vertical] of Object.entries(VERTICAIS_POR_SEGMENTO)) {
    assert.match(vertical.destino, /^\/[a-z-]+$/, `${slug}: ${vertical.destino}`);
    assert.ok(vertical.rotulo.length > 0 && vertical.segmento.length > 0, slug);
  }
});

test('hub de município deduplica destinos e mantém a ordem', () => {
  const verticais = verticaisDosSegmentos([
    'clinicas',
    'profissionais-de-saude',
    'academias',
    'restaurantes',
  ]);
  assert.deepEqual(
    verticais.map((v) => v.destino),
    ['/clinicas', '/restaurantes'],
  );
  assert.deepEqual(verticaisDosSegmentos(['academias', 'oficinas']), []);
});
