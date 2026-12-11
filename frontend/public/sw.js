/* Filtra.IA SW v3 — shell público apenas; API e rotas autenticadas network-only.
 *
 * v3 invalida os caches da v2 (filtra-shell-v2 e filtra-api-v1), que podiam
 * conter respostas autenticadas de painel/assinatura/metrics sem TTL.
 * Nenhuma resposta de API ou de rota privada é gravada em Cache Storage.
 */
const SHELL = 'filtra-shell-v3';
const PRECACHE = ['/', '/login', '/manifest.webmanifest', '/icons/icon.svg'];

/** Prefixos de páginas autenticadas/privadas: nunca cachear. */
const PRIVATE_PREFIXES = ['/painel', '/admin', '/dot', '/assinatura'];

function isPrivatePath(pathname) {
  return PRIVATE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isApiRequest(url) {
  return (
    url.pathname.startsWith('/api/') ||
    url.port === '5000' ||
    /:\/\/[^/]*api/i.test(url.origin)
  );
}

/**
 * Requisições que nunca podem ir para o cache: qualquer API, qualquer rota
 * privada, qualquer requisição com Authorization e URLs com parâmetros
 * sensíveis (ex.: renovação com empresa_id, tokens).
 */
function isNetworkOnly(req, url) {
  if (isApiRequest(url)) return true;
  if (isPrivatePath(url.pathname)) return true;
  if (req.headers && req.headers.get('authorization')) return true;
  if (
    url.searchParams.has('empresa_id') ||
    url.searchParams.has('token') ||
    url.searchParams.has('poll_token')
  ) {
    return true;
  }
  return false;
}

function offlineJson() {
  return new Response(JSON.stringify({ error: 'offline', offline: true }), {
    status: 503,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function clearAllCaches() {
  const keys = await caches.keys();
  await Promise.all(keys.map((k) => caches.delete(k)));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== SHELL).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

/* Logout: a página pede a limpeza total; só o shell público é recriado. */
self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'FILTRA_LOGOUT') return;
  event.waitUntil(
    clearAllCaches()
      .then(() => caches.open(SHELL))
      .then((c) => c.addAll(PRECACHE))
      .catch(() => {
        /* offline no logout: caches já foram apagados, shell recria depois */
      })
      .then(() => {
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage({ type: 'FILTRA_CACHES_CLEARED' });
        }
      })
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  if (isNetworkOnly(req, url)) {
    event.respondWith(fetch(req).catch(() => offlineJson()));
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('/')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});

self.addEventListener('push', (event) => {
  let data = { title: 'Filtra.IA', body: 'Nova atualização', url: '/' };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {
    try {
      data.body = event.data.text();
    } catch {
      /* ignore */
    }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Filtra.IA', {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag || 'filtra',
      data: { url: data.url || '/' },
      renotify: true,
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) {
          client.navigate(target);
          return client.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(target);
    })
  );
});
