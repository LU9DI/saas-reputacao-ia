#!/usr/bin/env node
// Trava do build: o app não publica páginas sem dados reais, coerentes e citáveis.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.resolve(process.env.INDICE_DATA_DIR || path.join(raiz, 'data'));

const falhaFatal = (m) => {
  console.error(`\n[check-data] ${m}\n`);
  console.error('Gere os dados com `npm run ingest` (ou pelo workflow "Índice: atualizar dados") e tente de novo.');
  process.exit(1);
};

const erro = (m) => falhaFatal(m);

const lerJson = (caminho) => {
  try {
    return JSON.parse(readFileSync(caminho, 'utf8'));
  } catch (erro) {
    falhaFatal(`Não foi possível ler ${caminho}: ${erro.message}`);
  }
};

if (!existsSync(path.join(dir, 'meta.json'))) falhaFatal(`Dados não encontrados em ${dir} (falta meta.json).`);

const meta = lerJson(path.join(dir, 'meta.json'));
if (meta.sintetico === true) {
  console.error('\n[check-data] Base marcada como sintética. O build de produção foi bloqueado para impedir a publicação de números fictícios.\n');
  process.exit(1);
}
const problemas = [];
const exigir = (condicao, mensagem) => {
  if (!condicao) problemas.push(mensagem);
};
const mesValido = (valor) => /^\d{4}-(0[1-9]|1[0-2])$/.test(valor || '');
const texto = (valor) => typeof valor === 'string' && valor.trim().length > 0;

// ---- Metadados que alimentam títulos, datas, fonte e JSON-LD ----
exigir(mesValido(meta.competencia), 'meta.competencia deve estar no formato AAAA-MM.');
exigir(!Number.isNaN(Date.parse(meta.geradoEm || '')), 'meta.geradoEm deve ser uma data ISO válida.');
exigir(texto(meta.fonte?.nome), 'meta.fonte.nome é obrigatório.');
exigir(/^https:\/\//.test(meta.fonte?.url || ''), 'meta.fonte.url deve ser uma URL https.');
exigir(mesValido(meta.janela?.inicio), 'meta.janela.inicio deve estar no formato AAAA-MM.');
exigir(mesValido(meta.janela?.fim), 'meta.janela.fim deve estar no formato AAAA-MM.');
if (mesValido(meta.janela?.inicio) && mesValido(meta.janela?.fim) && mesValido(meta.competencia)) {
  exigir(meta.janela.inicio <= meta.janela.fim, 'meta.janela.inicio deve ser anterior ou igual a meta.janela.fim.');
  exigir(meta.janela.fim < meta.competencia, 'meta.janela.fim deve ser anterior à competência.');
}
exigir(Number.isInteger(meta.minimoParaIndexar) && meta.minimoParaIndexar >= 1, 'meta.minimoParaIndexar deve ser um inteiro >= 1.');
exigir(Array.isArray(meta.segmentos) && meta.segmentos.length > 0, 'meta.segmentos deve ter ao menos um segmento.');

if (meta.linhasLidas !== undefined) {
  exigir(Number.isInteger(meta.linhasLidas) && meta.linhasLidas >= 0, 'meta.linhasLidas deve ser inteiro >= 0.');
}
if (meta.linhasNoEscopo !== undefined) {
  exigir(Number.isInteger(meta.linhasNoEscopo) && meta.linhasNoEscopo >= 0, 'meta.linhasNoEscopo deve ser inteiro >= 0.');
}
if (meta.linhasLidas !== undefined && meta.linhasNoEscopo !== undefined) {
  exigir(meta.linhasNoEscopo <= meta.linhasLidas, 'meta.linhasNoEscopo não pode superar meta.linhasLidas.');
}
if (meta.arquivosEstabelecimentos !== undefined) {
  exigir(Number.isInteger(meta.arquivosEstabelecimentos) && meta.arquivosEstabelecimentos >= 0, 'meta.arquivosEstabelecimentos deve ser inteiro >= 0.');
}

const slugs = new Set();
const classes = new Map();
for (const [i, seg] of (meta.segmentos || []).entries()) {
  const rotulo = `segmentos[${i}]`;
  exigir(texto(seg?.slug) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(seg.slug), `${rotulo}.slug inválido.`);
  exigir(!slugs.has(seg?.slug), `${rotulo}.slug duplicado: ${seg?.slug}.`);
  if (seg?.slug) slugs.add(seg.slug);
  exigir(texto(seg?.nome), `${rotulo}.nome é obrigatório.`);
  exigir(texto(seg?.curto), `${rotulo}.curto é obrigatório.`);
  exigir(Array.isArray(seg?.classes) && seg.classes.length > 0, `${rotulo}.classes deve ter ao menos uma classe CNAE.`);
  for (const classe of seg?.classes || []) {
    exigir(/^\d{4}$/.test(classe), `${rotulo}: classe CNAE inválida "${classe}" (esperado 4 dígitos).`);
    if (classes.has(classe)) {
      exigir(false, `classe CNAE ${classe} repetida nos segmentos "${classes.get(classe)}" e "${seg.slug}".`);
    } else {
      classes.set(classe, seg.slug);
    }
  }
}

// ---- Arquivos de municípios e subclasses ----
for (const arq of ['municipios.json', 'subclasses.json']) {
  if (!existsSync(path.join(dir, arq))) falhaFatal(`Arquivo ausente: ${arq}`);
}

const municipios = lerJson(path.join(dir, 'municipios.json'));
exigir(Array.isArray(municipios) && municipios.length > 0, 'municipios.json deve ser uma lista não vazia.');
const chavesMunicipios = new Set();
for (const [i, mun] of (municipios || []).entries()) {
  const rotulo = `municipios[${i}]`;
  exigir(/^[A-Z]{2}$/.test(mun?.uf || ''), `${rotulo}.uf inválida.`);
  exigir(texto(mun?.slug), `${rotulo}.slug é obrigatório.`);
  exigir(texto(mun?.nome), `${rotulo}.nome é obrigatório.`);
  if (mun?.ibge !== null && mun?.ibge !== undefined) {
    exigir(Number.isInteger(mun.ibge) && mun.ibge > 0, `${rotulo}.ibge inválido.`);
  }
  const chave = `${mun?.uf}/${mun?.slug}`;
  exigir(!chavesMunicipios.has(chave), `município duplicado: ${chave}.`);
  chavesMunicipios.add(chave);
}

if (meta.municipiosSemNomeIbge !== undefined) {
  exigir(
    Number.isInteger(meta.municipiosSemNomeIbge) && meta.municipiosSemNomeIbge >= 0 && meta.municipiosSemNomeIbge <= municipios.length,
    'meta.municipiosSemNomeIbge deve ser inteiro entre 0 e o total de municípios.',
  );
}

const subclasses = lerJson(path.join(dir, 'subclasses.json'));
exigir(subclasses && typeof subclasses === 'object' && !Array.isArray(subclasses), 'subclasses.json deve ser um objeto código -> nome.');
for (const [codigo, nome] of Object.entries(subclasses || {})) {
  exigir(/^\d{7}$/.test(codigo), `subclasse com código inválido: ${codigo}.`);
  exigir(texto(nome), `subclasse ${codigo} sem nome.`);
}

// ---- Estatísticas por UF: estrutura e coerência interna ----
const statsDir = path.join(dir, 'stats');
const arquivos = existsSync(statsDir) ? readdirSync(statsDir).filter((f) => /^[A-Z]{2}\.json$/.test(f)) : [];
if (!meta.sintetico && arquivos.length < 20) {
  exigir(false, `Só ${arquivos.length} UFs em stats/ (esperado ~27). A ingestão parece incompleta.`);
}
exigir(arquivos.length >= 1, 'stats/ vazio.');

const ufsVistas = new Set();
for (const arquivo of arquivos) {
  const uf = arquivo.slice(0, 2);
  exigir(!ufsVistas.has(uf), `UF duplicada em stats/: ${uf}.`);
  ufsVistas.add(uf);
  const dados = lerJson(path.join(statsDir, arquivo));
  exigir(dados && typeof dados === 'object' && !Array.isArray(dados), `stats/${arquivo} deve ser um objeto município -> segmento.`);
  for (const [slugMun, porSegmento] of Object.entries(dados || {})) {
    const chave = `${uf}/${slugMun}`;
    exigir(chavesMunicipios.has(chave), `stats/${arquivo}: município ${chave} não está em municipios.json.`);
    exigir(porSegmento && typeof porSegmento === 'object' && !Array.isArray(porSegmento), `stats/${arquivo} ${chave}: registro inválido.`);
    for (const [slugSeg, reg] of Object.entries(porSegmento || {})) {
      const rotulo = `stats/${arquivo} ${chave}/${slugSeg}`;
      exigir(slugs.has(slugSeg), `${rotulo}: segmento desconhecido.`);
      if (!reg || typeof reg !== 'object' || Array.isArray(reg)) {
        exigir(false, `${rotulo}: registro inválido.`);
        continue;
      }
      for (const campo of ['a', 'm', 'ab', 'ba']) {
        exigir(Number.isInteger(reg[campo]) && reg[campo] >= 0, `${rotulo}: ${campo} deve ser inteiro >= 0.`);
      }
      if (Number.isInteger(reg.a) && Number.isInteger(reg.m)) {
        exigir(reg.m <= reg.a, `${rotulo}: matrizes (${reg.m}) superam os ativos (${reg.a}).`);
      }
      const sub = reg.sub && typeof reg.sub === 'object' && !Array.isArray(reg.sub) ? reg.sub : {};
      if (!reg.sub || typeof reg.sub !== 'object' || Array.isArray(reg.sub)) {
        exigir(false, `${rotulo}: sub deve ser um objeto.`);
      }
      const somaSub = Object.values(sub).reduce((total, valor) => total + (Number.isInteger(valor) ? valor : 0), 0);
      if (Number.isInteger(reg.a)) {
        exigir(somaSub === reg.a, `${rotulo}: soma das subclasses (${somaSub}) difere dos ativos (${reg.a}).`);
      }
      for (const [codigo, quantidade] of Object.entries(sub)) {
        exigir(/^\d{7}$/.test(codigo), `${rotulo}: subclasse com código inválido "${codigo}".`);
        exigir(Number.isInteger(quantidade) && quantidade > 0, `${rotulo}: quantidade inválida na subclasse ${codigo}.`);
        exigir(Boolean(subclasses[codigo]), `${rotulo}: subclasse ${codigo} sem nome em subclasses.json.`);
      }
      const ano = reg.ano && typeof reg.ano === 'object' && !Array.isArray(reg.ano) ? reg.ano : {};
      if (!reg.ano || typeof reg.ano !== 'object' || Array.isArray(reg.ano)) {
        exigir(false, `${rotulo}: ano deve ser um objeto.`);
      }
      const anoCompetencia = Number(meta.competencia?.slice(0, 4));
      for (const [anoSerie, quantidade] of Object.entries(ano)) {
        exigir(/^\d{4}$/.test(anoSerie), `${rotulo}: ano inválido "${anoSerie}".`);
        exigir(Number.isInteger(quantidade) && quantidade > 0, `${rotulo}: quantidade inválida no ano ${anoSerie}.`);
        exigir(Number(anoSerie) <= anoCompetencia, `${rotulo}: ano ${anoSerie} posterior à competência.`);
      }
      if (Number.isInteger(reg.ab)) {
        const somaAno = Object.values(ano).reduce((total, valor) => total + (Number.isInteger(valor) ? valor : 0), 0);
        exigir(somaAno >= reg.ab, `${rotulo}: aberturas na janela (${reg.ab}) superam a série anual (${somaAno}).`);
      }
    }
  }
}

if (problemas.length) {
  console.error(`\n[check-data] ${problemas.length} problema(s) encontrado(s):`);
  for (const problema of problemas.slice(0, 50)) console.error(`- ${problema}`);
  if (problemas.length > 50) console.error(`... e mais ${problemas.length - 50} problema(s).`);
  console.error('\nCorrija a ingestão ou os metadados antes de publicar.');
  process.exit(1);
}

console.log(
  `[check-data] ok: competência ${meta.competencia}, ${arquivos.length} UFs, ${slugs.size} segmentos, ${municipios.length} municípios${meta.sintetico ? ' (SINTÉTICO, só local)' : ''}.`,
);

// Dados dos EUA: opcionais, mas se existirem precisam estar completos e não podem ser sintéticos em produção.
const dirUs = path.resolve(process.env.INDICE_US_DATA_DIR || path.join(raiz, 'data-us'));
if (existsSync(path.join(dirUs, 'meta.json'))) {
  const metaUs = JSON.parse(readFileSync(path.join(dirUs, 'meta.json'), 'utf8'));
  if (!/^\d{4}$/.test(metaUs.ano || '')) erro('data-us/meta.json sem ano válido.');
  if (metaUs.sintetico && process.env.INDICE_ALLOW_SAMPLE !== '1') erro('Os dados dos EUA são SINTÉTICOS e não podem ser publicados.');
  for (const arq of ['counties.json']) if (!existsSync(path.join(dirUs, arq))) erro(`Arquivo ausente em data-us: ${arq}`);
  const statsUs = path.join(dirUs, 'stats');
  const estados = existsSync(statsUs) ? readdirSync(statsUs).filter((f) => f.endsWith('.json')) : [];
  if (!metaUs.sintetico && estados.length < 45) erro(`Só ${estados.length} estados em data-us/stats (esperado 51). A ingestão parece incompleta.`);
  const invalidos = [];
  for (const arquivo of estados) {
    const sigla = arquivo.slice(0, 2);
    const porCondado = lerJson(path.join(statsUs, arquivo));
    for (const [condado, porSeg] of Object.entries(porCondado)) {
      for (const [seg, reg] of Object.entries(porSeg)) {
        const onde = `${sigla}/${condado}/${seg}`;
        if (reg.e !== null && (!Number.isInteger(reg.e) || reg.e < 0)) invalidos.push(`${onde}: e inválido`);
        if (!Array.isArray(reg.sz) || reg.sz.length !== 6) invalidos.push(`${onde}: sz deve ter 6 faixas`);
        else if (reg.sz.some((v) => v !== null && (!Number.isInteger(v) || v < 0))) invalidos.push(`${onde}: faixa inválida`);
        else if (typeof reg.e === 'number' && reg.e > 0 && reg.sz.every((v) => v === 0)) invalidos.push(`${onde}: e>0 com todas as faixas em zero (ausência virou zero?)`);
      }
    }
  }
  if (invalidos.length) erro(`data-us com ${invalidos.length} registro(s) inválido(s): ${invalidos.slice(0, 8).join('; ')}`);
  console.log(`[check-data] EUA ok: ano ${metaUs.ano}, ${estados.length} estados${metaUs.sintetico ? ' (SINTÉTICO, só local)' : ''}.`);
} else {
  console.log('[check-data] sem dados dos EUA (data-us/): rotas /us ficam desligadas.');
}

// Dados do Reino Unido: opcionais, mas se existirem precisam estar completos e não podem ser sintéticos em produção.
const dirUk = path.resolve(process.env.INDICE_UK_DATA_DIR || path.join(raiz, 'data-uk'));
if (existsSync(path.join(dirUk, 'meta.json'))) {
  const metaUk = JSON.parse(readFileSync(path.join(dirUk, 'meta.json'), 'utf8'));
  if (!/^\d{4}$/.test(metaUk.ano || '')) erro('data-uk/meta.json sem ano válido.');
  if (metaUk.sintetico && process.env.INDICE_ALLOW_SAMPLE !== '1') erro('Os dados do Reino Unido são SINTÉTICOS e não podem ser publicados.');
  if (!existsSync(path.join(dirUk, 'authorities.json'))) erro('Arquivo ausente em data-uk: authorities.json');
  if (metaUk.serie !== 'NM_141_1') erro(`data-uk/meta.json deve declarar serie NM_141_1 (local units), não ${metaUk.serie ?? 'ausente'}.`);
  if (metaUk.unidade !== 'local units') erro(`data-uk/meta.json deve declarar unidade "local units", não ${metaUk.unidade ?? 'ausente'}.`);
  const autoridadesUk = JSON.parse(readFileSync(path.join(dirUk, 'authorities.json'), 'utf8'));
  if (!Array.isArray(autoridadesUk) || autoridadesUk.length < 300) erro('data-uk/authorities.json deve listar as autoridades locais.');
  const chavesUk = new Set((autoridadesUk || []).map((a) => `${a.nation}/${a.slug}`));
  const segmentosUk = new Set((metaUk.segmentos || []).map((s) => s.slug));
  const statsUk = path.join(dirUk, 'stats');
  const nacoes = existsSync(statsUk) ? readdirSync(statsUk).filter((f) => f.endsWith('.json')) : [];
  if (!metaUk.sintetico && nacoes.length < 4) erro(`Só ${nacoes.length} nações em data-uk/stats (esperado 4). A ingestão parece incompleta.`);
  let celulasUk = 0;
  for (const arquivo of nacoes) {
    const nacao = arquivo.replace(/\.json$/, '');
    const dados = JSON.parse(readFileSync(path.join(statsUk, arquivo), 'utf8'));
    for (const [slug, porSeg] of Object.entries(dados || {})) {
      const chave = `${nacao}/${slug}`;
      if (!chavesUk.has(chave)) erro(`data-uk/stats/${arquivo}: autoridade ${chave} fora de authorities.json.`);
      for (const [seg, reg] of Object.entries(porSeg || {})) {
        const rotulo = `data-uk ${chave}/${seg}`;
        if (!segmentosUk.has(seg)) erro(`${rotulo}: segmento desconhecido.`);
        if (!Number.isInteger(reg?.e) || reg.e <= 0) erro(`${rotulo}: e deve ser inteiro > 0.`);
        if (!Array.isArray(reg?.sz) || reg.sz.length !== 6) erro(`${rotulo}: sz deve ter 6 faixas.`);
        const vals = Array.isArray(reg?.sz) ? reg.sz : [];
        for (const v of vals) if (v !== null && (!Number.isInteger(v) || v < 0)) erro(`${rotulo}: faixa inválida ${v}.`);
        if (vals.every((v) => v === 0) && reg?.szStatus !== 'rounded') erro(`${rotulo}: e > 0 com todas as faixas zeradas; ausência não pode virar zero.`);
        if (reg?.szStatus !== undefined && !['complete', 'rounded', 'partial', 'suppressed', 'unavailable', 'not_applicable', 'invalid'].includes(reg.szStatus)) erro(`${rotulo}: szStatus inválido.`);
        celulasUk += 1;
      }
    }
  }
  console.log(`[check-data] UK ok: ano ${metaUk.ano}, ${nacoes.length} nações, ${autoridadesUk.length} autoridades, ${celulasUk} células${metaUk.sintetico ? ' (SINTÉTICO, só local)' : ''}.`);
} else {
  console.log('[check-data] sem dados do Reino Unido (data-uk/): rotas /uk ficam desligadas.');
}

// Países genéricos FR/IE/SG: opcionais, mas se existirem precisam seguir o
// schema de src/lib/paises.ts (um único meta.json, só células publicáveis).
const LOCALE_POR_PAIS = { fr: 'fr-FR', ie: 'en-IE', sg: 'en-SG' };
const METODOLOGIA_POR_PAIS = { fr: 'methodologie', ie: 'methodology', sg: 'methodology' };
const slugValido = (valor) => typeof valor === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(valor);
const serieValida = (valor) =>
  valor === undefined ||
  (Array.isArray(valor) &&
    valor.every(
      (item) =>
        (typeof item === 'number' && Number.isFinite(item) && item >= 0) ||
        (item &&
          typeof item === 'object' &&
          [item.e, item.n, item.valor, item.value, item.total, item.count, item.quantidade].some(
            (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0,
          )),
    )) ||
  (valor &&
    typeof valor === 'object' &&
    Object.values(valor).every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0));
for (const codigo of Object.keys(LOCALE_POR_PAIS)) {
  const dirPais = path.resolve(process.env[`INDICE_${codigo.toUpperCase()}_DATA_DIR`] || path.join(raiz, `data-${codigo}`));
  if (!existsSync(path.join(dirPais, 'meta.json'))) {
    console.log(`[check-data] sem dados de ${codigo.toUpperCase()} (data-${codigo}/): rotas /${codigo} ficam desligadas.`);
    continue;
  }
  const metaPais = lerJson(path.join(dirPais, 'meta.json'));
  const rotulo = `data-${codigo}/meta.json`;
  if (metaPais.sintetico && process.env.INDICE_ALLOW_SAMPLE !== '1') erro(`Os dados de ${codigo.toUpperCase()} são SINTÉTICOS e não podem ser publicados.`);
  if (String(metaPais.country || '').toLowerCase() !== codigo) erro(`${rotulo}: country deve ser "${codigo}" (maiúsculas aceitas).`);
  if (metaPais.locale !== LOCALE_POR_PAIS[codigo]) erro(`${rotulo}: locale deve ser "${LOCALE_POR_PAIS[codigo]}".`);
  if (Number.isNaN(Date.parse(metaPais.geradoEm || ''))) erro(`${rotulo}: geradoEm deve ser uma data ISO válida.`);
  if (!texto(metaPais.competencia)) erro(`${rotulo}: competencia é obrigatória.`);
  if (!texto(metaPais.fonte?.nome)) erro(`${rotulo}: fonte.nome é obrigatório.`);
  if (!/^https:\/\//.test(metaPais.fonte?.url || '')) erro(`${rotulo}: fonte.url deve ser uma URL https.`);
  const licenca = typeof metaPais.licenca === 'string' ? metaPais.licenca : metaPais.licenca?.nome;
  if (!texto(licenca)) erro(`${rotulo}: licenca é obrigatória.`);
  if (!texto(metaPais.unidade)) erro(`${rotulo}: unidade é obrigatória.`);
  if (!Number.isInteger(metaPais.minimo) || metaPais.minimo < 1) erro(`${rotulo}: minimo deve ser inteiro >= 1.`);
  if (!Array.isArray(metaPais.segmentos) || !metaPais.segmentos.length) erro(`${rotulo}: segmentos vazio.`);
  if (!Array.isArray(metaPais.regioes) || !metaPais.regioes.length) erro(`${rotulo}: regioes vazio.`);
  const segmentosPais = new Set();
  for (const seg of metaPais.segmentos || []) {
    if (!slugValido(seg?.slug) || !texto(seg?.nome)) erro(`${rotulo}: segmento inválido ${JSON.stringify(seg?.slug)}.`);
    if (segmentosPais.has(seg.slug)) erro(`${rotulo}: segmento duplicado ${seg.slug}.`);
    segmentosPais.add(seg.slug);
    const codigoSeg = Array.isArray(seg.codigo) ? seg.codigo.join(',') : seg.codigo;
    if (!texto(String(codigoSeg ?? ''))) erro(`${rotulo}: segmento ${seg.slug} sem codigo.`);
  }
  const regioesPais = new Set();
  for (const regiao of metaPais.regioes || []) {
    if (!slugValido(regiao?.slug) || !texto(regiao?.nome)) erro(`${rotulo}: região inválida ${JSON.stringify(regiao?.slug)}.`);
    if (regiao.slug === METODOLOGIA_POR_PAIS[codigo]) erro(`${rotulo}: região ${regiao.slug} colide com a rota de metodologia.`);
    if (regioesPais.has(regiao.slug)) erro(`${rotulo}: região duplicada ${regiao.slug}.`);
    regioesPais.add(regiao.slug);
  }
  let celulasPais = 0;
  for (const [regiao, porSeg] of Object.entries(metaPais.stats || {})) {
    if (!regioesPais.has(regiao)) erro(`${rotulo}: stats de região desconhecida ${regiao}.`);
    for (const [seg, reg] of Object.entries(porSeg || {})) {
      const onde = `${rotulo} ${regiao}/${seg}`;
      if (!segmentosPais.has(seg)) erro(`${onde}: segmento desconhecido.`);
      if (!Number.isInteger(reg?.e) || reg.e < metaPais.minimo) erro(`${onde}: e deve ser inteiro >= minimo (só células publicáveis).`);
      for (const campo of ['anos', 'faixas', 'top']) {
        if (!serieValida(reg?.[campo])) erro(`${onde}: ${campo} fora do schema (mapa ou lista de valores >= 0).`);
      }
      celulasPais += 1;
    }
  }
  if (!celulasPais) erro(`${rotulo}: stats sem nenhuma célula publicável.`);
  console.log(
    `[check-data] ${codigo.toUpperCase()} ok: competência ${metaPais.competencia}, ${regioesPais.size} regiões, ${segmentosPais.size} segmentos, ${celulasPais} células${metaPais.sintetico ? ' (SINTÉTICO, só local)' : ''}.`,
  );
}
