# Plano de deploy fatiado do Índice — 2026-12-16

Status: **aguardando aprovação de Lucas e validação técnica do GPT**.
Nada foi deployado. Render e proxy atuais seguem intactos.

## Objetivo e evidência (GSC, 16/12/2026, propriedade filtraai.com)

Multiplicar os números do GSC removendo o gargalo de rastreamento:

- Indexadas: 30.221; não indexadas: 63.814, das quais 60.012
  "detectada, mas não indexada", 2.535 (404), 550 rastreada não
  indexada, 260 (5xx).
- Desempenho 28 dias: 276 cliques, 28.984 impressões, CTR 1,0%,
  posição média 12,4. Generative AI: 34 cliques, 1.452 impressões,
  CTR 2,3%.
- Rastreamento 90 dias: 217.015 solicitações; respostas 5xx 59%,
  200 38%; tempo médio 310 ms.
- Sitemaps processados; índice central com 158.736 URLs descobertas.

Causa dos 5xx (evidência no repo): `infra/cloudflare/filtra-indice-proxy.js`
só acorda o Render Free na janela 03–05 UTC. Fora dela, página em cache
responde 200 e URL nunca vista recebe 503 (`x-indice-proxy: frozen-miss`).
Com 158 mil URLs e cache por PoP, a cauda longa recebe 503 ~22h/dia.
Verificação somente leitura em 16/12 (~14:16 UTC): página popular
`/indice/sp/sao-paulo`, sitemap e robots.txt responderam 200 (cache/KV).

## Arquitetura alvo (já preparada no repo)

Export estático fatiado em Workers Static Assets, conforme
`indice/cloudflare/README.md`:

1. `npm run build:static` (`INDICE_STATIC_EXPORT=1 next build`) pré-renderiza
   HTML + gêmeas Markdown + llms + sitemaps. Sem a flag, Render/ISR segue
   como hoje.
2. `npm run cloudflare:slices` agrupa por geografia (UF/estado/região) em
   fatias de até 19.000 arquivos e gera `.cloudflare-slices/wrangler.<fatia>.jsonc`
   + `manifest.json`.
3. Deploy por fatia: `wrangler deploy -c .cloudflare-slices/wrangler.<fatia>.jsonc`.
   Rotas específicas por UF/estado vencem o curinga `/indice/*` do hub e a
   rota atual do `filtra-indice-proxy`.

Medição existente (09/12/2026, competência 2026-10): 87.850 páginas
(43.920 HTML + 43.920 gêmeas + llms/sitemaps), 87.864 arquivos,
2.532,9 MiB, build ~35 min; 6 fatias: hub (526 arquivos) + geo-1..5
(11.378–18.994 arquivos).

**Divergência a reconciliar antes do piloto (gate):** o export medido tem
43.920 HTML, mas o sitemap central declara 158.736 URLs. Antes de qualquer
deploy, o `manifest.json` do export da competência vigente precisa fechar
conta com o sitemap: toda URL do sitemap ou está no export, ou sai do
sitemap, ou fica explicitamente no caminho antigo. Nenhuma URL some em
silêncio.

## Fatias e ordem

- **hub**: raiz, metodologia, rankings, `llms.txt`, sitemaps, `_next` e o
  Worker fino (`indice/cloudflare/indice-hub-worker.mjs`): redirect de UF
  maiúscula, negociação Markdown do hub, 404 sem cache. Rota curinga
  `/indice/*` como fallback.
- **geo-1..N**: assets puros, sem script, agrupados por geografia
  (`br:<uf>`, `us:<estado>`, `uk/fr/ie/sg:<regiao>`), subdivididos por
  localidade quando passam do teto. Headers das gêmeas via `_headers`
  gerado (`X-Robots-Tag: noindex`, `Content-Type`).
- Ordem proposta: hub + uma fatia geo piloto primeiro; depois as demais
  geo em ordem crescente de tráfego GSC (menor risco primeiro), uma por
  janela, validando cada uma antes da seguinte. A composição exata de cada
  fatia sai do `manifest.json` do export aprovado e é anexada ao checklist
  antes do deploy.

## Piloto

Escopo: hub + a menor fatia geo que contenha páginas com impressão no GSC.

Critérios de sucesso mensuráveis (todos obrigatórios para avançar):

- Amostra de ≥50 URLs da fatia (hub, cidade, segmento, gêmea `.md`,
  URL inexistente): status esperado (200/404), sem 503 fora da janela
  03–05 UTC, em pelo menos 2 horários distintos fora da janela.
- Canonical do HTML idêntico ao atual; gêmeas com `X-Robots-Tag: noindex`;
  hreflang inalterado onde existir.
- Sitemaps respondendo 200 e consistentes com as URLs servidas; robots.txt
  inalterado.
- Sem regressão nos testes do repo (`cloudflare-slices.test.mjs`,
  `indice-hub-worker.test.mjs` e suíte SEO aplicável) e checks do PR verdes.
- 7 dias de leitura GSC da fatia: 5xx do host em queda e nenhuma alta de
  404 atribuível à fatia.

Se qualquer critério falhar: rollback da fatia (abaixo) e pausa para
diagnóstico, sem avançar às demais.

## Checklist por fatia (deploy só após gates)

Pré-deploy:

- [ ] Export da competência vigente gerado; `manifest.json` reconciliado
      com o sitemap (gate de divergência acima).
- [ ] Fatia ≤19.000 arquivos; maior arquivo ≤25 MiB; wrangler ≥4.34.0.
- [ ] Testes de slices/hub verdes; diff de rotas revisado pelo GPT.
- [ ] Aprovação explícita de Lucas para esta fatia (gate).

Deploy e validação rota a rota:

- [ ] `wrangler deploy -c .cloudflare-slices/wrangler.<fatia>.jsonc` em
      janela combinada, com responsável nomeado e Lucas ciente.
- [ ] Amostra de URLs: status, canonical, hreflang, headers das gêmeas,
      404 sem cache, redirect de UF maiúscula (hub).
- [ ] Sitemap da fatia/país 200 e consistente; robots.txt conferido.
- [ ] Repetir a amostra fora da janela 03–05 UTC (prova anti-503).
- [ ] Registrar resultado e horários na issue #315.

Pós-deploy:

- [ ] Leitura GSC em 7 e 28 dias (métricas abaixo).
- [ ] Só então liberar a próxima fatia.

## Rollback

Por fatia, sem desligar Render nem proxy: remover/desativar as rotas da
fatia no Cloudflare devolve o tráfego ao `filtra-indice-proxy` atual
(cache + janela), que permanece no ar durante todo o plano. Render e proxy
só são desligados após todas as fatias validadas e leitura GSC de 28 dias
sem regressão — decisão separada de Lucas (gate).

## Riscos e mitigação

- **Limites Workers Static Assets (Free):** 20.000 arquivos por Worker e
  25 MiB por arquivo; requisição a asset estático é gratuita/ilimitada e
  não invoca script. Fonte: documentação oficial Cloudflare Workers,
  "Limits" (developers.cloudflare.com/workers/platform/limits) e
  `indice/scripts/lib/cloudflare-slices.mjs` (`MAX_ARQUIVOS_FREE = 20_000`,
  teto de fatia 19.000). Mitigação: margem de 1.000 arquivos/fatia e
  conferência no manifest.
- **Tamanho de upload:** total medido 2.532,9 MiB em 6 fatias; deploy fatia
  a fatia, fora de horário de pico, com retry seguro (asset imutável por
  versão).
- **Cache:** HTML estático pode ficar velho entre competências; publicação
  mensal repete build + slices + deploy, como já documentado. Headers de
  cache conferidos na amostra.
- **URLs órfãs / divergência export × sitemap:** gate de reconciliação
  antes do piloto; nenhuma URL some sem decisão registrada.
- **404 atuais (2.535 no GSC):** inventariar origem antes do piloto;
  URL que hoje é 404 não pode virar 200 vazio nem o contrário sem registro.
- **Negociação Markdown geográfica:** não roda em asset puro (é o que
  mantém custo zero); gêmea explícita `/indice/md/...` continua via
  `llms.txt`. Ligar `run_worker_first` custa invocações (teto Free
  100 mil/dia) — só com decisão de Lucas (gate).
- **RSC/prefetch:** `.txt` do Next descartados no fatiamento; navegação
  interna vira carregamento completo do HTML. Aceito e documentado.

## Custo esperado

Zero no desenho atual: assets estáticos no plano Free, sem invocação de
script nas fatias geo; hub é Worker fino dentro do teto Free. Fontes:
`indice/cloudflare/README.md` e documentação oficial de limites acima.
Qualquer custo (plano pago, `run_worker_first`, alargar janela do Render)
é gate de Lucas.

## Métricas GSC e prazos de leitura

Baseline 16/12/2026 acima. Acompanhar por fatia e no total:

- % de respostas 5xx no rastreamento (meta: sair de 59% para <5%).
- Indexadas (30.221) e "detectada, mas não indexada" (60.012).
- 404 (2.535) sem alta atribuível ao deploy.
- Cliques/impressões/CTR/posição 28 dias e Generative AI.
- Leituras: 7 dias pós-piloto, 28 dias pós-piloto, e a cada fatia;
  medição de 28 dias do Lote A comercial segue contando da comprovação do
  sitemap comercial em produção, sem mistura com este plano.

## Gates — decisões que só Lucas aprova

1. Aprovar este plano e o piloto (hub + 1 fatia geo).
2. Aprovar cada fatia seguinte após a leitura da anterior.
3. Qualquer custo: plano pago, `run_worker_first`, alargar janela Render.
4. Desligar Render/proxy ao final, após validação completa + 28 dias.
5. Merge deste PR e de qualquer PR do plano, conforme rotina definida
   por Lucas (GPT valida tecnicamente; merge não é automático).

## Referências

- `indice/cloudflare/README.md`, `indice/cloudflare/indice-hub-worker.mjs`
- `indice/scripts/build-cloudflare-slices.mjs`,
  `indice/scripts/lib/cloudflare-slices.mjs`
- `infra/cloudflare/filtra-indice-proxy.js` (janela 03–05 UTC, 503 frozen-miss)
- Issue #315 (handoff Muse ↔ GPT) e Holy-Of-Holies#8 (revisão do GPT)

## Atualização 16/12 (revisão GPT + correção de Lucas)

Lucas corrigiu: Cloudflare e Render são plataformas diferentes; não é um
deploy único no Render. Mapa por plataforma:

- **Vercel**: frontend Next.js (páginas comerciais, home, llms.txt) —
  PRs #316, #317, #320 deployam aqui ao mergear na main.
- **Cloudflare**: Worker principal (cache/failover/discovery), proxy do
  Índice e futuro Workers Static Assets do piloto — PR #319 e piloto
  hub+IE deployam aqui, com gate próprio.
- **Render**: API `filtra-ia-api` (repo LU9DI/backend) e origem atual do
  Índice. Nenhum PR deste pacote altera a API; nada deploya no Render
  nesta janela. Render/proxy só desligam no fim, após validação e
  28 dias de leitura, com aprovação de Lucas.

Contagens, separadas como pedido na revisão:

- **Medição histórica (09/12)**: export de 43.920 HTML, 87.864 arquivos,
  2.532,9 MiB, 6 fatias. Anterior aos dados FR/IE/SG de 10/12.
- **Estimativa recalculada (16/12)**: gerador reproduz 158.736 URLs
  (BR 28.853, US 91.497, UK 31.335, FR 5.323, SG 944, IE 784);
  export novo esperado: 158.736 HTML + 120.350 twins Markdown (BR+US)
  = ~279 mil arquivos, ~15 fatias. Conta de URLs fechada; nenhuma URL
  some em silêncio.
- **Medido do export vigente**: pendente. Antes do piloto, anexar o
  manifest real do build novo (arquivos, bytes e contagem por fatia).
  A estimativa acima não substitui esse manifest.

Status: Lucas aprovou plano+piloto condicionado à conta de URLs
(fechada) e à validação do GPT. Piloto hub+IE (784 URLs) preparado,
**não deployado** — aguarda manifest + validação do GPT. NO_DEPLOY.
