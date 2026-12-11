/**
 * Escape de célula CSV com neutralização de formula injection (M3).
 * Células de texto começando com =, +, -, @, tab ou CR (após espaços)
 * recebem prefixo `'` para planilhas não executarem como fórmula.
 * Números de verdade não são prefixados.
 */
export function csvEscapeCell(v: unknown): string {
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  let s = v == null ? '' : String(v);
  if (/^[\s]*[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
