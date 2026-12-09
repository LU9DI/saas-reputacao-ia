# Publicação de releases versionadas de sitemap no Workers KV

## Estado

Este documento descreve o publicador da release versionada. A ferramenta é opt-in e roda em modo de simulação por padrão. Ela não é chamada pelo workflow de publicação legado e não faz deploy de Worker.

## Preparar artefato

Na pasta `indice/`, gere uma release com um identificador único:

```bash
node scripts/build-static-sitemaps.mjs --release-id=2026-12-09-a --out="$RUNNER_TEMP/sitemaps"
node scripts/build-static-sitemaps.mjs --release-id=2026-12-09-a --out="$RUNNER_TEMP/sitemaps" --check
```

O diretório `releases/<id>/` deve conter `sitemap-index.xml`, `sitemap/<n>.xml` e `manifest.json`. O manifesto registra SHA-256 e bytes de cada XML.

## Simular

O publicador valida o manifesto, os XMLs, as referências do índice e a contagem de URLs. Sem `--publish`, não acessa a API Cloudflare:

```bash
CLOUDFLARE_ACCOUNT_ID=... \
CLOUDFLARE_KV_SITEMAPS_ID=... \
CLOUDFLARE_API_TOKEN=... \
node scripts/publish-static-sitemap-release.mjs --release-id=2026-12-09-a --artifact-root="$RUNNER_TEMP/sitemaps"
```

## Publicar (somente após aprovação operacional)

Para o primeiro ponteiro, use `--expect-empty`. Para substituir uma release ativa, informe o ID ativo observado e revisado com `--expected-active=<id>`:

```bash
node scripts/publish-static-sitemap-release.mjs \
  --release-id=2026-12-09-a \
  --artifact-root="$RUNNER_TEMP/sitemaps" \
  --publish \
  --expected-active=2026-12-08-a
```

A publicação exige credenciais no ambiente. Nunca coloque token em argumentos, arquivos versionados ou logs.

## Sequência

1. Ler e comparar o ponteiro atual com a expectativa informada.
2. Recusar reutilização de qualquer chave da release.
3. Gravar os shards versionados em lotes.
4. Ler cada shard de volta e conferir tamanho e SHA-256.
5. Gravar o índice e, em seguida, o manifesto.
6. Ler e conferir índice e manifesto; validar também `success: true` em todas as respostas JSON de escrita da API, exigindo `successful_key_count` igual ao número de chaves enviadas.
7. Atualizar `sitemap-active.json` por último, preservando a release anteriormente ativa como `previous_release_id`.

Se uma fase falhar antes do passo 7, o ponteiro não é atualizado. As chaves parcialmente gravadas permanecem órfãs e o ID não deve ser reutilizado; gere outro ID. A ferramenta não apaga releases.

## Limites de consistência e operação

- Workers KV é eventualmente consistente. Ler um objeto de volta pela API confirma a escrita observada pelo endpoint, não a propagação global em todos os PoPs.
- O ponteiro é uma escrita separada; KV não oferece transação nem compare-and-swap. A verificação `--expected-active` reduz erro operacional, mas não elimina uma corrida entre dois publicadores. Operações de publicação devem ser serializadas por um único operador/workflow. Não execute duas publicações em paralelo.
- O índice canônico pode cair para a release anterior se o índice ativo ainda não estiver disponível. Cada shard versionado é servido somente da geração indicada pela URL; se não propagou, responde 503 `no-store`, sem fallback cruzado.
- A release anterior e as chaves legadas devem ser preservadas. Não há rotina de limpeza neste publicador.
- As chaves com `/` são codificadas como um único `key_name` na URL da API. O publicador valida tanto o status HTTP quanto `success: true` e `errors` nas respostas JSON de PUT.
- O workflow legado, as rotas de produção e os bindings Cloudflare não são alterados por este documento nem pelo publicador.

## Testes

`npm test` executa os testes de validação, simulação, ordem das escritas, rejeição de gravação parcial, contagem incompleta de bulk, respostas HTTP 200 com `success: false`, verificação pós-escrita, IDs inseguros, caminhos de artefato com traversal e ponteiros inválidos. Os testes usam uma API Cloudflare simulada; não escrevem no namespace real.
