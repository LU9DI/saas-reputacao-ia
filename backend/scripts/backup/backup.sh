#!/usr/bin/env bash
# Backup lógico Postgres do Filtra, online (pg_dump não bloqueia escrita).
# Sem destino pago embutido: BACKUP_DIR = storage já existente (env).
# Requer: DATABASE_URL (só leitura), BACKUP_DIR.
# Criptografia (recomendada): BACKUP_PASSPHRASE_FILE=<arquivo 0600 fora do repo>
#   -> publica só .dump.gpg (AES256 via gpg simétrico), apaga o dump puro.
# Retenção: 7 diários + semanais de domingo por 28 dias (4 semanais).
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL obrigatória}"
: "${BACKUP_DIR:?BACKUP_DIR obrigatória (storage já existente)}"
mkdir -p "$BACKUP_DIR"
ts="$(date -u +%Y%m%dT%H%M%SZ)"
dow="$(date -u +%u)" # 7 = domingo
out="$BACKUP_DIR/filtra-$ts.dump"
tmp="$out.partial"
trap 'rm -f "$tmp"' ERR
pg_dump --format=custom --no-owner --no-privileges --file="$tmp" "$DATABASE_URL"
pg_restore --list "$tmp" >/dev/null
mv "$tmp" "$out"
if [ -n "${BACKUP_PASSPHRASE_FILE:-}" ]; then
  [ -r "$BACKUP_PASSPHRASE_FILE" ] || { echo "passphrase ilegível" >&2; exit 1; }
  gpg --batch --yes --pinentry-mode loopback --passphrase-file "$BACKUP_PASSPHRASE_FILE" \
      --symmetric --cipher-algo AES256 --output "$out.gpg" "$out"
  rm -f "$out"; out="$out.gpg"
fi
# Domingo vira semanal (cópia marcada, retenção longa).
if [ "$dow" = "7" ]; then cp "$out" "${out%.dump*}-weekly${out##*.dump}"; fi
sha256sum "$out" > "$out.sha256"
find "$BACKUP_DIR" -name 'filtra-*.dump*' ! -name '*-weekly*' -mtime +7 -delete
find "$BACKUP_DIR" -name '*-weekly*' -mtime +28 -delete
find "$BACKUP_DIR" -name '*.sha256' -mtime +28 -delete
date -u +%Y-%m-%dT%H:%M:%SZ > "$BACKUP_DIR/.last-success"
echo "backup ok: $out"
