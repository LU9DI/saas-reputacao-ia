import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const indice = path.resolve(import.meta.dirname, '..', '..');
const script = path.join(indice, 'scripts', 'export-urls-gsc.mjs');

test('exporta caminhos UK, subtrai baseline e usa nome de bloco correto', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'filtraai-gsc-uk-'));
  try {
    const dados = path.join(tmp, 'fixture-uk');
    const saida = path.join(tmp, 'gsc-export');
    mkdirSync(path.join(dados, 'stats'), { recursive: true });
    writeFileSync(path.join(dados, 'meta.json'), JSON.stringify({
      minimoParaIndexar: 10,
      segmentos: [{ slug: 'restaurants', nome: 'Restaurants', curto: 'restaurants', sic: ['56101'] }],
    }));
    writeFileSync(path.join(dados, 'authorities.json'), JSON.stringify([
      { nation: 'england', slug: 'test-authority', nome: 'Test Authority' },
    ]));
    writeFileSync(path.join(dados, 'stats', 'england.json'), JSON.stringify({
      'test-authority': { restaurants: { e: 10 } },
    }));

    const r = spawnSync(process.execPath, [
      script,
      '--base=uk',
      '--dados=' + dados,
      '--out=' + saida,
      '--baseline=HEAD',
    ], { cwd: indice, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const resumo = readFileSync(path.join(saida, 'RESUMO.txt'), 'utf8');
    assert.match(resumo, /URLs do Reino Unido no total \(dados atuais\): 5/);
    assert.match(resumo, /Excluídas por já existirem em HEAD: 3/);
    assert.match(resumo, /URLs exportadas \(únicas\): 2/);
    const bloco = readFileSync(path.join(saida, 'urls-uk-001.txt'), 'utf8');
    assert.match(bloco, /https:\/\/filtraai\.com\/indice\/uk\/england\/test-authority\/restaurants/);
    assert.equal(bloco.trim().split('\n').length, 2);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
