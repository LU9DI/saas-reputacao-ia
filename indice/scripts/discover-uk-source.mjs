#!/usr/bin/env node
// Descoberta read-only da estrutura UK Business Counts (ONS/Nomis).
// Não baixa microdados, não escreve em data-uk/ e não publica nada.
// Uso: node scripts/discover-uk-source.mjs
const OVERVIEW_PATH = '/api/v01/dataset/IDBRLU.overview.json?select=DatasetInfo,Dimensions,Codes,DimensionMetadata,DateMetadata,DatasetMetadata,Coverage,Units,ContentTypes,Contact';
const STRUCTURE_PATH = '/api/v01/dataset/IDBRLU/def.sdmx.json';
const API_HOSTS = ['https://www.nomisweb.co.uk', 'https://nmweb.dur.ac.uk'];

const exigir = (condicao, mensagem) => {
  if (!condicao) throw new Error(mensagem);
};


export function localizarKeyFamily(payload, datasetId = 'IDBRLU') {
  const visitados = new Set();
  function visitar(value) {
    if (!value || typeof value !== 'object' || visitados.has(value)) return null;
    visitados.add(value);
    if (!Array.isArray(value)) {
      const id = value.id ?? value.Id ?? value['@id'] ?? value['structure:id'];
      if (id === datasetId) return value;
    }
    for (const child of Array.isArray(value) ? value : Object.values(value)) {
      const found = visitar(child);
      if (found) return found;
    }
    return null;
  }
  return visitar(payload);
}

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

async function obterJson(url) {
  const response = await fetch(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(30_000),
  });
  const contentType = response.headers.get('content-type') ?? 'ausente';
  const body = await response.text();
  let payload;
  try {
    payload = JSON.parse(body);
  } catch {
    const preview = body.replace(/\\s+/g, ' ').slice(0, 180);
    return { ok: false, status: response.status, contentType, preview };
  }
  if (!response.ok) throw new Error(`Nomis respondeu HTTP ${response.status}`);
  return { ok: true, payload, status: response.status, contentType };
}

async function main() {
  const failures = [];
  for (const host of API_HOSTS) {
    const overviewUrl = host + OVERVIEW_PATH;
    const overview = await obterJson(overviewUrl);
    if (overview.ok) {
      const report = resumirEstrutura(overview.payload);
      console.log(JSON.stringify({ source: 'Nomis dataset overview', url: overviewUrl, ...report }, null, 2));
      console.log('\\n[uk-source] descoberta concluída; nenhuma ingestão/publicação foi executada.');
      return;
    }
    failures.push({ url: overviewUrl, ...overview });

    const structureUrl = host + STRUCTURE_PATH;
    const structure = await obterJson(structureUrl);
    if (structure.ok) {
      const keyFamily = localizarKeyFamily(structure.payload);
      exigir(keyFamily, 'definição SDMX JSON não contém KeyFamily com id IDBRLU; não inferir dimensões');
      console.log(JSON.stringify({
        source: 'Nomis SDMX dataset definition',
        url: structureUrl,
        datasetId: 'IDBRLU',
        overviewFallback: failures.at(-1),
        keyFamily,
      }, null, 2));
      console.log('\\n[uk-source] definição SDMX obtida; inspeção de dimensões/codelists ainda necessária; nenhuma ingestão/publicação foi executada.');
      return;
    }
    failures.push({ url: structureUrl, ...structure });
  }
  const summary = failures.map((item) =>
    `${item.url} => HTTP ${item.status}, ${item.contentType}: ${item.preview ?? 'resposta não JSON'}`
  ).join(' | ');
  throw new Error(`nenhum endpoint Nomis retornou JSON. Respostas: ${summary}`);
}

if (process.argv[1]?.endsWith('discover-uk-source.mjs')) {
  main().catch((error) => {
    console.error(`[uk-source] BLOCKED: ${error.message}`);
    process.exitCode = 1;
  });
}
