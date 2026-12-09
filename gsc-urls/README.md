# URLs novas do Índice para o Google Search Console

Listas em texto (uma URL por linha, até 50.000 por arquivo, sem repetição) das páginas que **ainda não existem na `main`**.

| Arquivo | URLs | Fonte dos dados |
|---|---|---|
| `urls-us-001.txt` | 50.000 | PR #220 (US Census CBP) |
| `urls-us-002.txt` | 26.430 | PR #220 |
| `urls-uk-001.txt` | 31.335 | PR #222 (ONS Business Counts) |
| **Total** | **107.765** | |

- EUA: 91.497 no total; 15.067 já existem na `main` e foram excluídas (`--baseline=origin/main`).
- Reino Unido: nenhuma URL existia antes.
- Os conjuntos EUA e Reino Unido não se sobrepõem (prefixos `/indice/us/` e `/indice/uk/`).

## Aviso
As páginas só existem no site depois do merge dos PRs #219, #220, #221, #222 (e #223). Enviar estas URLs ao Google antes disso resulta em 404.
O Google só aceita sitemaps em endereço do próprio site; estes `.txt` servem de referência/inspeção. Para o GSC, envie o `sitemap-index.xml` do Índice, que passa a incluí-las após o merge.

## Como regenerar
Com os dados já na `main`: `cd indice && node scripts/export-urls-gsc.mjs` (EUA). Reino Unido: gerado a partir de `data-uk/` com `caminhosUK` de `scripts/lib/static-sitemaps.mjs`.
Gerado em 2026-12-09.
