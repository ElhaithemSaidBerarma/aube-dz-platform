#!/usr/bin/env bash
# Nightly backup (docs/06 NFR-R2, technical/04 §4.6). Cron: 0 2 * * * (Africa/Algiers) as the deploy user.
# Order: (1) pg_dump aube_app + keycloak, (2) object storage, (3) static site, config, privacy ledger
# → encrypted restic repository on the second location in Algeria. Writes a manifest.
# Requires: restic, docker; RESTIC_REPOSITORY and RESTIC_PASSWORD_FILE in /opt/aube/backup.env (chmod 600).
set -euo pipefail
cd /opt/aube
source ./backup.env
COMPOSE="docker compose -f docker-compose.prod.yml --env-file .env"
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
WORK=/opt/aube/backups/$STAMP
mkdir -p "$WORK"
START=$(date -u +%FT%TZ)
log() { echo "[$(date -u +%T)] $*"; }

log "1/4 database dumps"
for DB in aube_app keycloak; do
  $COMPOSE exec -T postgres pg_dump -U postgres -Fc "$DB" > "$WORK/$DB.dump"
done

log "2/4 object storage (private documents + public media) and static site"
VOL_ROOT=$(docker volume inspect aube_storage_data -f '{{.Mountpoint}}')
SITE_ROOT=$(docker volume inspect aube_public_site -f '{{.Mountpoint}}')
LEDGER_ROOT=$(docker volume inspect aube_privacy_ledger -f '{{.Mountpoint}}')

log "3/4 restic snapshot"
restic backup --tag "aube-$STAMP" "$WORK" "$VOL_ROOT" "$SITE_ROOT" "$LEDGER_ROOT" /opt/aube/.env.example /opt/aube/keycloak /opt/aube/docker-compose.prod.yml --json > "$WORK/restic.json"
SNAP=$(grep -o '"snapshot_id":"[a-f0-9]*"' "$WORK/restic.json" | tail -1 | cut -d'"' -f4)

log "4/4 verification + manifest"
restic check --read-data-subset=2% > "$WORK/check.txt" 2>&1 && CHECK=ok || CHECK=failed
CHECKPOINT=$(ls -1t "$SITE_ROOT/../audit-checkpoints"/*.json 2>/dev/null | head -1 | xargs -r cat || echo '{}')
cat > "$WORK/manifest.json" <<EOF
{ "start": "$START", "end": "$(date -u +%FT%TZ)", "snapshot": "$SNAP",
  "aube_app_dump": { "bytes": $(stat -c %s "$WORK/aube_app.dump"), "sha256": "$(sha256sum "$WORK/aube_app.dump" | cut -d' ' -f1)" },
  "keycloak_dump": { "bytes": $(stat -c %s "$WORK/keycloak.dump"), "sha256": "$(sha256sum "$WORK/keycloak.dump" | cut -d' ' -f1)" },
  "objects": $(find "$VOL_ROOT" -type f | wc -l), "restic_check": "$CHECK", "audit_checkpoint": $CHECKPOINT }
EOF
restic backup --tag "aube-manifest-$STAMP" "$WORK/manifest.json" >/dev/null
restic forget --keep-daily 30 --keep-monthly 12 --prune
# keep the ledger copies forever on the backup site (separate rsync target, never overwritten)
rsync -a --ignore-existing "$LEDGER_ROOT/" "$LEDGER_ARCHIVE_TARGET/$(date -u +%F)/"
rm -f "$WORK"/*.dump
log "done ($CHECK) — snapshot $SNAP"
[ "$CHECK" = ok ] || { echo "backup verification failed" | mail -s "[AUBE DZ] backup FAILED $STAMP" "$ALERT_EMAIL"; exit 1; }
echo "backup ok $STAMP snapshot $SNAP" | mail -s "[AUBE DZ] backup ok $STAMP" "$ALERT_EMAIL" || true
