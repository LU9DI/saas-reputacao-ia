/**
 * Nome exibido do plano. A chave interna do plano de topo continua `rei`
 * (cobrança e banco), mas o nome comercial é Enterprise e é só ele que
 * pode aparecer para o usuário.
 */
const PLAN_LABELS: Record<string, string> = {
  trial: 'Trial',
  teste: 'Trial',
  inicial: 'Inicial',
  pro: 'Pro',
  ultra: 'Ultra',
  corporativo: 'Corporativo',
  corporate: 'Corporativo',
  corp: 'Corporativo',
  rei: 'Enterprise',
  enterprise: 'Enterprise',
};

export function planDisplayLabel(plan: string | null | undefined): string {
  const key = String(plan || '')
    .toLowerCase()
    .trim()
    .replace(/-anual$/, '');
  return PLAN_LABELS[key] || (key ? key.toUpperCase() : 'Trial');
}
