# Índice na Cloudflare (grátis): export estático fatiado

Substitui o Render Free (que dorme e, fora da janela 03–05 UTC do proxy,
responde 503 "em manutenção" nas páginas não cacheadas) por arquivos
estáticos em Workers Static Assets. Sem custo: requisição a asset estático
é gratuita/ilimitada e não invoca script.

## Como funciona

1. `npm run build:static` — `INDICE_STATIC_EXPORT=1 next build` pré-renderiza
   todas as URLs publicáveis (HTML + gêmeas Markdown + llms + sitemaps).
   Sem a flag, build/runtime seguem como hoje no Render (ISR sob demanda);
   `generateStaticParams` retorna vazio e nada muda.
2. `npm run cloudflare:slices` — agrupa os arquivos por geografia (UF/estado)
   e empacota em fatias de até 19.000 arquivos (limite Free: 20.000/Worker),
   gerando `.cloudflare-slices/wrangler.<fatia>.jsonc` + `manifest.json`.
3. Deploy (passo separado, só com aprovação): `wrangler deploy -c
   .cloudflare-slices/wrangler.<fatia>.jsonc` para cada fatia. Rotas
   específicas por UF/estado vencem o curinga `/indice/*` do hub e a rota
   atual do `filtra-indice-proxy`; validar rota a rota antes de desligar o
   Render/proxy. Sitemaps podem continuar no KV ou sair do próprio export.

## Fatias

- **hub**: raiz, metodologia, rankings, `llms.txt`, sitemaps, `_next` e o
  Worker fino (`indice-hub-worker.mjs`): redirect de UF maiúscula, negociação
  Markdown das páginas do hub e 404 sem cache.
- **geo-N**: assets puros, sem script. Headers das gêmeas Markdown vêm do
  `_headers` gerado em cada fatia (`X-Robots-Tag`, `Content-Type`).

## Medição (09/12/2026, competência 2026-10)

- Export: 87.850 páginas geradas (43.920 HTML + 43.920 gêmeas Markdown +
  llms/sitemaps), build em ~35 min nesta VM compartilhada.
- Arquivos servidos: 87.864, 2.532,9 MiB no total, média 29,5 KiB/arquivo.
- 6 fatias: hub (526 arquivos) + geo-1..5 (11.378–18.994 arquivos cada,
  abaixo do limite Free de 20.000/Worker).

## Limites e decisões

- Gêmeas no export têm sufixo `.md` (`/indice/md/sp/cidade.md`, raiz em
  `/indice/md/index.md`): sem sufixo, o arquivo da gêmea do município colide
  com o diretório das gêmeas dos segmentos e o export falha (EISDIR).
  `llms.txt` do export já lista as URLs com sufixo; no Render nada muda.
- Os `.txt` de RSC/prefetch do Next são descartados no fatiamento (4 por
  página; estourariam o limite por fatia). Navegação interna cai para
  carregamento completo do HTML.

- Negociação `Accept: text/markdown` nas páginas geográficas **não** roda
  (asset puro não invoca script — é o que mantém custo zero e sem teto de
  requisições). A gêmea explícita `/indice/md/...` continua existindo e é a
  descoberta via `llms.txt`. Se a negociação virar requisito, ligar
  `run_worker_first` nas fatias custa invocações (teto Free: 100 mil/dia).
- `Link: rel=canonical` das gêmeas não vai no `_headers` (é por página);
  o canonical do HTML e o `X-Robots-Tag: noindex` das gêmeas se mantêm.
- Publicação mensal: repetir build + slices + deploy das fatias no workflow
  de ingestão. Contagens e tamanhos de cada competência ficam no
  `manifest.json` gerado.
- Nada aqui publica sozinho: build, slices e testes são locais/CI.
