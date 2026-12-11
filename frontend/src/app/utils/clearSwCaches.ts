/**
 * Limpeza de Cache Storage no logout.
 *
 * Apaga todos os caches do service worker (inclusive caches legados que
 * possam conter respostas autenticadas) e pede ao SW ativo que recrie
 * apenas o shell público. Best-effort: nunca lança, para não travar o
 * redirecionamento do logout.
 */
export async function clearServiceWorkerCaches(): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    }
  } catch {
    /* best-effort */
  }

  try {
    if (!('serviceWorker' in navigator)) return;
    const registration = await navigator.serviceWorker.getRegistration();
    const worker =
      navigator.serviceWorker.controller || registration?.active || null;
    if (!worker) return;
    await new Promise<void>((resolve) => {
      const channel = new MessageChannel();
      const timer = window.setTimeout(() => resolve(), 1000);
      channel.port1.onmessage = () => {
        window.clearTimeout(timer);
        resolve();
      };
      worker.postMessage({ type: 'FILTRA_LOGOUT' }, [channel.port2]);
    });
  } catch {
    /* best-effort */
  }
}
