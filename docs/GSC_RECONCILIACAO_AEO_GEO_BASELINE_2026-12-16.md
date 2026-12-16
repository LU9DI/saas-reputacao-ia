# Reconciliação GSC + baseline AEO/GEO — 2026-12-16 (gates 3 e 4)

Documento de medição. Nenhuma remoção, noindex em massa ou poda é proposta
ou executada aqui; custo zero; nenhum segredo. Fontes: coleta GSC de
16/12/2026 (propriedade filtraai.com), PRs #318/#319/#320/#325 mergeados,
`docs/DEPLOY_FATIADO_INDICE_2026-12-16.md` e código do repo na main
`1b0bda16` (merge do #325).

## Gate 3 — Reconciliação: 158.736 URLs × GSC

### Universo declarado (sitemaps)

Índice central com 158.736 URLs descobertas. O gerador reproduz a conta
por país (PR #318, atualização 16/12): BR 28.853 + US 91.497 + UK 31.335 +
FR 5.323 + SG 944 + IE 784 = **158.736** (fecha exato). Shards do Índice:
20 (br-0..2, us-0..9, uk-0..3, fr-0, ie-0, sg-0), além do leaf principal e
do comercial (10 URLs do Lote A); `robots.txt` declara 4 sitemaps
(verificado em produção em 16/12, `docs/SEO_MULTIPLICACAO_GSC_2026-12-16.md`).

### Universo conhecido pelo GSC (cobertura, 16/12)

| Estado | URLs |
| --- | ---: |
| Indexadas | 30.221 |
| Não indexadas | 63.814 |
| **Total conhecido** | **94.035** |

Não indexadas por motivo: 60.012 "detectada, mas não indexada" + 2.535
(404) + 550 "rastreada, mas não indexada" + 260 (5xx) = 63.357; restam
**457** em outros motivos não detalhados nesta coleta.

### Leitura reconciliada

- 158.736 (sitemap) − 94.035 (cobertura) = **64.701 URLs ainda fora do
  relatório de cobertura**. Ressalva: a cobertura inclui URLs fora do
  sitemap (ex.: os 404 legados), então 64.701 é piso aproximado do que o
  Google ainda não processou, não uma diferença exata de conjuntos.
- Gargalo é descoberta/rastreamento, não qualidade declarada: 60.012
  detectadas aguardam crawl e ~64,7 mil nem entraram na cobertura.
  Indexadas são 19,0% do universo do sitemap (30.221/158.736) e 32,1% do
  conhecido (30.221/94.035).
- 404 (2.535): corrigidos no PR #325 (301 para a equivalente real em
  `/us/*`, `/uk/*`, `/rankings/*` sem `/indice/` e preventivos fr/ie/sg;
  maioria já redirecionava desde 06/12). Saem da cobertura no recrawl;
  nenhuma URL removida.
- Export × sitemap: a divergência histórica (43.920 HTML medidos em 09/12,
  antes de FR/IE/SG) foi fechada na conta do gerador (158.736 HTML +
  120.350 gêmeas Markdown BR+US ≈ 279 mil arquivos, ~15 fatias). Pendente
  apenas o `manifest.json` real do próximo export, gate já registrado no
  plano fatiado — estimativa não substitui manifest.

### Origem provável dos 260 (5xx)

Dois números distintos, sem mistura: **260** é o total de URLs no motivo
5xx da cobertura; **59%** é a fração de respostas 5xx nas 217.015
solicitações de rastreamento em 90 dias (200 = 38%, tempo médio 310 ms).

Causa com evidência no código: `infra/cloudflare/filtra-indice-proxy.js`
protege a cota Free do Render acordando a origem só na janela **03–05
UTC**; fora dela, página em cache responde 200 (`x-indice-proxy:
frozen-cache`) e URL nunca vista recebe **503** (`frozen-miss`, linhas
281–345). Com 158 mil URLs e cache por PoP, a cauda longa recebia 503
~22h/dia — exatamente o perfil que gera "detectada não indexada" em massa
e 5xx histórico na cobertura.

Mitigações já mergeadas/deployadas, a validar na próxima leitura:
cache Cloudflare de descoberta/assets/comerciais e HEAD servido do cache
sem acordar origem (PR #319) e piloto hub+IE com amostra 60/60 em 200.
Critério de confirmação: queda do % de 5xx no rastreamento (meta <5% do
plano fatiado) e redução dos 260 no recrawl, sem alta de 404. Se não cair,
a hipótese está errada e reabre-se o diagnóstico — sem remoção de URLs.

## Gate 4 — Baseline AEO/GEO repetível

Baseline anterior: `docs/SEO_AEO_GEO_BASELINE_2026-11-06.md` (método sem
consultas verbatim e números pré-Índice de 6 países). Este documento fixa
as consultas e o ponto de partida de 16/12. **Nenhuma citação é afirmada**:
a primeira rodada datada ainda não foi executada.

### Fontes citáveis verificadas no repo/produção

- `frontend/public/llms.txt` e `llms-full.txt` sincronizados (PR #320),
  variantes en/es/zh e `llms.txt` do Índice; regra do WhatsApp
  (exclusivamente recuperação/pendências) incluída.
- `frontend/src/app/robots.ts`: crawlers de IA explicitamente permitidos
  (OAI-SearchBot, ChatGPT-User, PerplexityBot, Claude-SearchBot, GPTBot,
  ClaudeBot, Google-Extended, CCBot etc.), `/api/` bloqueado.
- JSON-LD nas páginas comerciais/blog (Organization, WebSite,
  SoftwareApplication, BreadcrumbList, WebPage, FAQPage, BlogPosting na
  amostra de 06/11) e gêmeas Markdown geradas no build.
- Validação: `seo:validate` ok no PR #320 (27 canonical, 26 hreflang, 133
  literais de sitemap).

### Baseline medido (GSC Generative AI, 28 dias até 16/12)

**34 cliques, 1.452 impressões, CTR 2,3%.** É o ponto zero comparável;
desempenho geral 28 dias: 276 cliques, 28.984 impressões, CTR 1,0%,
posição média 12,4.

### Consultas fixas (não alterar sem registrar a troca)

PT: 1) "o que é gestão de reputação online"; 2) "como responder avaliação
negativa no Google"; 3) "como pedir avaliação no Google sem review
gating"; 4) "como coletar feedback de clientes pelo WhatsApp"; 5)
"software de gestão de reputação para clínicas"; 6) "o que é a Filtra.AI".
EN: 7) "how to ask customers for Google reviews without review gating";
8) "online reputation management software for small business"; 9) "what is
Filtra.AI". ES: 10) "cómo pedir reseñas en Google sin review gating"; 11)
"software de gestión de reputación online"; 12) "qué es Filtra.AI".

### Método por rodada (7/28/60 dias a partir de 16/12)

1. Executar cada consulta uma vez por engine: Google AI Overviews/AI Mode,
   ChatGPT Search, Gemini, Perplexity, Bing Copilot. Sem conta paga.
2. Registrar por consulta × engine: data, citado (sim/não), URL oficial
   citada, fontes usadas, descrição correta (sim/não) e captura (texto;
   imagem quando possível). Sem captura = observação, não métrica.
3. Métricas da rodada: taxa de citação (citado/60 execuções), taxa de URL
   oficial citada e precisão da descrição. Comparar só entre rodadas com
   as mesmas consultas e engines.
4. Cruzar com o GSC Generative AI da mesma janela (cliques/impressões/CTR)
   sem atribuir causalidade a uma rodada isolada.

## Pendências registradas (sem ação automática)

- Manifest real do próximo export do Índice (gate do plano fatiado).
- Primeira rodada AEO/GEO datada com as 12 consultas acima.
- Leitura GSC de 7/28 dias: 5xx, detectadas, indexadas e Generative AI
  contra os números deste documento.
