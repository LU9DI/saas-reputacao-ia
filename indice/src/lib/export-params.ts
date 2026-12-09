import { todosOsCaminhos } from './data';
import { usCaminhos } from './us';
import { ukCaminhos } from './uk';

/**
 * Parâmetros para o export estático (Cloudflare Static Assets).
 *
 * Sem INDICE_STATIC_EXPORT=1, retorna [] e o app segue como hoje no Render
 * (ISR sob demanda). Com a flag, enumera exatamente os caminhos publicáveis
 * do sitemap (Brasil + EUA), então nenhuma página abaixo do mínimo é gerada
 * e nenhuma URL do sitemap fica de fora.
 */
export const EXPORT_ESTATICO = process.env.INDICE_STATIC_EXPORT === '1';

const partes = (caminho: string) => caminho.split('/').filter(Boolean);

let cacheBR: string[][] | null = null;
function caminhosBR(): string[][] {
  cacheBR ??= todosOsCaminhos().map(partes);
  return cacheBR;
}

let cacheUS: string[][] | null = null;
function caminhosUS(): string[][] {
  cacheUS ??= usCaminhos().map(partes);
  return cacheUS;
}

let cacheUK: string[][] | null = null;
function caminhosUK(): string[][] {
  cacheUK ??= ukCaminhos().map(partes);
  return cacheUK;
}

const ehGeoBR = (p: string[]) => p[0] !== 'rankings' && p[0] !== 'metodologia';

export function paramsUF() {
  if (!EXPORT_ESTATICO) return [];
  return caminhosBR().filter((p) => p.length === 1 && ehGeoBR(p)).map(([uf]) => ({ uf }));
}

export function paramsMunicipio() {
  if (!EXPORT_ESTATICO) return [];
  return caminhosBR()
    .filter((p) => p.length === 2 && ehGeoBR(p))
    .map(([uf, municipio]) => ({ uf, municipio }));
}

export function paramsCelula() {
  if (!EXPORT_ESTATICO) return [];
  return caminhosBR()
    .filter((p) => p.length === 3 && ehGeoBR(p))
    .map(([uf, municipio, segmento]) => ({ uf, municipio, segmento }));
}

export function paramsRankingAberturas() {
  if (!EXPORT_ESTATICO) return [];
  return caminhosBR()
    .filter((p) => p.length === 4 && p[0] === 'rankings' && p[1] === 'aberturas')
    .map(([, , segmento, ano]) => ({ segmento, ano }));
}

export function paramsRankingAtivos() {
  if (!EXPORT_ESTATICO) return [];
  return caminhosBR()
    .filter((p) => p.length === 3 && p[0] === 'rankings' && p[1] === 'ativos')
    .map(([, , segmento]) => ({ segmento }));
}

export function paramsRankingAtivosUF() {
  if (!EXPORT_ESTATICO) return [];
  return caminhosBR()
    .filter((p) => p.length === 4 && p[0] === 'rankings' && p[1] === 'ativos')
    .map(([, , segmento, uf]) => ({ segmento, uf }));
}

export function paramsEstadoUS() {
  if (!EXPORT_ESTATICO) return [];
  return caminhosUS()
    .filter((p) => p.length === 2 && p[1] !== 'methodology')
    .map(([, state]) => ({ state }));
}

export function paramsCondadoUS() {
  if (!EXPORT_ESTATICO) return [];
  return caminhosUS()
    .filter((p) => p.length === 3)
    .map(([, state, county]) => ({ state, county }));
}

export function paramsCelulaUS() {
  if (!EXPORT_ESTATICO) return [];
  return caminhosUS()
    .filter((p) => p.length === 4)
    .map(([, state, county, segment]) => ({ state, county, segment }));
}

export function paramsNacaoUK() {
  if (!EXPORT_ESTATICO) return [];
  return caminhosUK()
    .filter((p) => p.length === 2 && p[1] !== 'methodology')
    .map(([, nation]) => ({ nation }));
}

export function paramsAutoridadeUK() {
  if (!EXPORT_ESTATICO) return [];
  return caminhosUK()
    .filter((p) => p.length === 3)
    .map(([, nation, authority]) => ({ nation, authority }));
}

export function paramsCelulaUK() {
  if (!EXPORT_ESTATICO) return [];
  return caminhosUK()
    .filter((p) => p.length === 4)
    .map(([, nation, authority, segment]) => ({ nation, authority, segment }));
}

/**
 * Gêmeas Markdown de todas as páginas publicáveis.
 * No export, o último segmento ganha sufixo .md: sem ele, o arquivo da gêmea
 * do município (md/sp/cidade) colide com o diretório das gêmeas dos segmentos
 * (md/sp/cidade/...) e o export falha com EISDIR. A raiz vira md/index.md.
 * No Render a URL continua /md/<caminho>, sem sufixo.
 */
export function paramsMarkdown() {
  if (!EXPORT_ESTATICO) return [];
  const todos = [...caminhosBR(), ...caminhosUS()]; // UK twins generated post-export: Next stack overflows at 151k params
  return todos.map((caminho) => ({
    caminho: caminho.length === 0 ? ['index.md'] : [...caminho.slice(0, -1), `${caminho.at(-1)}.md`],
  }));
}
