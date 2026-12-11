/**
 * Verificação de senha sem oráculo de timing.
 *
 * Quando a conta não existe (ou não tem hash), a comparação bcrypt roda
 * mesmo assim contra um hash dummy de mesmo custo (12), para o tempo de
 * resposta não revelar se o e-mail está cadastrado.
 */
import bcrypt from 'bcrypt';

// Hash bcrypt custo 12 de um valor aleatório descartado.
const DUMMY_PASSWORD_HASH = '$2b$12$e4az0hJuuSoMzkNF5m1ud.LL3aw6HMRqJgoUYYK780IZFmBxgxtYq';

export async function verifyPasswordTimingSafe(
  senha: string,
  storedHash: string | null | undefined
): Promise<boolean> {
  const matches = await bcrypt.compare(senha, storedHash || DUMMY_PASSWORD_HASH);
  return Boolean(storedHash) && matches;
}
