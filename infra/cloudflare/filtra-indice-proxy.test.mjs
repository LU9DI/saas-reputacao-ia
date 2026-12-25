import test from "node:test";
import assert from "node:assert/strict";
import worker, { chaveSitemapKv } from "./filtra-indice-proxy.js";

// Remoção total (25/12/2026, decisão Lucas: tirar o Índice do GSC):
// todo /indice/* responde 410 antes de cache/KV/origem. Os testes antigos
// de cache/janela/origem saíram com a remoção; o código segue reversível
// desligando PODA_TOTAL_ATIVA nos 4 espelhos (ver indice/src/lib/poda.ts).

test("remoção total: raiz, hubs, folhas e sitemaps respondem 410 sem tocar a origem", async () => {
  const previousFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; return new Response("ok", { status: 200 }); };
  try {
    for (const path of ["/indice", "/indice/", "/indice/metodologia", "/indice/sp", "/indice/sp/santa-fe-do-sul/supermercados", "/indice/rankings/ativos/supermercados", "/indice/us/texas", "/indice/inexistente", "/indice/sitemap-index.xml", "/indice/sitemap/br-0.xml", "/indice/sitemap/hubs-core-0.xml", "/indice/llms.txt"]) {
      const res = await worker.fetch(new Request(`https://filtraai.com${path}`), {});
      assert.equal(res.status, 410, path);
      assert.equal(res.headers.get("x-robots-tag"), "noindex", path);
      assert.equal(res.headers.get("x-indice-proxy"), "poda-410", path);
    }
    const head = await worker.fetch(new Request("https://filtraai.com/indice/sp", { method: "HEAD" }), {});
    assert.equal(head.status, 410);
    assert.equal(await head.text(), "");
    assert.equal(calls, 0, "origem nunca é acordada");
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("chaveSitemapKv mapeia só os caminhos de sitemap", () => {
  assert.equal(chaveSitemapKv("/indice/sitemap-index.xml"), "sitemap-index.xml");
  assert.equal(chaveSitemapKv("/indice/sitemap/br-12.xml"), "sitemap/br-12.xml");
  assert.equal(chaveSitemapKv("/indice/metodologia"), null);
});
