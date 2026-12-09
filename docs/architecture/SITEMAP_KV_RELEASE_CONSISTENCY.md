# Protocolo de consistência para publicação de sitemaps no Workers KV

**Status:** proposta de arquitetura; não implementada  
**Escopo:** publicação e leitura de `sitemap-index.xml` e shards pelo Worker `filtra-indice-proxy`.

## 1. Problema confirmado

O Worker atual mapeia caminhos públicos para chaves fixas:

- `/indice/sitemap-index.xml` → `sitemap-index.xml`
- `/indice/sitemap/N.xml` → `sitemap/N.xml`

O workflow de publicação envia índice e shards no mesmo bulk request. A API pode rejeitar chaves individualmente; mesmo quando todas as gravações são aceitas, Workers KV tem consistência eventual entre chaves e localidades. Não há transação que torne um conjunto de chaves visível atomicamente.

Consequentemente, escrever o índice por último ou verificar `unsuccessful_keys` não prova que todos os leitores observarão uma geração coerente.

## 2. Invariantes obrigatórios

1. Uma resposta de índice deve referenciar somente shards da mesma geração.
2. O Worker nunca pode combinar índice da geração A com shard da geração B.
3. Uma geração incompleta não substitui a última geração íntegra.
4. Falha de leitura, manifesto ausente, hash divergente ou shard ausente deve resultar em fallback para a geração anterior completa ou em resposta temporária sem cache; nunca em sitemap híbrido.
5. Nenhuma chave antiga é apagada durante a fase de publicação ou validação.
6. O workflow deve terminar com falha se qualquer chave for rejeitada, qualquer hash divergir ou qualquer validação falhar.
7. O modo dry-run não deve ler secrets nem executar qualquer escrita remota.

## 3. Modelo de artefato versionado

Cada publicação recebe um identificador imutável, por exemplo `2026-12-09T160000Z-<sha-curto>`.

Prefixo de uma geração:

- `releases/<release_id>/sitemap-index.xml`
- `releases/<release_id>/sitemap/0.xml`
- `releases/<release_id>/sitemap/1.xml`
- ...
- `releases/<release_id>/manifest.json`

O manifesto deve conter, no mínimo:

- `schema_version`
- `release_id`
- `created_at`
- `previous_release_id`
- `index_key`
- `shard_count`
- para cada objeto: `key`, `sha256`, `bytes`
- total de URLs e demais contagens de auditoria produzidas pelo gerador.

Os hashes devem ser calculados sobre os bytes exatos que serão gravados. A validação deve confirmar que o índice referencia exatamente o conjunto de shards declarado no manifesto; não basta conferir apenas a contagem.

## 4. Ponteiro de ativação e limite de consistência

Uma chave pequena, por exemplo `sitemap-active.json`, pode registrar `active_release_id` e `previous_release_id`. Ela é um seletor, não uma transação.

**Importante:** publicar o ponteiro por último não garante propagação atômica. Um data center pode observar o ponteiro novo antes de observar todos os objetos da geração. Portanto, o Worker deve:

1. ler o ponteiro;
2. carregar o manifesto da geração ativa;
3. validar formato, identidade e conjunto de shards;
4. carregar os objetos exigidos pela resposta;
5. validar cada objeto contra o hash/bytes do manifesto;
6. somente então responder com conteúdo dessa geração.

Se a geração ativa falhar em qualquer etapa, o Worker deve repetir a leitura usando `previous_release_id` e validar a geração anterior como conjunto. Se ambas falharem, não servir conteúdo parcial: usar o fallback legado somente se ele for explicitamente validado como conjunto íntegro; caso contrário, responder 503 com `Cache-Control: no-store`.

A leitura do índice pode validar todos os shards antes de responder. Para solicitações de um shard, o Worker precisa validar o manifesto e o shard solicitado. Não manter cache positivo de uma geração incompleta.

## 5. Sequência de publicação proposta

1. Gerar todos os XMLs localmente, sem acesso a secrets.
2. Validar XML, URLs, contagens, unicidade, limites de tamanho e referências do índice.
3. Calcular SHA-256 e construir manifesto determinístico.
4. Gravar todos os shards sob o prefixo imutável da nova geração.
5. Consultar novamente cada chave gravada e verificar bytes/hash; falha interrompe o processo.
6. Gravar o índice da geração e validar novamente índice + shards.
7. Gravar o manifesto e validar o manifesto recuperado.
8. Atualizar o ponteiro ativo com a nova geração e a geração anterior.
9. Não apagar a geração anterior nessa execução.
10. Executar verificação de leitura/fallback e registrar release_id, hashes e resultados.

A etapa 8 não é tratada como commit atômico. A segurança depende da validação feita pelo Worker em cada leitura e da preservação da geração anterior.

## 6. Retenção e limpeza

A limpeza é uma operação separada, nunca parte do caminho crítico da publicação.

- Preservar a geração ativa e a anterior.
- Aguardar uma janela de retenção maior que o período operacional de rollback.
- Antes de apagar, reler o ponteiro e confirmar que a geração não é ativa nem anterior.
- Apagar somente chaves com prefixo exato `releases/<release_id>/`.
- Não apagar chaves legadas (`sitemap-index.xml`, `sitemap/N.xml`) nem chaves de outros sistemas.
- Registrar inventário e resultado da limpeza.

## 7. Testes de falha obrigatórios

A implementação só pode sair de Draft depois de testes determinísticos cobrindo:

- rejeição de uma chave no bulk write;
- timeout após gravar parte dos shards;
- ponteiro novo visível antes de um shard;
- manifesto novo ausente ou inválido;
- hash/bytes divergentes;
- shard referenciado ausente;
- geração ativa íntegra e anterior íntegra;
- geração ativa incompleta com fallback para anterior;
- ambas as gerações inválidas;
- erro/timeout de KV;
- cache contendo conteúdo de release antigo;
- concorrência entre duas publicações;
- tentativa de limpeza enquanto uma geração ainda é ativa/anterior.

Os testes devem provar que nenhuma combinação de gerações é servida. Um simples status HTTP 200 ou um check de build não satisfaz esse requisito.

## 8. Restrições operacionais

- Nenhuma escrita em KV, alteração de Worker, deploy, mudança de rota ou envio ao Google faz parte desta proposta.
- Confirmar limites e custos aplicáveis ao plano Workers Free antes de escolher a estratégia de leitura/hash. Não introduzir Durable Objects, R2, filas ou serviços pagos sem decisão explícita.
- Avaliar limites de tamanho/quantidade do KV bulk e latência/custo de leituras adicionais.
- O fallback para o Render permanece sujeito à janela de origem e aos limites de cota já documentados.
- Não alegar atomicidade de KV.

## 9. Critério de autorização de implementação

A implementação deve ocorrer em PR separado, com testes unitários do Worker e do publicador, revisão de compatibilidade com as chaves legadas e plano de rollback. O PR #252 pode corrigir validação de resposta bulk, mas não deve ser considerado suficiente para publicação de produção. Nenhuma URL nova deve ser liberada até que os inventários dos PRs #220/#222 sejam reconciliados e o caminho completo de publicação esteja validado.
