# Backup Postgres — Filtra

`backup.sh`: dump lógico online (`pg_dump` custom), validação `pg_restore --list`,
sha256, retenção 7 diários + semanais de domingo por 28 dias, `.last-success`.
Criptografia AES256 via `BACKUP_PASSPHRASE_FILE` (arquivo 0600 fora do repo):
publica só `.dump.gpg` e apaga o dump puro. Destino só por env `BACKUP_DIR`
(storage já existente, sem custo/serviço embutido) e `DATABASE_URL` somente leitura.

`restore-drill.sh <dump>`: restore apenas em banco descartável
(`DRILL_DATABASE_URL`), recusa destino igual a `DATABASE_URL` ou com "prod",
confere sha256 e smoke de tabelas públicas.

## Ativação (falta destino real de Lucas)
1. Definir `BACKUP_DIR` (storage existente) e `BACKUP_PASSPHRASE_FILE` fora do repo.
2. Agendar `backup.sh` diário (madrugada) via job/CI existente.
3. Alerta se `.last-success` passar de 26h.
4. Drill mensal em banco descartável, registrar duração/smoke.
Sem destino/passphrase reais, nenhum dump de produção é feito.
