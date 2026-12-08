#!/usr/bin/env bash
# Restore a backup made by backup.sh. DESTRUCTIVE: replaces the current database (and uploads).
#
#   bash deploy/scripts/restore.sh /var/backups/timor-plaza/db-20261208T023000Z.sql.gz [uploads-20261208T023000Z.tar.gz]
#
# Stop the app first so nothing writes while restoring:   docker compose stop app cron
# Start it again afterwards:                              docker compose up -d
set -euo pipefail

DB_DUMP="${1:?usage: restore.sh <db-dump.sql.gz> [uploads.tar.gz]}"
UPLOADS="${2:-}"
PROJECT="${COMPOSE_PROJECT_NAME:-timor-plaza}"
DB_CONTAINER="${DB_CONTAINER:-timor-plaza-db}"

env_value() { grep -E "^$1=" .env 2>/dev/null | head -n1 | cut -d= -f2- | tr -d '"' ; }
PGUSER="$(env_value POSTGRES_USER)"; PGUSER="${PGUSER:-timorplaza}"
PGDB="$(env_value POSTGRES_DB)";     PGDB="${PGDB:-timorplaza}"

[ -f "$DB_DUMP" ] || { echo "No such file: $DB_DUMP" >&2; exit 1; }
gzip -t "$DB_DUMP"

read -r -p "This REPLACES database '$PGDB' in $DB_CONTAINER. Type 'restore' to continue: " answer
[ "$answer" = "restore" ] || { echo "Aborted."; exit 1; }

echo "Restoring database…"
gunzip -c "$DB_DUMP" | docker exec -i "$DB_CONTAINER" psql -U "$PGUSER" -d "$PGDB" -v ON_ERROR_STOP=1 --single-transaction >/dev/null

if [ -n "$UPLOADS" ]; then
  [ -f "$UPLOADS" ] || { echo "No such file: $UPLOADS" >&2; exit 1; }
  echo "Restoring uploads…"
  docker run --rm -v "${PROJECT}_uploads:/data" -v "$(dirname "$(readlink -f "$UPLOADS")"):/backup:ro" alpine:3.20 \
    sh -c "rm -rf /data/* /data/.[!.]* 2>/dev/null; tar xzf /backup/$(basename "$UPLOADS") -C /data && chown -R 1000:1000 /data"
fi

echo "Done. Start the stack again: docker compose up -d"
