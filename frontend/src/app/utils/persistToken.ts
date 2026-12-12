/**
 * Fase 1 JWT: sessão vive no cookie httpOnly (credentials: include).
 * Não gravar token em localStorage; apenas limpar legado.
 * Leitura mantida como fallback transitório para sessões antigas.
 */
export function persistFiltraToken(_token?: string | null) {
  try {
    localStorage.removeItem('filtra_token');
  } catch {
    /* private mode */
  }
}

export function readFiltraToken(): string | null {
  try {
    return localStorage.getItem('filtra_token');
  } catch {
    return null;
  }
}
