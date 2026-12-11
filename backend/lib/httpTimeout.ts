/**
 * Timeout para saídas HTTP (auditoria 2026-12-11: Groq/Gemini/MP/PayPal/
 * Resend/CRM/push sem teto — provedor travado segurava request/job p/ sempre).
 *
 * Tetos por classe de provedor:
 * - ai: geração LLM pode demorar, mas failover precisa de limite (30s)
 * - payments: MP/PayPal (OAuth, orders, capture, verify, refund) (15s)
 * - email/crm: Resend, HubSpot/Brevo (15s)
 * - webhook: n8n (8s, mesmo valor já usado antes do helper)
 * - push: web-push (10s)
 * Stripe fica fora de propósito: desligado, não ligar nesta mudança.
 */
export const HTTP_TIMEOUTS = {
  ai: 30_000,
  payments: 15_000,
  email: 15_000,
  crm: 15_000,
  webhook: 8_000,
  push: 10_000,
  default: 15_000,
} as const;

type FetchImpl = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

/**
 * fetch com AbortSignal.timeout. Preserva um signal do chamador combinando
 * os dois sem AbortSignal.any (quem abortar primeiro vence, com a
 * reason original). timeout inválido cai no default —
 * nunca vira "sem timeout".
 */
export function fetchWithTimeout(
  input: string | URL | Request,
  init: RequestInit = {},
  timeoutMs: number = HTTP_TIMEOUTS.default,
  fetchImpl: FetchImpl = globalThis.fetch
): Promise<Response> {
  const ms =
    Number.isFinite(timeoutMs) && timeoutMs > 0
      ? timeoutMs
      : HTTP_TIMEOUTS.default;
  const timeoutSignal = AbortSignal.timeout(ms);
  const callerSignal = init.signal ?? undefined;
  if (!callerSignal) return fetchImpl(input, { ...init, signal: timeoutSignal });
  if (callerSignal.aborted) return fetchImpl(input, { ...init, signal: callerSignal });
  // Liga os dois sinais manualmente, sem depender de AbortSignal.any
  // (tipagem/runtime variam entre @types/node 20 e Node 20 do CI; o
  // frontend já evita any pelo mesmo motivo — ver apiFailover.ts).
  const ctrl = new AbortController();
  const onAbort = (src: AbortSignal) => () => ctrl.abort(src.reason);
  callerSignal.addEventListener('abort', onAbort(callerSignal), { once: true });
  timeoutSignal.addEventListener('abort', onAbort(timeoutSignal), { once: true });
  return fetchImpl(input, { ...init, signal: ctrl.signal });
}
