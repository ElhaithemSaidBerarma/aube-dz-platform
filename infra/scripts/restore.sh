#!/usr/bin/env bash
# Restore drill / disaster recovery (technical/04 §4.6, docs/06 NFR-P4b, NFR-R5).
# Usage: restore.sh <restic-snapshot-id> <path-to-newest-ledger.jsonl-from-the-backup-site>
# The site stays in maintenance (nginx not started) until the external anonymization ledger is replayed.
set -euo pipefail
SNAP=${1:?snapshot id}
LEDGER=${2:?newest ledger from the BACKUP SITE (not from the restored server)}
cd /opt/aube
source ./backup.env
COMPOSE="docker compose -f docker-compose.prod.yml --env-file .env"
T0=$(date +%s)
TMP=$(mktemp -d)

echo "1/6 restore files from restic"
restic restore "$SNAP" --target "$TMP"
DUMPDIR=$(find "$TMP" -type d -path '*/backups/*' | head -1)

echo "2/6 start data services only"
$COMPOSE up -d postgres storage clamav
sleep 10

echo "3/6 restore databases"
for DB in aube_app keycloak; do
  $COMPOSE exec -T postgres dropdb -U postgres --if-exists "$DB"
  $COMPOSE exec -T postgres createdb -U postgres -O "$([ "$DB" = keycloak ] && echo keycloak || echo aube_migrator)" "$DB"
  $COMPOSE exec -T postgres pg_restore -U postgres -d "$DB" --no-owner --role="$([ "$DB" = keycloak ] && echo keycloak || echo aube_migrator)" < "$DUMPDIR/$DB.dump"
done
$COMPOSE exec -T postgres psql -U postgres -d aube_app -c "GRANT CREATE ON DATABASE aube_app TO aube_app;"

echo "4/6 restore object storage, static site and ledger volumes"
for V in storage_data public_site privacy_ledger; do
  DEST=$(docker volume inspect "aube_$V" -f '{{.Mountpoint}}')
  SRC=$(find "$TMP" -type d -path "*volumes/aube_$V/_data" | head -1)
  rsync -a --delete "$SRC/" "$DEST/"
done

echo "5/6 replay the newest external anonymization ledger (D-59)"
$COMPOSE run --rm -v "$(realpath "$LEDGER"):/tmp/ledger.jsonl:ro" api node scripts/replay-ledger.mjs /tmp/ledger.jsonl

echo "6/6 start the application"
$COMPOSE up -d
echo "restore finished in $(( ($(date +%s) - T0) / 60 )) minutes — record it in the runbook (RTO ≤ 24 h)."
echo "Verify: log in, open a document, check counts against the backup manifest."
rm -rf "$TMP"
