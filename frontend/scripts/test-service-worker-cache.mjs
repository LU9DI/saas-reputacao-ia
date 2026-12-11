import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const root = process.cwd();
const read = (path) => readFileSync(join(root, path), 'utf8');
const swSource = read('public/sw.js');

/** Executa o SW num sandbox com mocks de caches/fetch e captura listeners. */
function loadServiceWorker() {
  const listeners = {};
  const stores = new Map();
  const putCalls = [];

  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        async addAll(urls) {
          for (const url of urls) store.set(url, { ok: true });
        },
        async put(request, response) {
          putCalls.push({ cache: name, url: request.url || request });
          store.set(request.url || request, response);
        },
      };
    },
    async keys() {
      return [...stores.keys()];
    },
    async delete(name) {
      return stores.delete(name);
    },
    async match(request) {
      const key = request.url || request;
      for (const store of stores.values()) {
        if (store.has(key)) return store.get(key);
      }
      return undefined;
    },
  };

  const fetchMock = async () => ({
    ok: true,
    status: 200,
    clone() {
      return this;
    },
  });

  const self = {
    addEventListener(type, handler) {
      listeners[type] = handler;
    },
    skipWaiting: async () => {},
    clients: { claim: async () => {}, matchAll: async () => [] },
    registration: { showNotification: async () => {} },
  };

  const context = vm.createContext({
    self,
    caches,
    fetch: fetchMock,
    clients: self.clients,
    URL,
    Response,
    Headers,
    console,
  });
  vm.runInContext(swSource, context);
  return { listeners, stores, putCalls };
}

async function dispatchFetch(listeners, { url, mode = 'cors', headers = {} }) {
  const event = {
    request: { method: 'GET', url, mode, headers: new Headers(headers) },
    response: null,
    respondWith(promise) {
      this.response = promise;
    },
  };
  listeners.fetch(event);
  if (event.response) await event.response;
  // caches.put é disparado sem await dentro do handler; drena microtasks.
  await new Promise((resolve) => setImmediate(resolve));
  return event;
}

test('SW não tem cache de API nem allowlist de rotas autenticadas', () => {
  assert.doesNotMatch(swSource, /API_CACHE|isCacheableApi/);
  assert.doesNotMatch(swSource, /empresa\/\[\^\/\]\+\/(painel|assinatura)/);
  assert.doesNotMatch(swSource, /\/api\/metrics\$/);
  assert.match(swSource, /filtra-shell-v3/);
});

test('API painel/assinatura/metrics e rotas privadas são network-only', async () => {
  const { listeners, putCalls } = loadServiceWorker();
  const urls = [
    'https://filtra.ai/api/empresa/abc/painel',
    'https://filtra.ai/api/empresa/abc/assinatura',
    'https://filtra.ai/api/metrics',
    'https://filtra.ai/api/health',
    'https://api.filtra.ai/api/empresa/abc/painel',
    'https://filtra.ai/painel/abc',
    'https://filtra.ai/admin',
    'https://filtra.ai/planos?empresa_id=abc&renovacao=1',
  ];
  for (const url of urls) {
    await dispatchFetch(listeners, { url, mode: 'navigate' });
  }
  await dispatchFetch(listeners, {
    url: 'https://filtra.ai/algum-asset.js',
    headers: { authorization: 'Bearer token-sintetico' },
  });
  assert.deepEqual(putCalls, [], 'nenhuma resposta autenticada/API pode ser cacheada');
});

test('shell público continua cacheável', async () => {
  const { listeners, putCalls } = loadServiceWorker();
  await dispatchFetch(listeners, { url: 'https://filtra.ai/', mode: 'navigate' });
  assert.equal(putCalls.length, 1);
  assert.equal(putCalls[0].cache, 'filtra-shell-v3');
});

test('activate apaga caches legados v2/api', async () => {
  const { listeners, stores } = loadServiceWorker();
  stores.set('filtra-shell-v2', new Map());
  stores.set('filtra-api-v1', new Map());
  stores.set('filtra-shell-v3', new Map());
  const event = { done: null, waitUntil(p) { this.done = p; } };
  listeners.activate(event);
  await event.done;
  assert.deepEqual([...stores.keys()], ['filtra-shell-v3']);
});

test('mensagem de logout limpa todos os caches e confirma', async () => {
  const { listeners, stores } = loadServiceWorker();
  stores.set('filtra-shell-v2', new Map([['/painel/abc', { ok: true }]]));
  stores.set('filtra-api-v1', new Map());
  stores.set('filtra-shell-v3', new Map());
  let message = null;
  const event = {
    data: { type: 'FILTRA_LOGOUT' },
    ports: [{ postMessage(m) { message = m; } }],
    done: null,
    waitUntil(p) { this.done = p; },
  };
  listeners.message(event);
  await event.done;
  assert.equal(stores.has('filtra-shell-v2'), false);
  assert.equal(stores.has('filtra-api-v1'), false);
  assert.deepEqual([...stores.get('filtra-shell-v3').keys()].sort(), [
    '/',
    '/icons/icon.svg',
    '/login',
    '/manifest.webmanifest',
  ]);
  assert.equal(message?.type, 'FILTRA_CACHES_CLEARED');
});

test('logout de painel e admin limpa caches do SW antes de redirecionar', () => {
  const painel = read('src/app/painel/[id]/Client.tsx');
  const admin = read('src/app/admin/page.tsx');
  const util = read('src/app/utils/clearSwCaches.ts');
  assert.match(painel, /await clearServiceWorkerCaches\(\);/);
  assert.match(admin, /await clearServiceWorkerCaches\(\);/);
  assert.match(util, /caches\.keys\(\)/);
  assert.match(util, /FILTRA_LOGOUT/);
});
