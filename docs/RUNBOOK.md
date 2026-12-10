# Operations runbook — AUBE DZ platform

Owner: the developer (operator). GM informed of every incident and break-glass access (D-57).

## 1. Server preparation (once)

1. Ubuntu Server 24.04, 8 vCPU / 16 GB / 500 GB SSD, located in Algeria (contract states server **and** backup location).
2. SSH keys only, root login off, `deploy` user, fail2ban, unattended-upgrades, NTP, UFW: 22 (admin IPs only), 80, 443.
3. Docker Engine + Compose v2. Only Nginx publishes ports (Docker bypasses UFW for published ports).
4. `/opt/aube/` ← `infra/compose/docker-compose.prod.yml`, `infra/postgres/init` → `postgres-init/`, `infra/keycloak/realm-prod` → `keycloak/realm/`, `infra/keycloak/setup-realm.mjs` (theme and trusted-browser extension are baked into the `aube-keycloak` image), `infra/storage/s3.json` (production keys), `infra/scripts/*`.
5. `/opt/aube/.env` (chmod 600, owner deploy): copy `.env.example`, set **every** secret to a new random value (`openssl rand -base64 32`), and set:
   `NODE_ENV=production`, `PUBLIC_SITE_URL=https://aube-dz.com`, `ADMIN_SITE_URL=https://aube-dz.com`, `CORS_ORIGINS=https://aube-dz.com`, `SERVE_PUBLIC_SITE=false`,
   `DATABASE_URL=postgresql://aube_app:<pw>@postgres:5432/aube_app`, `DATABASE_MIGRATION_URL=postgresql://aube_migrator:<pw>@postgres:5432/aube_app`,
   `KEYCLOAK_ISSUER_URL=https://aube-dz.com/auth/realms/aube-dz`, `KEYCLOAK_INTERNAL_URL=http://keycloak:8080/auth/realms/aube-dz`,
   `S3_ENDPOINT=http://storage:8333`, `CLAMAV_HOST=clamav`, `SMTP_*` only after the provider assessment (Q-01).
6. First TLS certificate: `docker run --rm -p 80:80 -v aube_letsencrypt:/etc/letsencrypt certbot/certbot certonly --standalone -d aube-dz.com -d www.aube-dz.com`.
7. `AUBE_TAG=v1.0.0 docker compose -f docker-compose.prod.yml --env-file .env up -d postgres storage clamav keycloak`, then `deploy.sh v1.0.0` (migrations + app + nginx + site render).
8. Seed reference data once: `docker compose ... run --rm migrate npx tsx prisma/seed.ts` (no `--demo` in production).
9. Keycloak: generate the `aube-audit-reader` client secret (console via SSH tunnel: `ssh -L 8080:127.0.0.1:8080` then expose keycloak temporarily or `docker compose exec keycloak kcadm.sh …`), put it in `.env` and the escrow, restart the worker.

## 2. Admin accounts (docs/04 §4.3, D-70, D-71)

- **Realm setup (once per environment, idempotent)**: `node infra/keycloak/setup-realm.mjs` sets the user-profile policy for unmanaged attributes to *admin edit* (required for `aube_trust_epoch`, i.e. “forget trusted browsers”), creates the browser flow `aube-browser` (TOTP only on untrusted browsers, 30 days) and the service client `aube-user-admin`. Production: run it from the server on the compose network, e.g. `docker run --rm --network aube_data -v /opt/aube/setup-realm.mjs:/s.mjs:ro -e KC_URL=http://keycloak:8080/auth -e KC_ADMIN_PASSWORD=… -e KEYCLOAK_USER_ADMIN_CLIENT_SECRET=… node:22-alpine node /s.mjs`. Put the same secret in `.env` (`KEYCLOAK_USER_ADMIN_CLIENT_SECRET`) and the escrow, then restart `app`. Generate `AUBE_TRUSTED_DEVICE_KEY` with `openssl rand -base64 48` (escrow too; changing it forgets every trusted browser).
- **Create**: portal → Settings → Administrators → *New account*. A temporary password is shown once: hand it over in person or by phone. At first login the admin sets a password (≥12 chars) and enrols TOTP. (Fallback: Keycloak console → Users → add → role `admin`.)
- **Disable** (departure/compromise): Settings → Administrators → disable (also signs out every session). API refuses the token within 5 minutes worst case (D-46). Also use *Forget trusted browsers* if a device was lost.
- **Lost TOTP**: call-back to the known phone number **and** confirmation by the other admin → Settings → Administrators → *Reset two-step verification*; the admin re-enrols at next login. All actions are in the audit log (`account.*`).

## 3. Deploy and rollback

- `deploy.sh vX.Y.Z`: pull images → pre-deploy dump → migrations (migration role) → restart → health check → full site re-render.
- Rollback: `deploy.sh <previous tag>`. Restore the pre-deploy dump only if a migration was not backward-compatible (migrations are expand-then-contract).
- Site rollback without deploy: admin → Pages → *Versions du site* → *Activer* on an older release (last 5 kept on disk).

## 4. Backups (nightly 02:00) and restore drill (before go-live, then quarterly)

- `backup.sh` (cron): dumps → object storage + static site + ledger → restic (second location in Algeria) → `restic check` → manifest → email. Ledger copies are also archived forever (never overwritten).
- **Restore drill** on a clean machine using only the backup and the secrets escrow: `restore.sh <snapshot> <newest ledger from the backup site>`; log in, open a document, compare counts with the manifest; record the duration (target ≤ 24 h).
- After **any** restore, the ledger replay runs before the site opens (D-59) — `restore.sh` does it.

## 5. Secrets escrow (D-44, D-56)

Encrypted file (age/GPG, passphrase known by GM + developer) with: production `.env`, DB role passwords, S3 keys, ALTCHA key, IP pepper, preview secret, Keycloak admin + audit-reader credentials, realm key export, SMTP, restic password, DNS/registrar and hosting access. Two USB keys (office safe + GM). Update after every rotation. Either custodian may open it; announce every opening the same day.

## 6. Rotation (yearly and on departure)

Rotate in `.env`, update DB role passwords (`ALTER ROLE … PASSWORD`), S3 identity, Keycloak client secret; `docker compose up -d`; update the escrow. Rotating `IP_HASH_PEPPER` only affects new hashes. Rotating `PREVIEW_TOKEN_SECRET` invalidates open previews.

## 7. Monitoring

Uptime Kuma (separate host): `https://aube-dz.com/ar/`, `https://aube-dz.com/api/v1/health/live`, certificate expiry. Node exporter alerts: disk > 80 %, memory, container restarts. Operator emails from the worker: scan failures, Keycloak sync failing > 1 h, retention legal exceptions, audit checkpoint (daily, GM).

## 8. Break-glass database access (D-57)

Only with the GM informed beforehand (or the same day in an emergency); note date, reason and commands here. Never copy data off the server.
