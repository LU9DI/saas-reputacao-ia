// Lote A comercial (15/12/2026): 10 URLs novas em sitemap segmentado próprio
// (/sitemap-comercial.xml), separado do core e do /indice/, para o GSC medir a
// indexação do lote isolado por 28 dias antes de escalar (clusters-multiplicacao).
// A página-mãe /saloes fica no sitemap core, como /restaurantes e /clinicas.
// lastmod é a data real de publicação do lote; atualize só com mudança de conteúdo.
export const SITEMAP_COMERCIAL_PATHS = [
  '/restaurantes/atendimento-whatsapp',
  '/restaurantes/recuperar-cliente-insatisfeito',
  '/clinicas/atendimento-whatsapp',
  '/clinicas/confirmacao-consulta-whatsapp',
  '/saloes/atendimento-whatsapp',
  '/saloes/pedir-avaliacao-google',
  '/atendimento-whatsapp-fora-do-horario',
  '/pendencias-whatsapp-clientes',
  '/api-oficial-whatsapp-vs-qr-code',
  '/como-pedir-avaliacao-google-sem-review-gating',
] as const;

export const SITEMAP_COMERCIAL_LASTMOD = '2026-12-15';
