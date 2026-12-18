/**
 * Ponte Índice (BR) → páginas comerciais da Filtra.AI, por segmento.
 *
 * Só segmentos com vertical comercial correspondente entram no mapa; os
 * demais (academias, farmácias, oficinas, supermercados) não exibem o bloco.
 * Salões de beleza têm vertical própria (/saloes) desde o lote A comercial. Nenhum texto aqui promete resultado nem atribui ao
 * Índice uma métrica de reputação que ele não mede.
 */
export type VerticalComercial = {
  /** Caminho absoluto no domínio principal (fora de /indice). */
  destino: string;
  /** Rótulo do link, em linguagem simples. */
  rotulo: string;
  /** Nome do segmento para a frase de abertura. */
  segmento: string;
};

export const VERTICAIS_POR_SEGMENTO: Record<string, VerticalComercial> = {
  restaurantes: {
    destino: '/restaurantes',
    rotulo: 'Filtra.AI para restaurantes',
    segmento: 'restaurante ou bar',
  },
  hoteis: {
    destino: '/hoteis',
    rotulo: 'Filtra.AI para hotéis',
    segmento: 'hotel ou pousada',
  },
  clinicas: {
    destino: '/clinicas',
    rotulo: 'Filtra.AI para clínicas',
    segmento: 'clínica',
  },
  'profissionais-de-saude': {
    destino: '/clinicas',
    rotulo: 'Filtra.AI para clínicas e profissionais de saúde',
    segmento: 'consultório ou serviço de saúde',
  },
  'saloes-de-beleza': {
    destino: '/saloes',
    rotulo: 'Filtra.AI para salões de beleza',
    segmento: 'salão de beleza',
  },
};

export const ATENDENTE_WHATSAPP = '/atendente-whatsapp';

/** Segmentos sem página própria ligam à página principal do tema. */
export const GESTAO_REPUTACAO = '/gestao-de-reputacao-online';

/** Vertical do segmento, ou undefined quando não há página comercial. */
export function verticalDoSegmento(slug: string): VerticalComercial | undefined {
  return VERTICAIS_POR_SEGMENTO[slug];
}

/**
 * Verticais únicas presentes numa lista de segmentos (hub de município),
 * na ordem da lista e sem repetir destino (clínicas + saúde = um link só).
 */
export function verticaisDosSegmentos(slugs: string[]): VerticalComercial[] {
  const vistas = new Set<string>();
  const resultado: VerticalComercial[] = [];
  for (const slug of slugs) {
    const vertical = VERTICAIS_POR_SEGMENTO[slug];
    if (vertical && !vistas.has(vertical.destino)) {
      vistas.add(vertical.destino);
      resultado.push(vertical);
    }
  }
  return resultado;
}
