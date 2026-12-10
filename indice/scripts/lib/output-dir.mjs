import { lstatSync, readdirSync, realpathSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const UF_BR = new Set([
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT',
  'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
]);

const DADOS = {
  br: {
    rotulo: 'Brasil',
    arquivos: new Set(['stats', 'municipios.json', 'subclasses.json', 'meta.json', 'lastmod.json']),
    statNomes: UF_BR,
    statRotulo: 'UF.json (sigla de estado brasileira em maiúsculas)',
  },
  us: {
    rotulo: 'EUA',
    arquivos: new Set(['stats', 'meta.json', 'counties.json']),
    stat: /^[A-Z]{2}\.json$/,
    statRotulo: 'AA.json (sigla de estado em maiúsculas)',
  },
  uk: {
    rotulo: 'Reino Unido',
    arquivos: new Set(['stats', 'meta.json', 'authorities.json']),
    stat: /^[a-z-]+\.json$/,
    statRotulo: 'nação.json (minúsculas e hífen)',
  },
  // Países genéricos: um único meta.json (stats embutido), sem stats/.
  fr: { rotulo: 'França', arquivos: new Set(['meta.json']), semStats: true },
  ie: { rotulo: 'Irlanda', arquivos: new Set(['meta.json']), semStats: true },
  sg: { rotulo: 'Singapura', arquivos: new Set(['meta.json']), semStats: true },
};
const GSC = new Set(['RESUMO.txt']);
const GSC_URL = /^urls-us-\d{3}\.txt$/;
const SITEMAP_INDEX = 'sitemap-index.xml';
const SITEMAP_SHARD = /^sitemap-(?:(br|us|uk|fr|ie|sg)-)?(0|[1-9]\d*)\.xml$/;

const comum = (st) => st.isFile() && !st.isSymbolicLink();

function validarStats(dir, cfg, destino) {
  const entradas = readdirSync(dir);
  if (!entradas.length) throw new Error(`--out contém stats/ vazio; recusando apagar ${destino}`);
  for (const entrada of entradas) {
    const completo = path.join(dir, entrada);
    const st = lstatSync(completo);
    if (st.isSymbolicLink()) throw new Error(`--out contém link simbólico em stats/ (${entrada}); recusando apagar ${destino}`);
    if (!st.isFile()) throw new Error(`--out contém entrada não regular em stats/ (${entrada}); recusando apagar ${destino}`);
    const permitido = cfg.statNomes
      ? entrada.endsWith('.json') && cfg.statNomes.has(entrada.slice(0, -5))
      : cfg.stat.test(entrada);
    if (!permitido) throw new Error(`--out contém arquivo desconhecido em stats/ (${entrada}; esperado ${cfg.statRotulo}); recusando apagar ${destino}`);
  }
}

function validarDados(dir, cfg, destino) {
  const entradas = readdirSync(dir);
  if (!entradas.length) throw new Error(`--out existente está vazio; estrutura não reconhecida; recusando apagar ${destino}`);
  let temStats = false;
  for (const entrada of entradas) {
    const completo = path.join(dir, entrada);
    const st = lstatSync(completo);
    if (st.isSymbolicLink()) throw new Error(`--out contém link simbólico (${entrada}); recusando apagar ${destino}`);
    if (entrada === 'stats') {
      if (!st.isDirectory()) throw new Error(`--out contém stats que não é diretório comum; recusando apagar ${destino}`);
      validarStats(completo, cfg, destino);
      temStats = true;
      continue;
    }
    if (!cfg.arquivos.has(entrada)) throw new Error(`--out contém arquivo não gerado por este script (${entrada}); recusando apagar ${destino}`);
    if (!comum(st)) throw new Error(`--out contém ${entrada} que não é arquivo regular; recusando apagar ${destino}`);
  }
  if (!temStats && !cfg.semStats) throw new Error(`--out sem stats/ reconhecível; recusando apagar ${destino}`);
}

function validarSitemaps(dir, destino) {
  const entradas = readdirSync(dir);
  if (!entradas.length) throw new Error(`--out existente está vazio; estrutura de sitemap não reconhecida; recusando apagar ${destino}`);
  let temIndice = false;
  const idsPorPais = new Map();
  for (const entrada of entradas) {
    const completo = path.join(dir, entrada);
    const st = lstatSync(completo);
    if (st.isSymbolicLink()) throw new Error(`--out contém link simbólico em artefato de sitemap (${entrada}); recusando apagar ${destino}`);
    if (!comum(st)) throw new Error(`--out contém entrada não regular em artefato de sitemap (${entrada}); recusando apagar ${destino}`);
    if (entrada === SITEMAP_INDEX) {
      temIndice = true;
      continue;
    }
    const shard = SITEMAP_SHARD.exec(entrada);
    if (!shard) throw new Error(`--out contém arquivo desconhecido em artefato de sitemap (${entrada}; esperado ${SITEMAP_INDEX} ou sitemap-(br|us|uk|fr|ie|sg)-N.xml); recusando apagar ${destino}`);
    const pais = shard[1] ?? 'legado';
    if (!idsPorPais.has(pais)) idsPorPais.set(pais, []);
    idsPorPais.get(pais).push(Number(shard[2]));
  }
  if (!temIndice) throw new Error(`--out sem ${SITEMAP_INDEX}; estrutura de sitemap não reconhecida; recusando apagar ${destino}`);
  if (!idsPorPais.size) throw new Error(`--out sem shards de sitemap; recusando apagar ${destino}`);
  for (const [pais, ids] of idsPorPais) {
    ids.sort((a, b) => a - b);
    for (let i = 0; i < ids.length; i += 1) {
      if (ids[i] !== i) throw new Error(`--out com numeração de shard não contínua em ${pais} (esperado ${i}, encontrado ${ids[i]}); recusando apagar ${destino}`);
    }
  }
}

function validarGsc(dir, destino) {
  const entradas = readdirSync(dir);
  if (!entradas.length) throw new Error(`--out existente está vazio; estrutura não reconhecida; recusando apagar ${destino}`);
  for (const entrada of entradas) {
    const completo = path.join(dir, entrada);
    const st = lstatSync(completo);
    if (st.isSymbolicLink()) throw new Error(`--out contém link simbólico (${entrada}); recusando apagar ${destino}`);
    const permitido = GSC.has(entrada) || GSC_URL.test(entrada);
    if (!permitido) throw new Error(`--out contém arquivo não gerado por este script (${entrada}); recusando apagar ${destino}`);
    if (!comum(st)) throw new Error(`--out contém ${entrada} que não é arquivo regular; recusando apagar ${destino}`);
  }
}

/**
 * Valida um diretório de saída antes de qualquer remoção recursiva.
 * Só aceita nomes gerados pelos scripts, dentro do repositório ou do diretório temporário.
 * Para dados, exige o conjunto (br|us|uk|fr|ie|sg) e confere recursivamente stats/: diretório comum,
 * arquivos regulares com o padrão do conjunto, sem links simbólicos nem entradas alheias.
 * Para sitemaps, o diretório existente só pode conter sitemap-index.xml e shards contíguos.
 * A validação e a remoção são operações separadas; um concorrente com permissão no mesmo
 * diretório ainda pode substituir entradas entre elas (TOCTOU).
 * @param {string} alvo caminho de saída
 * @param {string} raiz raiz do projeto (indice/)
 * @param {'dados'|'gsc'|'sitemaps'} tipo
 * @param {'br'|'us'|'uk'|'fr'|'ie'|'sg'} [conjunto] obrigatório quando tipo === 'dados'
 * @returns {string} caminho absoluto e resolvido
 */
export function validarDestino(alvo, raiz, tipo, conjunto) {
  const abs = path.resolve(alvo);
  const nome = path.basename(abs);
  const pai = realpathSync(path.dirname(abs));
  const efetivo = path.join(pai, nome);
  const repo = realpathSync(raiz);
  const tmp = realpathSync(os.tmpdir());
  const dentro = (base) => efetivo === base || efetivo.startsWith(base + path.sep);
  if (!dentro(repo) && !dentro(tmp)) throw new Error(`--out fora do repositório ou do temporário: ${efetivo}`);
  if (efetivo === repo || efetivo === tmp || efetivo === path.parse(efetivo).root) throw new Error(`--out não pode ser a raiz: ${efetivo}`);

  if (tipo !== 'dados' && tipo !== 'gsc' && tipo !== 'sitemaps') throw new Error(`tipo de destino desconhecido: ${tipo}`);
  const cfg = tipo === 'dados' ? DADOS[conjunto] : null;
  if (tipo === 'dados' && !cfg) throw new Error(`conjunto de dados desconhecido: ${conjunto ?? '(ausente)'}; use br, us, uk, fr, ie ou sg`);
  if (tipo === 'dados' && !/^data(?:-[a-z0-9][a-z0-9-]*)?$/i.test(nome)) {
    throw new Error(`nome de --out não permitido para dados: ${nome}`);
  }
  if (tipo === 'gsc' && !/^(\.gsc-export|gsc-export)$/.test(nome)) {
    throw new Error(`nome de --out não permitido para gsc: ${nome}`);
  }

  let st;
  try {
    st = lstatSync(efetivo);
  } catch (e) {
    if (e?.code === 'ENOENT') return efetivo;
    throw e;
  }
  if (st.isSymbolicLink() || !st.isDirectory()) throw new Error(`--out existente não é um diretório comum: ${efetivo}`);

  if (tipo === 'dados') validarDados(efetivo, cfg, efetivo);
  else if (tipo === 'gsc') validarGsc(efetivo, efetivo);
  else validarSitemaps(efetivo, efetivo);
  return efetivo;
}
