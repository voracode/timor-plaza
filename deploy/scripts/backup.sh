#!/usr/bin/env bash
# Nightly backup: PostgreSQL dump + uploaded files (logos, posters, résumés) from the Docker volumes.
#
#   sudo bash deploy/scripts/backup.sh                       # writes to /var/backups/timor-plaza
#   BACKUP_DIR=/mnt/backup KEEP_DAYS=30 bash deploy/scripts/backup.sh
#
# cron (as root), 02:30 server time:
#   30 2 * * *  cd /opt/timor-plaza && bash deploy/scripts/backup.sh >>/var/log/timor-plaza-backup.log 2>&1
#
# Copy the folder off the server too (rclone / rsync / object storage): a backup on the same disk is not a backup.
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/timor-plaza}"
KEEP_DAYS="${KEEP_DAYS:-14}"
PROJECT="${COMPOSE_PROJECT_NAME:-timor-plaza}"
DB_CONTAINER="${DB_CONTAINER:-timor-plaza-db}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

# Pick up POSTGRES_USER / POSTGRES_DB from .env without exporting secrets to the shell.
env_value() { grep -E "^$1=" .env 2>/dev/null | head -n1 | cut -d= -f2- | tr -d '"' ; }
PGUSER="$(env_value POSTGRES_USER)"; PGUSER="${PGUSER:-timorplaza}"
PGDB="$(env_value POSTGRES_DB)";     PGDB="${PGDB:-timorplaza}"

umask 077
mkdir -p "$BACKUP_DIR"

echo "[$(date -u +%FT%TZ)] database → $BACKUP_DIR/db-$STAMP.sql.gz"
docker exec "$DB_CONTAINER" pg_dump -U "$PGUSER" -d "$PGDB" --no-owner --clean --if-exists | gzip -9 >"$BACKUP_DIR/db-$STAMP.sql.gz"

# Uploaded files live in the `uploads` named volume (skipped when STORAGE_DRIVER=s3: the bucket is the store).
if docker volume inspect "${PROJECT}_uploads" >/dev/null 2>&1; then
  echo "[$(date -u +%FT%TZ)] uploads  → $BACKUP_DIR/uploads-$STAMP.tar.gz"
  docker run --rm -v "${PROJECT}_uploads:/data:ro" -v "$BACKUP_DIR:/backup" alpine:3.20 \
    tar czf "/backup/uploads-$STAMP.tar.gz" -C /data .
fi

# Verify the dump is a readable gzip, then rotate.
gzip -t "$BACKUP_DIR/db-$STAMP.sql.gz"
find "$BACKUP_DIR" -type f \( -name 'db-*.sql.gz' -o -name 'uploads-*.tar.gz' \) -mtime +"$KEEP_DAYS" -delete
echo "[$(date -u +%FT%TZ)] done ($(du -sh "$BACKUP_DIR" | cut -f1) in $BACKUP_DIR)"
