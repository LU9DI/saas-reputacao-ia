import teste from './gsc-teste-paginas.json';
/** Páginas do grupo de teste GSC semana 1 (título/descrição novos).
 * Lista gerada por scripts/selecionar-teste-gsc.mjs a partir da exportação
 * do Search Console; vazia = nenhuma página muda. Controle não entra aqui.
 * URL e canonical não mudam: só tituloMeta/descricao. */
const paginas = new Set<string>(teste.paginas);
export const noTesteGsc = (caminho: string) => paginas.has(caminho);
