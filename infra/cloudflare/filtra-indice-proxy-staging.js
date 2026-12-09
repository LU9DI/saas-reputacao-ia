const RELEASE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{2,79}$/;
const VERSIONED = /^\/indice\/releases\/([A-Za-z0-9][A-Za-z0-9._-]{2,79})\/(sitemap-index\.xml|sitemap\/(\d+)\.xml)$/;

function noStore(status, body) {
  return new Response(body, { status, headers: {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "no-store",
    "x-indice-proxy": "staging-fail-closed"
  }});
}

function xmlResponse(request, xml) {
  return new Response(request.method === "HEAD" ? null : xml, { status: 200, headers: {
    "content-type": "application/xml; charset=utf-8",
    "cache-control": "no-store",
    "x-indice-proxy": "staging-kv-only"
  }});
}

function hex(buffer) {
  return [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, "0")).join("");
}

async function readReleaseObject(env, releaseId, key) {
  if (!RELEASE_ID.test(releaseId) || !env?.SITEMAPS) return null;
  try {
    const raw = await env.SITEMAPS.get(`releases/${releaseId}/manifest.json`);
    if (typeof raw !== "string") return null;
    const manifest = JSON.parse(raw);
    if (manifest?.schema_version !== 1 || manifest.release_id !== releaseId || !Array.isArray(manifest.objects)) return null;
    const entry = manifest.objects.find(x => x?.key === key);
    if (!entry || !/^[a-f0-9]{64}$/.test(entry.sha256) || !Number.isSafeInteger(entry.bytes)) return null;
    const value = await env.SITEMAPS.get(key);
    if (typeof value !== "string" || !value.startsWith("<?xml")) return null;
    const bytes = new TextEncoder().encode(value);
    if (bytes.byteLength !== entry.bytes) return null;
    if (hex(await crypto.subtle.digest("SHA-256", bytes)) !== entry.sha256) return null;
    return { value, manifest };
  } catch {
    return null;
  }
}

async function activeIndex(env) {
  let pointer;
  try {
    const raw = await env.SITEMAPS.get("sitemap-active.json");
    if (typeof raw !== "string") return null;
    pointer = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!pointer || typeof pointer !== "object" || Array.isArray(pointer) ||
      pointer.schema_version !== 1 ||
      typeof pointer.active_release_id !== "string" || !RELEASE_ID.test(pointer.active_release_id) ||
      !(pointer.previous_release_id === null ||
        (typeof pointer.previous_release_id === "string" &&
         RELEASE_ID.test(pointer.previous_release_id) &&
         pointer.previous_release_id !== pointer.active_release_id))) return null;

  for (const id of [pointer.active_release_id, pointer.previous_release_id]) {
    if (typeof id !== "string") continue;
    const key = `releases/${id}/sitemap-index.xml`;
    const result = await readReleaseObject(env, id, key);
    if (result) return result.value;
  }
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!["GET", "HEAD"].includes(request.method) || url.search || request.headers.has("authorization") || request.headers.has("cookie")) {
      return noStore(404, "Staging route not enabled.");
    }
    if (url.pathname === "/indice/sitemap-index.xml") {
      const xml = await activeIndex(env);
      return xml ? xmlResponse(request, xml) : noStore(503, "Staging sitemap index unavailable.");
    }
    const match = url.pathname.match(VERSIONED);
    if (match) {
      const id = match[1];
      const key = match[2] === "sitemap-index.xml"
        ? `releases/${id}/sitemap-index.xml`
        : `releases/${id}/sitemap/${match[3]}.xml`;
      const result = await readReleaseObject(env, id, key);
      return result ? xmlResponse(request, result.value) : noStore(503, "Versioned sitemap unavailable.");
    }
    return noStore(404, "Staging route not enabled.");
  }
};
