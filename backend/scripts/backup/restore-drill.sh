#!/usr/bin/env bash
# Restore drill em banco DESCARTÁVEL. Nunca aponte para produção:
# recusa se DRILL_DATABASE_URL == DATABASE_URL ou contiver 'prod'.
# Uso: DRILL_DATABASE_URL=postgres://.../filtra_drill ./restore-drill.sh <dump>
set -euo pipefail
: "${DRILL_DATABASE_URL:?DRILL_DATABASE_URL obrigatória (banco descartável)}"
dump="${1:?uso: restore-drill.sh <arquivo.dump>}"
[ -f "$dump" ] || { echo "dump não encontrado: $dump" >&2; exit 1; }
if [ -n "${DATABASE_URL:-}" ] && [ "$DRILL_DATABASE_URL" = "$DATABASE_URL" ]; then
  echo "RECUSADO: destino igual a DATABASE_URL" >&2; exit 2
fi
case "$DRILL_DATABASE_URL" in *prod*) echo "RECUSADO: destino contém 'prod'" >&2; exit 2;; esac
if [ -f "$dump.sha256" ]; then (cd "$(dirname "$dump")" && sha256sum -c "$(basename "$dump").sha256"); fi
start=$(date +%s)
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$DRILL_DATABASE_URL" "$dump"
# Smoke: tabelas públicas e contagem total aproximada.
psql "$DRILL_DATABASE_URL" -tAc "SELECT count(*) FROM pg_tables WHERE schemaname='public'" | grep -qE '^[1-9][0-9]*$' \
  || { echo "smoke falhou: nenhuma tabela pública" >&2; exit 3; }
echo "drill ok em $(( $(date +%s) - start ))s: $dump"
