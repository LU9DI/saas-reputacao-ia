/**
 * Validação de IDs de gateway antes de interpolar em URL da API.
 *
 * Um ID vindo do cliente (ex.: order_id do capture PayPal, público e sem
 * auth) nunca pode virar outro caminho na API do gateway: payloads como
 * "../../payments/captures/<id>/refund?x=" transformariam o capture em
 * refund com a credencial do lojista. Por isso todo ID é validado contra o
 * formato esperado do gateway e rejeitado (400) antes de qualquer chamada;
 * encodeURIComponent continua aplicado como defesa em profundidade.
 */

export class GatewayIdError extends Error {
  status = 400;
  constructor(message: string) {
    super(message);
    this.name = 'GatewayIdError';
  }
}

function assertGatewayId(
  value: unknown,
  pattern: RegExp,
  label: string
): string {
  const id = String(value ?? '').trim();
  if (!pattern.test(id)) {
    throw new GatewayIdError(`${label} inválido.`);
  }
  return id;
}

/** Order/capture IDs do PayPal: alfanuméricos (com - e _), sem separadores. */
export function assertPayPalId(value: unknown, label = 'order_id'): string {
  return assertGatewayId(value, /^[A-Za-z0-9][A-Za-z0-9_-]{5,63}$/, label);
}

/** Payment IDs do Mercado Pago são numéricos. */
export function assertMpPaymentId(value: unknown): string {
  return assertGatewayId(value, /^[0-9]{1,32}$/, 'payment_id');
}

/** Authorized payment IDs (cobrança de ciclo) do MP são numéricos. */
export function assertMpAuthorizedPaymentId(value: unknown): string {
  return assertGatewayId(value, /^[0-9]{1,32}$/, 'authorized_payment_id');
}

/** Preapproval IDs do Mercado Pago: alfanuméricos (com - e _). */
export function assertMpPreapprovalId(value: unknown): string {
  return assertGatewayId(value, /^[A-Za-z0-9][A-Za-z0-9_-]{7,63}$/, 'preapproval_id');
}

/**
 * Defesa em profundidade no fetch do MP: só caminhos internos conhecidos,
 * sem traversal, query ou fragmento embutidos.
 */
export function assertMpApiPath(path: string): string {
  const allowed =
    path === '/v1/payments' ||
    path === '/preapproval' ||
    /^\/v1\/payments\/[0-9]{1,32}$/.test(path) ||
    /^\/preapproval\/[A-Za-z0-9][A-Za-z0-9_-]{7,63}$/.test(path) ||
    /^\/authorized_payments\/[0-9]{1,32}$/.test(path);
  if (!allowed) {
    throw new GatewayIdError('Caminho da API Mercado Pago inválido.');
  }
  return path;
}
