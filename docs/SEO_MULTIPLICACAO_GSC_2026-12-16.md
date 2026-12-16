# Multiplicação dos números do GSC — plano e medição de 2026-12-16

Objetivo (Lucas, 16/12/2026): multiplicar os números do Google Search Console
do Filtra.AI, com pró-atividade e sem esperar por ele. Decisões rotineiras
passam pelo GPT no GitHub. Regras que não se sacrificam por URLs: WhatsApp
exclusivamente para recuperação e resolução de pendências; nenhuma promessa
sem lastro; página nova só com demanda individual comprovável.

## Medição de 16/12 — o que foi e o que não foi medido

Baseline relatado por Lucas em 12/12: ~29,7 mil URLs indexadas, índice de
158.736 URLs em 6 países, gargalo = orçamento de crawl.

Não medido nesta rodada (nenhum número estimado): URLs indexadas,
impressões/cliques/CTR/posição, páginas e consultas principais, cobertura,
status dos sitemaps no GSC e relatório Generative AI. Motivo exato: o conector
Ryze AI retornou `not_connected` em 16/12 e a leitura do GSC logado exige o
navegador com o login Google salvo em 16/12, fora do alcance desta frente.
A coleta fica para a próxima janela com navegador ou para exportação CSV
analisada por `npm run seo:gsc:analyze` (ver `docs/GSC_ANALISE_CSV.md`).

Verificado publicamente em 16/12 (produção, somente leitura):

- `robots.txt` lista 4 sitemaps: `/sitemap-index.xml`, `/sitemap.xml`,
  `/sitemap-comercial.xml` e `/indice/sitemap-index.xml`.
- `/sitemap-index.xml` lista o leaf principal, o comercial e 20 shards do
  Índice por país (br-0..2, us-0..9, uk-0..3, fr-0, ie-0, sg-0) — 6 países,
  coerente com o baseline.
- `/sitemap-comercial.xml` serve as 10 URLs do Lote A com lastmod 2026-12-15
  (a comprovação de produção pedida pelo GPT; a correção P0/P1 segue no
  PR #316, frente separada).
- A home não linkava `/saloes` (página-mãe do Lote A) em nenhum ponto, embora
  linke `/restaurantes` e `/clinicas` em "Soluções por segmento"; e a seção
  SEO da home duplicava `/gestao-de-feedback` e `/avaliacoes-google`.

## Plano priorizado (impacto/esforço/risco)

1. **Links internos para o cluster comercial (esta fatia).** Home passa a
   linkar `/saloes` nos segmentos e troca os dois links duplicados da seção
   SEO por `/pendencias-whatsapp-clientes` e
   `/como-pedir-avaliacao-google-sem-review-gating`. Evidência: órfã de home
   + duplicados acima. Risco baixo, sem copy nova de promessa.
2. **Coleta GSC real e comparação com baseline.** Com navegador logado ou CSV:
   indexadas vs ~29,7 mil, crawl stats, validações 404/5xx, indexadas por
   país vs 158.736, Generative AI como baseline inicial. Sem isso, qualquer
   "multiplicação" é chute; é o gargalo de medição, não de código.
3. **CTR onde já há impressão.** Rodar `seo:gsc:analyze` nos CSVs de Páginas
   e Consultas: posições 1–7 com CTR baixo e 8–30 com impressão relevante
   viram fila de título/descrição/link interno, uma hipótese por página.
4. **Crawl budget do Índice.** Baseline diz gargalo de crawl, não de erro.
   Priorizar descoberta das células com mais estabelecimentos e hubs por
   país (links recíprocos já são gate no runbook), antes de gerar URL nova;
   shard novo só com demanda comprovável por país/segmento.
5. **Expansão comercial por demanda.** Próximo lote só após os 28 dias do
   Lote A contados da comprovação do sitemap em produção (16/12) e com
   demanda individual por página registrada, conforme revisão do GPT
   (Holy-Of-Holies#8). Nada de escalar cluster sem essa evidência.
6. **Higiene de sitemaps no GSC.** Confirmar no painel que o índice central
   `/sitemap-index.xml` é o submetido e está lido sem erro; os demais
   sitemaps do robots são compatibilidade, não substituem o central
   (`SEO_INDEXING_RUNBOOK.md`).

## Fora de escopo aqui

Correção P0/P1 do Lote A (PR #316), merge/deploy, submissão manual de URLs e
qualquer página nova sem demanda comprovável.
