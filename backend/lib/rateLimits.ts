/** Rate limiters compartilhados (checkout, consentimento, n8n). */
import rateLimit from 'express-rate-limit';

const base = { standardHeaders: true, legacyHeaders: false } as const;

/** Criação de ordem/Pix: spam de QR/ordens. */
export const checkoutLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Muitas tentativas de checkout. Aguarde alguns minutos.' },
});

/** Checkout transparente (cartão): superfície de card testing. */
export const transparentCheckoutLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Muitas tentativas de pagamento. Aguarde alguns minutos.' },
});

/** Consentimento público: inscrição de terceiros / spam. */
export const consentLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: { error: 'Muitos registros deste endereço. Tente novamente mais tarde.' },
});

/** Rotas internas n8n: brute force online do secret. */
export const n8nLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: 120,
  message: { error: 'Muitas requisições.' },
});
