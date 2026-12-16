# Descoberta segmentada e coortes T/C — Dia 0: 2026-12-16T20:50Z

Sequência aprovada pelo GPT (direção arquitetural): primeiro consolidar a
descoberta, depois medir indexação e desempenho orgânico. Sem critérios
adicionais além da ordem. Próxima alavanca (Gemini Agent): converter descoberta
em indexação/clique diagnosticando onde a coorte T trava — rastreada não
indexada por baixa diferenciação vs. impressão com CTR baixo — e enriquecer
entidade/snippet antes de abrir novas rotas.

## Partição publicada (PR #331, merge 7fb3d22)

158.736 URLs canônicas = hubs-core 1.000 + entities-tier1 18.764 + longtail
138.972 (BR 28.853, US 91.497, UK 31.335, FR 5.323, IE 784, SG 944). Shards por
país intactos; folhas segmentadas são aditivas. Tier1 = top 12,5% das células
de cada país por completude, com trava anti-página-fina (score >= 50): 100.018
células finas (score < 50) ficaram fora do tier1 e dos links relacionados.
Sem noindex em massa, sem purge amplo, sem priority/changefreq; lastmod é o
real (geração da base/alteração registrada).

## Coortes fixas (2.000 URLs cada, Dia 0 = 2026-12-16T20:50Z)

- `coorte-t-tier1.txt`: amostra sistemática estratificada por país das 18.764
  URLs entities-tier1 publicadas (BR 314, US 1.181, UK 413, FR 70, IE 10, SG 12).
- `coorte-c-longtail.txt`: amostra sistemática estratificada por país das
  131.343 células longtail (BR 314, US 1.182, UK 413, FR 69, IE 10, SG 12).
- Seleção determinística: URLs ordenadas, passo sistemático dentro de cada
  país, cotas proporcionais (maior resto). Listas congeladas neste diretório;
  não regenerar após o Dia 0. Interseção T∩C = 0.
- O status Dia 0 de cada URL (descoberta/rastreada não indexada/indexada) é
  medido no GSC na primeira coleta; a coorte T não pressupõe status — ela é a
  camada tier1 cuja conversão descoberta→indexação será diagnosticada.

## Método de medição (7 e 28 dias)

Janelas datadas a partir do Dia 0: Dia 7 = 2026-12-23, Dia 28 = 2027-01-13
(coletas no GSC com a janela fechada anterior a cada data).

Por coorte e por camada (hubs-core/entities-tier1/longtail), registrar:
1. Indexação: % indexadas, % descobertas não indexadas, % rastreadas não
   indexadas, duplicatas/canonical alternativo, erros 4xx/5xx (meta: zero
   regressão de canonical/4xx/5xx/domínio).
2. Desempenho: impressões, cliques, CTR e posição média (T vs. C).
3. ItemList sem erros (validação de dados estruturados nas páginas de ranking).
4. Telemetria Bearer intacta (contagem de uso legado do JWT fase 2 sem queda
   atribuível a esta fatia).

Estimador: difference-in-differences — (T_Dia28 − T_Dia0) − (C_Dia28 − C_Dia0)
para taxa de indexação e para impressões/CTR por URL, com o Dia 7 como leitura
intermediária de direção (sem decisão). Diagnóstico da trava da coorte T:
se rastreada-não-indexada dominar, é diferenciação/entidade (enriquecer
entidade/snippet); se houver impressão com CTR baixo, é snippet/título.
Nenhuma rota nova antes desse diagnóstico.
