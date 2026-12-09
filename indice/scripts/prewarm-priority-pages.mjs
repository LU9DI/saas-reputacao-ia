#!/usr/bin/env node
// Pré-aquece páginas prioritárias do Índice no Workers KV (binding SITEMAPS).
// Lê os shards gerados por build-static-sitemaps.mjs, pega as primeiras N URLs
// (ordem de prioridade do sitemap: hubs, rankings, UFs, municípios maiores),
// busca o HTML direto na origem Render e grava payload bulk do KV.
// Uso: node scripts/prewarm-priority-pages.mjs --sitemaps=/tmp/sm --out=/tmp/kv-pages.json [--limit=400] [--origin=https://filtra-indice.onrender.com]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const arg = (name, fallback) => {
  const found = process.argv.find((a) => a.startsWith(`--${name}=`));
  return found ? found.slice(name.length + 3) : fallback;
};
const dirSitemaps = arg('sitemaps');
const out = arg('out');
const limit = Math.min(Number(arg('limit', '400')), 700); // teto: KV Free = 1.000 writes/dia
const origin = arg('origin', 'https://filtra-indice.onrender.com');
if (!dirSitemaps || !out || !Number.isInteger(limit) || limit < 1) {
  console.error('uso: --sitemaps=DIR --out=FILE [--limit=400] [--origin=URL]');
  process.exit(1);
}

const urls = [];
for (const file of readdirSync(dirSitemaps).filter((f) => /^sitemap-\d+\.xml$/.test(f)).sort()) {
  const xml = readFileSync(path.join(dirSitemaps, file), 'utf8');
  for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) urls.push(match[1]);
}
const priority = [...new Set(urls.map((u) => new URL(u).pathname).filter((p) => p.startsWith('/indice')))].slice(0, limit);
if (priority.length < 100) throw new Error(`URLs prioritárias insuficientes: ${priority.length}`);

async function fetchPage(pathname) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(new URL(pathname, origin), {
        headers: { 'x-forwarded-host': 'filtraai.com', 'x-forwarded-proto': 'https' },
        signal: AbortSignal.timeout(90_000),
      });
      const body = await res.text();
      const type = res.headers.get('content-type') || '';
      if (res.status === 200 && type.includes('text/html') && /^\s*(?:<!doctype html|<html[\s>])/i.test(body)
        && !res.headers.has('set-cookie') && body.length < 2_000_000) {
        return { key: `page:${pathname}`, value: body };
      }
      console.warn(`tentativa ${attempt} inválida ${pathname}: ${res.status} ${type} ${body.length}B`);
    } catch (error) {
      console.warn(`tentativa ${attempt} falhou ${pathname}: ${error.message}`);
    }
    await new Promise((r) => setTimeout(r, attempt * 5_000));
  }
  return null;
}

const entries = [];
let cursor = 0;
await Promise.all(Array.from({ length: 2 }, async () => {
  while (cursor < priority.length) {
    const pathname = priority[cursor++];
    const entry = await fetchPage(pathname);
    if (entry) entries.push(entry);
  }
}));
entries.sort((a, b) => priority.indexOf(a.key.slice(5)) - priority.indexOf(b.key.slice(5)));
if (entries.length < priority.length * 0.95) {
  throw new Error(`pré-aquecimento incompleto: ${entries.length}/${priority.length}`);
}
const bytes = entries.reduce((sum, e) => sum + Buffer.byteLength(e.value), 0);
writeFileSync(out, JSON.stringify(entries));
console.log(JSON.stringify({ pages: entries.length, bytes, first: entries[0].key, last: entries.at(-1).key }));
