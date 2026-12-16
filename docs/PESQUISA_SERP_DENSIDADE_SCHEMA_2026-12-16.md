# Pesquisa SERP + densidade + schema — Índice Filtra.AI (2026-12-16)

Pesquisa offline, custo zero, somente leitura. Não altera produção, coortes T/C
(até 23/12), sitemaps, noindex nem purge. Aplicação de qualquer item: só
pós-23/12 e com autorização de Lucas. Posição do Filtra citada apenas dos
dados GSC já coletados (30.221 indexadas; 60.012 detectadas não indexadas;
28d: 276 cliques / 28.984 imp / CTR 1,0% / pos 12,4; `/indice/<UF>/<cidade>/supermercados`
pos 7–12, CTR 0–1,5%; "supermercado" 1.461 imp, CTR 0,2%, pos 9,6;
"restaurantes" 111 imp, CTR 0%, pos 6,4). ItemList JSON-LD já mergeado (#330).

## 1. Raio-X SERP (browser.search, 16/12/2026)

Consultas: `supermercados Santa Fé do Sul SP`, `supermercado Lagoa Santa MG`,
`melhores restaurantes Santa Fé do Sul avaliações`.
Limite do método: a ferramenta retorna sobretudo fichas de lugar (place cards)
e resultados orgânicos misturados; não é a SERP do Google renderizada nem
mede posição do Filtra. Serve para identificar *tipos* de resultado e
atributos exibidos, não ranking.

Top 5 tipos de resultado observados:

1. **Ficha local da entidade** (dominante nas 3 consultas): nome, endereço
   completo, telefone, horário por dia, "aberto agora", categoria, distância,
   coordenadas/mapa. É o formato que responde à intenção transacional local.
2. **Perfil social da empresa** (Facebook/Instagram): aparece como destino
   da ficha quando não há site próprio; traz descrição, ofertas, WhatsApp.
3. **Site oficial da marca/rede** (ex.: redes de supermercado com loja na
   cidade): ganha quando existe; reforça endereço/horário da unidade.
4. **Agregador com avaliação real** (ex.: delivery listando restaurantes da
   cidade; diretório de reviews com nota Google e nº de avaliações,
   ex. "4,60 (387 reviews)", ranking "#20 de 59"): único tipo "lista" que
   aparece — e aparece ancorado em nota/contagem de avaliações reais.
5. **Link-in-bio / página simples do negócio** (linktr.ee, site gerado):
   substitui site oficial em negócios pequenos.

Atributos vencedores exibidos: endereço, horário/aberto-agora, telefone,
categoria, nível de preço ($), nota + nº de avaliações (quando existe),
ofertas/cardápio, mapa/distância. Fotos não foram verificáveis nesta
ferramenta. Nenhum diretório genérico cidade×segmento sem dados de entidade
apareceu no topo: a intenção "supermercado(s) + cidade" é atendida pela
ficha local, não por página de contagem. Isso é coerente com o GSC: posição
7–12 com CTR 0–1,5% — a página do Índice está na primeira página, mas o
clique vai para quem mostra a entidade.

Conclusão SERP: o Índice não compete pela mesma intenção transacional sem
dados de entidade. O espaço defensável é a intenção informacional/estatística
("quantos X tem em Y", aberturas/baixas, ranking entre cidades, fonte
oficial) — que o título atual já mira — e AEO/GEO (resposta citável).

## 2. Inventário de densidade real

Método: contagem completa (não amostragem) dos arquivos de dados em
`origin/main` (84b9eb1, pós-#332), somente leitura:
`indice/data/stats/*.json` (BR), `data-us/stats`, `data-uk/stats`,
`meta.json` com `stats` embutido (FR/SG/IE). Célula publicada = célula com
contagem ≥ mínimo do país (regra em `src/lib/data.ts`/`paises.ts`).
Total de URLs dado: 158.736. Limites: hubs (UF/cidade/segmento/rankings/
metodologia) estimados por diferença URLs − células publicadas; não medi
texto renderizado página a página.

| País | URLs | Células publicadas | Hubs/outras (dif.) | Mediana da célula |
|---|---|---|---|---|
| BR | 28.853 | 23.566 | 5.287 | 31 ativos |
| US | 91.497 | 88.683 | 2.814 | 25 |
| UK | 31.335 | 30.968 | 367 | 30 |
| FR | 5.323 | 5.220 | 103 | 626 |
| SG | 944 | 914 | 30 | 145 |
| IE | 784 | 756 | 28 | 48 |
| **Total** | **158.736** | **150.107** | **8.629 (5,4%)** | — |

Distribuição das células publicadas por tamanho (BR/US/UK, mínimo 10):

- **10–19 estabelecimentos: 52.403 células** (BR 7.678 = 32,6%; US 35.303 =
  39,8%; UK 9.422 = 30,4%) — 34,9% das células, ~33% de todas as URLs.
  São as páginas mais finas: contagem pequena, pouca variação real entre
  páginas vizinhas; o texto é majoritariamente template com números trocados.
- 20–49: 47.729 (31,8% das células BR/US/UK somadas ao recorte).
- 50–199: 33.336. 200+: 10.249 (6,8% das células totais).
- FR/SG/IE têm mínimos altos (200/60/20) e medianas altas: densidade
  estruturalmente melhor, mas são só 6.890 células (4,6%).

Riqueza de campos (BR, 23.566 células): 70,6% têm aberturas>0, baixas>0,
série anual ≥5 anos e ≥2 subclasses ("ricas" no dado agregado); 2.018 sem
aberturas, 4.917 sem baixas, 2.061 com subclasse única. US: `emp`
(empregados) presente em 100%, mas faixa de tamanho (`sz`) completa em só
127 de 88.683 (99,9% parcial/indisponível). UK: `sz` completo 55%,
arredondado 45%.

**Achado central: não existe dado de entidade em nenhum país.** Os registros
são só contagens agregadas — BR `{a, m, ab, ba, ano, sub}`, US `{e, emp, sz}`,
UK `{e, sz}`, FR/SG/IE `{e, anos}`. Sem nome, endereço, telefone, horário,
nota, foto ou preço de estabelecimento algum. Portanto "dados próprios
suficientes" hoje = estatística agregada própria (real, de fonte oficial),
não conteúdo local por entidade. Estimativa honesta: ~150 mil páginas têm
número próprio verificável; ~52 mil (faixa 10–19) têm número próprio mas
pouco além disso — candidatas naturais a consolidação/priorização futura
(decisão pós-23/12, fora das coortes); hubs (8,6 mil) concentram o maior
valor por página.

## 3. Schema / CTR — campos reais disponíveis

Schema atual (`indice/src/lib/seo.tsx`): Organization, Dataset (com
`isBasedOn` = URL da fonte), BreadcrumbList, FAQPage, ItemList (#330),
Place/PostalAddress (só país/região), PropertyValue. Não há LocalBusiness
nem AggregateRating — corretamente.

- **LocalBusiness: não aplicar.** Exige entidade real com nome/endereço;
  o Índice não tem nenhuma. Inventar seria dado falso e risco de ação
  manual. Só faria sentido se um dia houver cadastro de entidades reais
  (ex.: clientes Filtra com consentimento), página por entidade.
- **AggregateRating: não aplicar.** Só com avaliação real coletada, sem
  gating (regra do Filtra: convite Google idêntico notas 1–5; WhatsApp só
  recuperação/pendência). Contagem de CNPJ não é avaliação. Nota de
  terceiros (Google) republicada como própria também não.
- **Aplicável com dados reais (pós-23/12):** manter Dataset/FAQ/ItemList;
  enriquecer `PropertyValue`/`variableMeasured` do Dataset da célula com os
  campos que já existem (ativos, matrizes/filiais, aberturas, baixas,
  participação UF/BR, ranking) para leitura por IA; `dateModified` =
  competência; `spatialCoverage` com município/UF reais.
- **Título/CTR:** o template BR já foi ajustado para intenção
  ("Quantos <segmento> tem em <cidade> (UF)? N ativos", descrição liderando
  com número+ranking+aberturas/baixas+fonte). Não propor novo título sem
  medir o efeito deste (coortes até 23/12). Próxima variável testável
  pós-23/12, uma por vez: incluir aberturas no título onde `ab` é alto, ou
  ano da competência — medir CTR nas páginas pos 7–12 antes/depois.
- **Conteúdo que o dado sustenta e a SERP premia:** ranking entre cidades
  (já existe), série anual, subclasses, aberturas/baixas — aprofundar hubs
  e células 200+ antes de multiplicar páginas finas.

## Próxima fatia proposta (aguardando Lucas, pós-23/12)

1. Medir CTR pós-título atual nas páginas pos 7–12 (leitura GSC agendada).
2. Priorizar hubs + células ≥200 (10.249) para enriquecimento
   Dataset/PropertyValue e links internos; faixa 10–19 (52.403) só após
   decisão explícita sobre consolidação — sem noindex/purge por esta pesquisa.
3. Nenhum LocalBusiness/AggregateRating até existir entidade/avaliação real.
