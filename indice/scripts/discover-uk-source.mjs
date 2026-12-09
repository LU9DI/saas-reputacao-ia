#!/usr/bin/env node
// Descoberta read-only da estrutura UK Business Counts (ONS/Nomis).
// Não baixa microdados, não escreve em data-uk/ e não publica nada.
// Uso: node scripts/discover-uk-source.mjs
const ENDPOINT = 'https://www.nomisweb.co.uk/api/v01/dataset/IDBRLU.overview.json?select=DatasetInfo,Dimensions,Codes,DimensionMetadata,DateMetadata,DatasetMetadata,Coverage,Units,ContentTypes,Contact';

const exigir = (condicao, mensagem) => {
  if (!condicao) throw new Error(mensagem);
};

export function resumirEstrutura(payload) {
  exigir(payload && typeof payload === 'object', 'resposta Nomis não é um objeto JSON');
  const root = payload.NOMIS ?? payload.nomis ?? payload;
  const info = root.DatasetInfo ?? root.datasetInfo ?? root;
  const dims = root.Dimensions ?? root.dimensions;
  exigir(dims, 'metadados não contêm Dimensions; não assumir nomes/códigos de dimensões');
  const dimensionList = Array.isArray(dims) ? dims : Object.entries(dims).map(([id, value]) => ({ id, ...value }));
  exigir(dimensionList.length > 0, 'lista de dimensões vazia');
  const dimensions = dimensionList.map((d) => {
    exigir(d && typeof d === 'object', 'dimensão inválida; esperado objeto');
    const id = d.id ?? d.Id ?? d.identifier ?? d.Identifier ?? null;
    const name = d.name ?? d.Name ?? d.concept ?? d.Concept ?? null;
    exigir(typeof id === 'string' && id.trim(), 'dimensão sem identificador; descoberta bloqueada');
    exigir(typeof name === 'string' && name.trim(), `dimensão ${id} sem nome/conceito; descoberta bloqueada`);
    return { id, name, codeList: d.codelist ?? d.CodeList ?? d.codeList ?? null };
  });
  return {
    dataset: {
      id: info.id ?? info.Id ?? 'IDBRLU',
      name: info.name ?? info.Name ?? info.description ?? info.Description ?? 'UK Business Counts - local units',
      source: 'Office for National Statistics / Inter-Departmental Business Register',
    },
    dimensions,
    dateMetadata: root.DateMetadata ?? root.dateMetadata ?? null,
    datasetMetadata: root.DatasetMetadata ?? root.datasetMetadata ?? null,
    dimensionMetadata: root.DimensionMetadata ?? root.dimensionMetadata ?? null,
    codes: root.Codes ?? root.codes ?? null,
    coverage: root.Coverage ?? root.coverage ?? null,
    units: root.Units ?? root.units ?? null,
    contentTypes: root.ContentTypes ?? root.contentTypes ?? null,
    contact: root.Contact ?? root.contact ?? null,
  };
}

async function main() {
  const response = await fetch(ENDPOINT, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
  const contentType = response.headers.get('content-type') ?? 'ausente';
  const body = await response.text();
  let payload;
  try {
    payload = JSON.parse(body);
  } catch {
    const preview = body.replace(/\\s+/g, ' ').slice(0, 180);
    throw new Error(`resposta não-JSON do Nomis (HTTP ${response.status}, content-type: ${contentType}): ${preview}`);
  }
  if (!response.ok) throw new Error(`Nomis respondeu HTTP ${response.status}`);
  const report = resumirEstrutura(payload);
  const serializado = JSON.stringify(report, null, 2);
  if (report.dimensions.some((d) => !d.id || !d.name)) {
    console.error(serializado);
    throw new Error('dimensão sem identificador/nome; descoberta requer inspeção manual');
  }
  console.log(serializado);
  console.log('\n[uk-source] descoberta concluída; nenhuma ingestão/publicação foi executada.');
}

if (process.argv[1]?.endsWith('discover-uk-source.mjs')) {
  main().catch((error) => {
    console.error(`[uk-source] BLOCKED: ${error.message}`);
    process.exitCode = 1;
  });
}
