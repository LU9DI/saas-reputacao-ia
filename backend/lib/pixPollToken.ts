/**
 * Token opaco de polling do Pix: HMAC do paymentId, emitido na criação.
 * Quem criou o pagamento consulta o status completo; sem token (e sem
 * JWT da própria empresa) o GET retorna só status mínimo, sem QR/empresa.
 */
import crypto from 'crypto';

function pollSecret(): string {
  return (
    process.env.PIX_POLL_SECRET?.trim() ||
    process.env.JWT_SECRET?.trim() ||
    ''
  );
}

export function createPixPollToken(paymentId: string): string | null {
  const secret = pollSecret();
  if (!secret || !paymentId) return null;
  return crypto
    .createHmac('sha256', secret)
    .update(`pix-poll:${paymentId}`)
    .digest('base64url');
}

export function verifyPixPollToken(
  paymentId: string,
  presented: string | undefined | null
): boolean {
  if (!presented) return false;
  const expected = createPixPollToken(paymentId);
  if (!expected) return false;
  const a = crypto.createHash('sha256').update(String(presented)).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}
