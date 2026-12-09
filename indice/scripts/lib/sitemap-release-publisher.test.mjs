import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  createReleasePointer,
  loadReleaseFiles,
  publishRelease,
  validateReleaseFiles,
} from "./sitemap-release-publisher.mjs";

function fixture(releaseId = "release-test") {
  const indexKey = `releases/${releaseId}/sitemap-index.xml`;
  const shardKey = `releases/${releaseId}/sitemap/0.xml`;
  const index = `<?xml version="1.0" encoding="UTF-8"?><sitemapindex><sitemap><loc>https://filtraai.com/indice/releases/${releaseId}/sitemap/0.xml</loc></sitemap></sitemapindex>`;
  const shard = '<?xml version="1.0" encoding="UTF-8"?><urlset><url><loc>https://filtraai.com/indice/go/goiania</loc></url></urlset>';
  const objects = [indexKey, shardKey].map((key) => {
    const value = key === indexKey ? index : shard;
    return { key, sha256: createHash("sha256").update(value).digest("hex"), bytes: Buffer.byteLength(value) };
  });
  const manifest = {
    schema_version: 1,
    release_id: releaseId,
    created_at: "2026-12-09",
    previous_release_id: null,
    index_key: indexKey,
    shard_count: 1,
    total_urls: 1,
    objects,
  };
  const files = new Map([
    [indexKey, index],
    [shardKey, shard],
    [`releases/${releaseId}/manifest.json`, JSON.stringify(manifest, null, 2) + "\n"],
  ]);
  return { files, indexKey, shardKey, manifestKey: `releases/${releaseId}/manifest.json`, index, shard, manifest };
}

function mockCloudflare({ pointer = null, pointerRaw = null, failBulk = false, failBulkCount = false, failShardRead = false, failPutKey = null } = {}) {
  const values = new Map();
  if (pointerRaw !== null) values.set("sitemap-active.json", pointerRaw);
  else if (pointer) values.set("sitemap-active.json", JSON.stringify(pointer));
  const calls = [];
  const fetchImpl = async (input, init = {}) => {
    const url = new URL(input);
    const prefix = "/storage/kv/namespaces/ns/";
    const key = decodeURIComponent(url.pathname.slice(url.pathname.indexOf(prefix) + prefix.length).replace(/^values\//, ""));
    calls.push({ method: init.method ?? "GET", key, rawPath: url.pathname, body: init.body });
    if (url.pathname.endsWith("/bulk")) {
      if (failBulk) return new Response(JSON.stringify({ success: false, result: { unsuccessful_keys: ["releases/release-test/sitemap/0.xml"] } }), { status: 200 });
      for (const entry of JSON.parse(init.body)) values.set(entry.key, entry.value);
      return new Response(JSON.stringify({
        success: true,
        result: {
          successful_key_count: failBulkCount ? 0 : JSON.parse(init.body).length,
          unsuccessful_keys: [],
        },
      }), { status: 200 });
    }
    if ((init.method ?? "GET") === "GET") {
      if (failShardRead && key.endsWith("/sitemap/0.xml")) return new Response("missing", { status: 404 });
      return values.has(key) ? new Response(values.get(key), { status: 200 }) : new Response("missing", { status: 404 });
    }
    if (key === failPutKey) {
      return new Response(JSON.stringify({ success: false, errors: [{ code: 1000, message: "simulated write failure" }] }), { status: 200 });
    }
    values.set(key, init.body);
    return new Response(JSON.stringify({ success: true, errors: [], messages: [], result: null }), { status: 200 });
  };
  return { fetchImpl, values, calls };
}

test("validates manifest keys, bytes, SHA-256 and versioned index references", () => {
  const f = fixture();
  assert.equal(validateReleaseFiles("release-test", f.files).manifest.shard_count, 1);
  const corrupted = new Map(f.files);
  corrupted.set(f.shardKey, f.shard + "tamper");
  assert.throws(() => validateReleaseFiles("release-test", corrupted), /hash\/tamanho/);
});

test("rejects a release manifest that omits one shard", () => {
  const f = fixture();
  const manifest = { ...f.manifest, objects: [f.manifest.objects[0]] };
  const broken = new Map(f.files);
  broken.set(f.manifestKey, JSON.stringify(manifest));
  assert.throws(() => validateReleaseFiles("release-test", broken), /quantidade de objetos/);
});

test("dry run validates the release without calling Cloudflare", async () => {
  const f = fixture();
  const result = await publishRelease({ releaseId: "release-test", files: f.files, dryRun: true });
  assert.equal(result.dryRun, true);
  assert.equal(result.objectCount, 2);
  assert.equal(result.shardCount, 1);
});

test("publishes shards, verifies them, writes index and manifest, then activates pointer last", async () => {
  const f = fixture();
  const mock = mockCloudflare({ pointer: { schema_version: 1, active_release_id: "release-old", previous_release_id: null } });
  const result = await publishRelease({
    releaseId: "release-test",
    files: f.files,
    accountId: "account",
    namespaceId: "ns",
    token: "test-token",
    fetchImpl: mock.fetchImpl,
    expectedActiveReleaseId: "release-old",
    dryRun: false,
  });
  assert.equal(result.published, true);
  assert.deepEqual(result.pointer, {
    schema_version: 1,
    active_release_id: "release-test",
    previous_release_id: "release-old",
  });
  const pointerWrite = mock.calls.findIndex((call) => call.key === "sitemap-active.json" && call.method === "PUT");
  const manifestWrite = mock.calls.findIndex((call) => call.key === f.manifestKey && call.method === "PUT");
  const indexWrite = mock.calls.findIndex((call) => call.key === f.indexKey && call.method === "PUT");
  const bulkWrite = mock.calls.findIndex((call) => call.key.endsWith("/bulk") || call.method === "PUT" && call.body?.startsWith("["));
  assert.ok(bulkWrite >= 0);
  assert.ok(indexWrite > bulkWrite);
  assert.ok(manifestWrite > indexWrite);
  assert.ok(pointerWrite > manifestWrite);
  assert.ok(mock.calls.some((call) => call.key === f.shardKey && call.rawPath.includes("releases%2Frelease-test%2Fsitemap%2F0.xml")));
});

test("does not activate when Cloudflare reports unsuccessful bulk keys", async () => {
  const f = fixture();
  const mock = mockCloudflare({ failBulk: true });
  await assert.rejects(() => publishRelease({
    releaseId: "release-test",
    files: f.files,
    accountId: "account",
    namespaceId: "ns",
    token: "test-token",
    fetchImpl: mock.fetchImpl,
    expectEmpty: true,
    dryRun: false,
  }), /bulk incompleto/);
  assert.equal(mock.calls.some((call) => call.key === "sitemap-active.json" && call.method === "PUT"), false);
});

test("does not activate when post-write shard verification fails", async () => {
  const f = fixture();
  const mock = mockCloudflare({ failShardRead: true });
  await assert.rejects(() => publishRelease({
    releaseId: "release-test",
    files: f.files,
    accountId: "account",
    namespaceId: "ns",
    token: "test-token",
    fetchImpl: mock.fetchImpl,
    expectEmpty: true,
    dryRun: false,
  }), /verificação pós-escrita falhou/);
  assert.equal(mock.calls.some((call) => call.key === "sitemap-active.json" && call.method === "PUT"), false);
});

test("aborts if active release changed after operator review", async () => {
  const f = fixture();
  const mock = mockCloudflare({ pointer: { schema_version: 1, active_release_id: "release-newer", previous_release_id: "release-old" } });
  await assert.rejects(() => publishRelease({
    releaseId: "release-test",
    files: f.files,
    accountId: "account",
    namespaceId: "ns",
    token: "test-token",
    fetchImpl: mock.fetchImpl,
    expectedActiveReleaseId: "release-old",
    dryRun: false,
  }), /mudou desde a revisão/);
  assert.equal(mock.calls.some((call) => call.method === "PUT"), false);
});

test("release pointer rejects same active and previous id", () => {
  assert.throws(() => createReleasePointer("release-a", "release-a"), /não podem ser iguais/);
});

test("does not activate if the index PUT returns HTTP 200 with success=false", async () => {
  const f = fixture();
  const mock = mockCloudflare({ failPutKey: f.indexKey });
  await assert.rejects(() => publishRelease({
    releaseId: "release-test",
    files: f.files,
    accountId: "account",
    namespaceId: "ns",
    token: "test-token",
    fetchImpl: mock.fetchImpl,
    expectEmpty: true,
    dryRun: false,
  }), /Cloudflare PUT .*success/);
  assert.equal(mock.calls.some((call) => call.key === "sitemap-active.json" && call.method === "PUT"), false);
});

test("does not activate if the manifest PUT returns success=false", async () => {
  const f = fixture();
  const mock = mockCloudflare({ failPutKey: f.manifestKey });
  await assert.rejects(() => publishRelease({
    releaseId: "release-test",
    files: f.files,
    accountId: "account",
    namespaceId: "ns",
    token: "test-token",
    fetchImpl: mock.fetchImpl,
    expectEmpty: true,
    dryRun: false,
  }), /Cloudflare PUT .*success/);
  assert.equal(mock.calls.some((call) => call.key === "sitemap-active.json" && call.method === "PUT"), false);
});

test("does not report publication success if pointer PUT returns success=false", async () => {
  const f = fixture();
  const mock = mockCloudflare({ failPutKey: "sitemap-active.json" });
  await assert.rejects(() => publishRelease({
    releaseId: "release-test",
    files: f.files,
    accountId: "account",
    namespaceId: "ns",
    token: "test-token",
    fetchImpl: mock.fetchImpl,
    expectEmpty: true,
    dryRun: false,
  }), /Cloudflare PUT sitemap-active.json/);
  assert.equal(mock.values.has("sitemap-active.json"), false);
});

test("rejects an existing but invalid JSON-null active pointer", async () => {
  const f = fixture();
  const mock = mockCloudflare({ pointerRaw: "null" });
  await assert.rejects(() => publishRelease({
    releaseId: "release-test",
    files: f.files,
    accountId: "account",
    namespaceId: "ns",
    token: "test-token",
    fetchImpl: mock.fetchImpl,
    expectEmpty: true,
    dryRun: false,
  }), /schema ou IDs inválidos/);
  assert.equal(mock.calls.some((call) => call.method === "PUT"), false);
});

test("rejects an unsafe release id before reading the artifact path", async () => {
  await assert.rejects(() => loadReleaseFiles("../outside", "/tmp"), /release_id inválido/);
});

test("does not activate when bulk successful_key_count is lower than requested", async () => {
  const f = fixture();
  const mock = mockCloudflare({ failBulkCount: true });
  await assert.rejects(() => publishRelease({
    releaseId: "release-test",
    files: f.files,
    accountId: "account",
    namespaceId: "ns",
    token: "test-token",
    fetchImpl: mock.fetchImpl,
    expectEmpty: true,
    dryRun: false,
  }), /bulk incompleto/);
  assert.equal(mock.calls.some((call) => call.key === "sitemap-active.json" && call.method === "PUT"), false);
});

test("rejects Windows-style traversal in manifest artifact keys", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "sitemap-release-"));
  try {
    const releaseId = "release-test";
    const dir = path.join(root, "releases", releaseId);
    await (await import("node:fs/promises")).mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "manifest.json"), JSON.stringify({
      schema_version: 1,
      release_id: releaseId,
      objects: [{ key: `releases/${releaseId}/..\\\\..\\\\outside.xml` }],
    }));
    await assert.rejects(() => loadReleaseFiles(releaseId, root), /caminho de artefato inválido/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
