import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

const RELEASE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{2,79}$/;
const HEX_SHA256 = /^[a-f0-9]{64}$/;

export function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

export function validateReleaseFiles(releaseId, files) {
  if (!RELEASE_ID.test(releaseId)) throw new Error("release_id inválido");
  const manifestText = files.get(`releases/${releaseId}/manifest.json`);
  if (typeof manifestText !== "string") throw new Error("manifest.json ausente");
  const manifest = JSON.parse(manifestText);
  if (manifest.schema_version !== 1 || manifest.release_id !== releaseId) {
    throw new Error("manifesto incompatível com release_id/schema_version");
  }
  if (!Number.isSafeInteger(manifest.shard_count) || manifest.shard_count < 1) {
    throw new Error("shard_count inválido");
  }
  const expectedIndex = `releases/${releaseId}/sitemap-index.xml`;
  if (manifest.index_key !== expectedIndex) throw new Error("index_key inválida");
  if (!Number.isSafeInteger(manifest.total_urls) || manifest.total_urls < 1) throw new Error("total_urls inválido");
  if (!Array.isArray(manifest.objects)) throw new Error("objects inválido");
  if (Buffer.byteLength(manifestText) > 25 * 1024 * 1024) throw new Error("manifesto excede limite de 25 MiB do KV");

  const expectedKeys = new Set([expectedIndex]);
  for (let i = 0; i < manifest.shard_count; i += 1) {
    expectedKeys.add(`releases/${releaseId}/sitemap/${i}.xml`);
  }
  if (manifest.objects.length !== expectedKeys.size) {
    throw new Error("quantidade de objetos no manifesto não corresponde ao índice/shards");
  }

  const seen = new Set();
  for (const object of manifest.objects) {
    if (!object || typeof object.key !== "string" || !expectedKeys.has(object.key) || seen.has(object.key)) {
      throw new Error("manifesto contém chave inesperada ou duplicada");
    }
    if (!HEX_SHA256.test(object.sha256) || !Number.isSafeInteger(object.bytes) || object.bytes < 1) {
      throw new Error(`metadados inválidos para ${object.key}`);
    }
    const value = files.get(object.key);
    if (typeof value !== "string" || !value.startsWith("<?xml")) {
      throw new Error(`XML ausente/inválido: ${object.key}`);
    }
    const bytes = Buffer.byteLength(value);
    if (bytes > 25 * 1024 * 1024) throw new Error(`objeto excede limite de 25 MiB do KV: ${object.key}`);
    if (bytes !== object.bytes || sha256(Buffer.from(value, "utf8")) !== object.sha256) {
      throw new Error(`hash/tamanho divergente: ${object.key}`);
    }
    seen.add(object.key);
  }
  for (const key of expectedKeys) if (!seen.has(key)) throw new Error(`objeto ausente no manifesto: ${key}`);
  const index = files.get(expectedIndex);
  if (!index.includes("<sitemapindex") || !index.includes("</sitemapindex>")) throw new Error("XML de índice inválido");
  if ((index.match(/<sitemap>/g) ?? []).length !== manifest.shard_count) {
    throw new Error("quantidade de entradas do índice não corresponde a shard_count");
  }
  let totalUrls = 0;
  for (let i = 0; i < manifest.shard_count; i += 1) {
    const url = `https://filtraai.com/indice/releases/${releaseId}/sitemap/${i}.xml`;
    if (!index.includes(url)) throw new Error(`índice não aponta para o shard versionado ${i}`);
    const shard = files.get(`releases/${releaseId}/sitemap/${i}.xml`);
    if (!shard.includes("<urlset") || !shard.includes("</urlset>")) throw new Error(`XML de shard inválido: ${i}`);
    totalUrls += (shard.match(/<url>/g) ?? []).length;
  }
  if (totalUrls !== manifest.total_urls) throw new Error("total_urls não corresponde ao conteúdo dos shards");
  return { manifest, manifestText, indexKey: expectedIndex, objectKeys: [...expectedKeys] };
}

export function createReleasePointer(releaseId, previousReleaseId) {
  if (!RELEASE_ID.test(releaseId)) throw new Error("release_id inválido");
  if (previousReleaseId !== null && !RELEASE_ID.test(previousReleaseId)) {
    throw new Error("previous_release_id inválido");
  }
  if (previousReleaseId === releaseId) throw new Error("release ativa e anterior não podem ser iguais");
  return {
    schema_version: 1,
    active_release_id: releaseId,
    previous_release_id: previousReleaseId,
  };
}

export async function loadReleaseFiles(releaseId, artifactRoot) {
  if (typeof releaseId !== "string" || !RELEASE_ID.test(releaseId)) throw new Error("release_id inválido");
  const dir = path.join(artifactRoot, "releases", releaseId);
  const manifestText = await readFile(path.join(dir, "manifest.json"), "utf8");
  const manifest = JSON.parse(manifestText);
  const files = new Map([[ `releases/${releaseId}/manifest.json`, manifestText ]]);
  for (const object of manifest.objects ?? []) {
    const prefix = `releases/${releaseId}/`;
    if (typeof object.key !== "string" || !object.key.startsWith(prefix)) {
      throw new Error(`chave fora da release: ${object.key}`);
    }
    const relative = object.key.slice(prefix.length);
    if (!relative || relative.startsWith("/") || relative.startsWith("\\") ||
        path.isAbsolute(relative) || relative.includes("\\") ||
        relative.split(/[\\/]/).includes("..")) {
      throw new Error(`caminho de artefato inválido: ${object.key}`);
    }
    files.set(object.key, await readFile(path.join(dir, relative), "utf8"));
  }
  return files;
}

function apiUrl(accountId, namespaceId, key) {
  return `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${namespaceId}/values/${encodeURIComponent(key)}`;
}

async function cfRequest(fetchImpl, url, token, init = {}) {
  const response = await fetchImpl(url, {
    ...init,
    headers: { authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
  });
  return response;
}

async function getValue(fetchImpl, accountId, namespaceId, token, key) {
  const response = await cfRequest(fetchImpl, apiUrl(accountId, namespaceId, key), token);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Cloudflare GET ${key}: HTTP ${response.status} ${(await response.text()).slice(0, 500)}`);
  return response.text();
}

async function putValue(fetchImpl, accountId, namespaceId, token, key, value, contentType = "application/xml; charset=utf-8") {
  const response = await cfRequest(fetchImpl, apiUrl(accountId, namespaceId, key), token, {
    method: "PUT",
    headers: { "content-type": contentType },
    body: value,
  });
  const body = await response.text();
  let payload;
  try { payload = JSON.parse(body); } catch { throw new Error(`Cloudflare PUT ${key}: resposta JSON inválida (HTTP ${response.status})`); }
  if (!response.ok || payload.success !== true || (Array.isArray(payload.errors) && payload.errors.length)) {
    throw new Error(`Cloudflare PUT ${key}: HTTP ${response.status}; ${JSON.stringify(payload).slice(0, 800)}`);
  }
}

async function putBulk(fetchImpl, accountId, namespaceId, token, entries) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${namespaceId}/bulk`;
  const response = await cfRequest(fetchImpl, url, token, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(entries.map(({ key, value }) => ({ key, value }))),
  });
  let payload;
  try { payload = await response.json(); } catch { throw new Error("Cloudflare bulk retornou JSON inválido"); }
  const unsuccessful = [
    ...(Array.isArray(payload.result?.unsuccessful_keys) ? payload.result.unsuccessful_keys : []),
    ...(Array.isArray(payload.unsuccessful_keys) ? payload.unsuccessful_keys : []),
  ];
  const successfulCount = payload.result?.successful_key_count;
  if (!response.ok || payload.success !== true || unsuccessful.length ||
      successfulCount !== entries.length ||
      (Array.isArray(payload.errors) && payload.errors.length)) {
    throw new Error(`Cloudflare bulk incompleto: HTTP ${response.status}; ${JSON.stringify(payload).slice(0, 1200)}`);
  }
}

export async function publishRelease({
  releaseId,
  files,
  accountId,
  namespaceId,
  token,
  fetchImpl = fetch,
  expectedActiveReleaseId = null,
  expectEmpty = false,
  dryRun = true,
}) {
  const validated = validateReleaseFiles(releaseId, files);
  if (dryRun) {
    return { published: false, dryRun: true, releaseId, objectCount: validated.objectKeys.length, shardCount: validated.manifest.shard_count };
  }
  if (!accountId || !namespaceId || !token) throw new Error("Credenciais Cloudflare incompletas");
  if (expectEmpty === (expectedActiveReleaseId !== null)) {
    throw new Error("informe exatamente um: expectEmpty=true ou expectedActiveReleaseId");
  }

  const pointerKey = "sitemap-active.json";
  const currentPointerText = await getValue(fetchImpl, accountId, namespaceId, token, pointerKey);
  const pointerExists = currentPointerText !== null;
  let currentPointer = null;
  if (pointerExists) {
    try { currentPointer = JSON.parse(currentPointerText); } catch { throw new Error("ponteiro atual inválido; abortando sem sobrescrever"); }
    if (!currentPointer || currentPointer.schema_version !== 1 ||
        typeof currentPointer.active_release_id !== "string" || !RELEASE_ID.test(currentPointer.active_release_id) ||
        !(currentPointer.previous_release_id === null ||
          (typeof currentPointer.previous_release_id === "string" &&
           RELEASE_ID.test(currentPointer.previous_release_id) &&
           currentPointer.previous_release_id !== currentPointer.active_release_id))) {
      throw new Error("ponteiro atual tem schema ou IDs inválidos; abortando sem sobrescrever");
    }
  }
  if (expectEmpty && pointerExists) throw new Error("ponteiro já existe; expected empty não confere");
  if (expectedActiveReleaseId !== null && currentPointer?.active_release_id !== expectedActiveReleaseId) {
    throw new Error("active_release_id mudou desde a revisão; abortando para evitar sobrescrever release concorrente");
  }

  // Uma release é imutável. Não reutilizar IDs nem tentar completar uma escrita parcial.
  for (const key of validated.objectKeys) {
    if (await getValue(fetchImpl, accountId, namespaceId, token, key) !== null) {
      throw new Error(`chave de release já existe: ${key}; escolha outro release_id`);
    }
  }
  const manifestKey = `releases/${releaseId}/manifest.json`;
  if (await getValue(fetchImpl, accountId, namespaceId, token, manifestKey) !== null) {
    throw new Error("manifest da release já existe; escolha outro release_id");
  }

  const previousReleaseId = currentPointer?.active_release_id ?? null;
  const nextPointer = createReleasePointer(releaseId, previousReleaseId);
  const shards = validated.objectKeys
    .filter((key) => key.includes("/sitemap/"))
    .map((key) => ({ key, value: files.get(key) }));

  // Fase 1: gravar shards, em lotes e sem índice/ponteiro.
  let batch = [];
  const maxBulkBodyBytes = 90 * 1024 * 1024; // margem abaixo do limite documentado de 100 MB
  for (const shard of shards) {
    const candidate = [...batch, shard];
    const candidateBody = JSON.stringify(candidate.map(({ key, value }) => ({ key, value })));
    if (batch.length && (batch.length >= 1000 || Buffer.byteLength(candidateBody) > maxBulkBodyBytes)) {
      await putBulk(fetchImpl, accountId, namespaceId, token, batch);
      batch = [shard];
      const singleBody = JSON.stringify([{ key: shard.key, value: shard.value }]);
      if (Buffer.byteLength(singleBody) > maxBulkBodyBytes) {
        throw new Error(`objeto excede limite seguro de lote: ${shard.key}`);
      }
    } else {
      batch = candidate;
    }
  }
  if (batch.length) await putBulk(fetchImpl, accountId, namespaceId, token, batch);
  // Ler cada shard de volta pela API e conferir o digest. Isso confirma a escrita
  // no endpoint KV, mas não garante propagação simultânea em todos os PoPs.
  for (const { key } of shards) {
    const remote = await getValue(fetchImpl, accountId, namespaceId, token, key);
    const expected = files.get(key);
    if (remote === null || Buffer.byteLength(remote) !== Buffer.byteLength(expected) || sha256(Buffer.from(remote, "utf8")) !== sha256(Buffer.from(expected, "utf8"))) {
      throw new Error(`verificação pós-escrita falhou: ${key}; ponteiro não será ativado`);
    }
  }

  // Fase 2: gravar índice e manifesto só após todos os shards passarem.
  const index = files.get(validated.indexKey);
  await putValue(fetchImpl, accountId, namespaceId, token, validated.indexKey, index);
  const manifestText = files.get(manifestKey);
  await putValue(fetchImpl, accountId, namespaceId, token, manifestKey, manifestText, "application/json; charset=utf-8");

  // Verificar manifesto e índice antes de alterar o ponteiro canônico.
  const remoteManifest = await getValue(fetchImpl, accountId, namespaceId, token, manifestKey);
  if (remoteManifest !== manifestText) throw new Error("manifesto remoto divergente; ponteiro não será ativado");
  const remoteIndex = await getValue(fetchImpl, accountId, namespaceId, token, validated.indexKey);
  if (remoteIndex === null || sha256(Buffer.from(remoteIndex, "utf8")) !== sha256(Buffer.from(index, "utf8"))) {
    throw new Error("índice remoto divergente; ponteiro não será ativado");
  }

  // Fase 3: ponteiro é a última escrita. KV não oferece compare-and-swap nem transação.
  await putValue(fetchImpl, accountId, namespaceId, token, pointerKey, JSON.stringify(nextPointer), "application/json; charset=utf-8");
  return {
    published: true,
    releaseId,
    previousReleaseId,
    objectCount: validated.objectKeys.length + 1,
    shardCount: validated.manifest.shard_count,
    pointer: nextPointer,
    warning: "KV é eventualmente consistente: a leitura de verificação não prova propagação global; shards versionados podem retornar 503 temporário até propagarem.",
  };
}
