#!/usr/bin/env bash
# deploy.sh vX.Y.Z — pull images, back up the database, migrate, restart, check health, rebuild the site.
# Rollback: deploy.sh <previous tag> (migrations are expand-then-contract).
set -euo pipefail
TAG=${1:?usage: deploy.sh vX.Y.Z}
cd /opt/aube
export AUBE_TAG=$TAG
COMPOSE="docker compose -f docker-compose.prod.yml --env-file .env"

echo "pull $TAG"
$COMPOSE pull api worker nginx keycloak
echo "pre-deploy database backup"
mkdir -p backups/predeploy
$COMPOSE exec -T postgres pg_dump -U postgres -Fc aube_app > "backups/predeploy/aube_app-$(date -u +%Y%m%dT%H%M%SZ)-before-$TAG.dump"
echo "migrations (migration role)"
$COMPOSE run --rm -e DATABASE_MIGRATION_URL="$(grep ^DATABASE_MIGRATION_URL= .env | cut -d= -f2-)" migrate
echo "restart"
$COMPOSE up -d api worker nginx keycloak
for i in $(seq 1 30); do
  if $COMPOSE exec -T api node -e "fetch('http://127.0.0.1:3000/api/v1/health/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"; then
    echo "healthy"; break; fi
  sleep 4
  [ "$i" = 30 ] && { echo "NOT HEALTHY — consider: deploy.sh <previous tag>"; exit 1; }
done
echo "full site re-render (component code may have changed)"
$COMPOSE exec -T api node scripts/rebuild-site.mjs
echo "deployed $TAG"
