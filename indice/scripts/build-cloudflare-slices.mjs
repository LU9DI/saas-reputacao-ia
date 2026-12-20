// Gera as fatias do export estático para Workers Static Assets (Free).
//
// Uso:
//   INDICE_STATIC_EXPORT=1 npx next build   # gera out/
//   node scripts/build-cloudflare-slices.mjs
//
// Saída em .cloudflare-slices/<fatia>/ (assets) + wrangler.<fatia>.jsonc +
// manifest.json com contagens/tamanhos. Nada aqui publica: deploy é passo
// separado, com aprovação, via `wrangler deploy -c wrangler.<fatia>.jsonc`.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  arquivoPodado,
  MAX_ARQUIVOS_FATIA,
  empacotarFatias,
  headersDaFatia,
  rotasDaFatia,
  subdividirGrupos,
} from './lib/cloudflare-slices.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const origem = path.join(raiz, 'out');
const destino = path.join(raiz, '.cloudflare-slices');

if (!existsSync(origem)) {
  console.error('out/ não existe. Rode antes: INDICE_STATIC_EXPORT=1 npx next build');
  process.exit(1);
}

function* arquivos(dir, prefixo = '') {
  for (const entrada of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefixo ? `${prefixo}/${entrada.name}` : entrada.name;
    if (entrada.isDirectory()) yield* arquivos(path.join(dir, entrada.name), rel);
    else yield rel;
  }
}

// O export com basePath /indice gera out/indice/... (ou out/ com o conteúdo
// já sob a raiz, conforme a versão do Next). Normaliza para caminho de domínio.
// Descarta os .txt de RSC/prefetch do Next (4 por página, dobrariam os
// arquivos e estourariam o limite Free por fatia). Sem eles, a navegação
// interna cai para carregamento completo da página HTML — aceitável num
// índice de leitura. llms.txt/llms-full.txt são conteúdo, ficam.
const listaBruta = [...arquivos(origem)].filter(
  (f) => !f.endsWith('.txt') || f === 'llms.txt' || f === 'llms-full.txt',
);
const temPrefixo = listaBruta.some((f) => f.startsWith('indice/') || f === 'indice.html');
// Poda: asset de URL podada não é empacotado (410 é do hub/proxy).
const lista = listaBruta.filter((f) => !arquivoPodado(temPrefixo ? f : `indice/${f}`));
const normalizar = (f) => (temPrefixo ? f : `indice/${f}`);

let bytesTotal = 0;
const tamanhos = new Map(lista.map((arquivo) => {
  const bytes = statSync(path.join(origem, arquivo)).size;
  bytesTotal += bytes;
  return [arquivo, bytes];
}));
const grupos = subdividirGrupos(lista.map(normalizar), MAX_ARQUIVOS_FATIA - 2);
const porChave = new Map();
for (const [chave, normalizados] of grupos) {
  porChave.set(chave, normalizados.map((normalizado) => {
    const arquivo = temPrefixo ? normalizado : normalizado.replace(/^indice\//, '');
    return { arquivo, bytes: tamanhos.get(arquivo) };
  }));
}

const contagens = new Map([...porChave.entries()].map(([chave, itens]) => [chave, itens.length]));
const fatias = empacotarFatias(contagens, MAX_ARQUIVOS_FATIA - 2); // +_headers e 404.html na raiz da fatia

rmSync(destino, { recursive: true, force: true });
mkdirSync(destino, { recursive: true });

const manifest = {
  geradoEm: new Date().toISOString(),
  arquivosTotal: lista.length,
  bytesTotal,
  maxArquivosFatia: MAX_ARQUIVOS_FATIA,
  fatias: [],
};

for (const fatia of fatias) {
  const dirAssets = path.join(destino, fatia.nome);
  let bytes = 0;
  for (const chave of fatia.chaves) {
    for (const { arquivo, bytes: tamanho } of porChave.get(chave) ?? []) {
      const alvo = path.join(dirAssets, normalizar(arquivo));
      mkdirSync(path.dirname(alvo), { recursive: true });
      cpSync(path.join(origem, arquivo), alvo);
      bytes += tamanho;
    }
  }
  writeFileSync(path.join(dirAssets, '_headers'), headersDaFatia());
  // not_found_handling: 404-page procura /404.html na raiz dos assets.
  cpSync(path.join(origem, '404.html'), path.join(dirAssets, '404.html'));

  const config = {
    $schema: 'node_modules/wrangler/config-schema.json',
    name: `filtra-indice-${fatia.nome}`,
    compatibility_date: '2026-10-05',
    workers_dev: false,
    routes: rotasDaFatia(fatia).map((pattern) => ({ pattern, zone_name: 'filtraai.com' })),
    assets: {
      directory: `./${fatia.nome}`,
      html_handling: 'drop-trailing-slash',
      not_found_handling: '404-page',
    },
    observability: { enabled: true },
  };
  // Só o hub tem script (Worker fino); fatias geográficas são assets puros,
  // então requisição a página não invoca Worker nem conta no teto do Free.
  if (fatia.nome === 'hub') {
    config.main = '../cloudflare/indice-hub-worker.mjs';
    config.assets.binding = 'ASSETS';
    config.assets.run_worker_first = true;
  }
  writeFileSync(
    path.join(destino, `wrangler.${fatia.nome}.jsonc`),
    `${JSON.stringify(config, null, 2)}\n`,
  );
  manifest.fatias.push({ nome: fatia.nome, chaves: fatia.chaves, arquivos: fatia.arquivos + 2, bytes });
  console.log(`${fatia.nome}: ${fatia.arquivos + 2} arquivos, ${(bytes / 1024 / 1024).toFixed(1)} MiB, chaves: ${fatia.chaves.join(' ')}`);
}

writeFileSync(path.join(destino, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`total: ${lista.length} arquivos, ${(bytesTotal / 1024 / 1024).toFixed(1)} MiB, ${fatias.length} fatias`);
