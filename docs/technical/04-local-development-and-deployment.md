# 4. Local Development and Deployment

## 4.1 Lifecycle

Developer PC → feature branch → local checks → pull request on GitHub → CI green → merge to `main` → tag `vX.Y.Z` → CI builds and pushes images → deploy the tag on the Algerian server → (later) migrate to the office data center.

## 4.2 Repository structure

```text
aube-dz-platform/
├── apps/
│   ├── web-public/        # public page renderer + form islands (AR/FR)
│   ├── web-admin/         # admin SPA
│   └── api/               # NestJS (api + worker modes)
├── packages/
│   ├── shared/            # zod schemas, enums, status table, API types, i18n keys
│   ├── ui/                # AUBE DZ tokens, Tailwind preset, components, self-hosted fonts
│   ├── blocks/            # page-builder blocks + Puck config
│   └── forms/             # form definition types, renderer, zod generator
├── infra/
│   ├── docker/            # Dockerfiles
│   ├── compose/           # docker-compose.dev.yml, docker-compose.prod.yml
│   ├── nginx/             # nginx.conf, security headers, rate limits
│   ├── keycloak/          # realm-aube-dz.json (no secrets), login theme (CSS + messages AR/FR)
│   ├── postgres/          # init SQL: databases, roles
│   └── scripts/           # backup.sh, restore.sh, deploy.sh, healthcheck.sh
├── assets/            # official logo, fonts, tokens (from this package)
├── docs/  prompts/  technical/   # this documentation
├── .env.example       # repository ROOT (from this package root)
├── .gitignore         # repository ROOT (from this package root)
├── .gitleaks.toml
├── CLAUDE.md          # from prompts/02
├── pnpm-workspace.yaml
└── README.md
```

## 4.3 Local setup

Requirements: Git, Node.js (current LTS), pnpm (current major), Docker Desktop (or Docker Engine + Compose v2), VS Code. Exact versions are pinned in `package.json` (`engines`, `packageManager`) at M1.

First commit checklist: copy `.gitignore` and `.env.example` from this package **root** to the repository root (the `.gitignore` only protects the folder it sits in and below); install the pre-commit hook (gitleaks + a check that refuses `.env`, `*.dump`, `uploads/`, `storage/`, `backups/`); run `git status --ignored` and `git check-ignore -v .env` to verify.

```text
pnpm install
cp .env.example .env            # fill local values
pnpm dev:infra                  # postgres, keycloak, minio, clamav, mailpit
pnpm db:migrate && pnpm db:seed # reference data + synthetic submissions
pnpm dev                        # api, worker, web-public, web-admin
```

Local services: PostgreSQL 5432 (bound to 127.0.0.1), Keycloak 8080, MinIO 9000/9001, ClamAV 3310, Mailpit 8025 (catches emails). Two local admin users are imported with the realm (`admin1`, `admin2`, TOTP required). Never use real applicant data locally.

## 4.4 Git and GitHub

- Private repository; 2FA required for all members; branch protection on `main` (PR + green CI required, no force push).
- Branches: `feature/<name>`, `fix/<name>`; conventional commit messages.
- Secret scanning and push protection on; Dependabot weekly.
- CI (GitHub Actions) on every PR: install, lint, typecheck, unit tests, integration tests (PostgreSQL service container), build, Trivy image scan, gitleaks over the full history.
- Actions pinned to full commit SHAs (Dependabot updates them); `permissions: contents: read` by default, `packages: write` only in the release job; production deploy job runs in a protected `production` environment with manual approval; fork pull requests get no secrets; release images get an SBOM (Syft) and, where practical, a signature (cosign).
- CI logs and artifacts contain only synthetic data; no production data, dump or secret is ever used in CI.
- On tag: build images, push to GitHub Container Registry (images contain code only, no data or secrets).
- Deploy key / registry token on the server is read-only.

## 4.5 Production server (Algeria)

Recommended size: 8 vCPU, 16 GB RAM, 500 GB SSD, Ubuntu Server 24.04 LTS.

Preparation:
1. Hosting contract states server and backup location in Algeria (Q-02).
2. SSH keys only, root login disabled, non-root deploy user, fail2ban, unattended security upgrades, NTP, UFW (22 restricted to admin IPs, 80, 443).
3. Install Docker Engine + Compose v2. Remember Docker bypasses UFW for published ports: only Nginx publishes ports.

   Docker networks:

   | Network | Type | Members | Purpose |
   |---|---|---|---|
   | `edge` | bridge | nginx, api, keycloak | Inbound routing from Nginx |
   | `data` | bridge, `internal: true` (no Internet) | api, worker, keycloak, postgres, storage, clamav | Databases, storage, antivirus |
   | `egress` | bridge | api, worker, keycloak, nginx (certificate renewal) | Outbound only |

   Host firewall outbound allow-list (optional, recommended): SMTP host:587, container registry (443), Let's Encrypt (443), OS update mirrors, ClamAV signature mirror (443) for `freshclam` (ClamAV container also joins `egress` for signature updates only).
4. DNS for `aube-dz.com` (`www`, `admin` optional), TLS with Let's Encrypt (certbot container or Nginx ACME), auto-renew.
5. `/opt/aube/.env` (chmod 600, owner deploy) with production secrets, different from all other environments.
6. Volumes: `pg_data`, `storage_data`, `keycloak_themes`, `backups_local`.
7. `docker compose -f docker-compose.prod.yml up -d`; run migrations as a one-shot container; import the realm; create the two admin accounts in Keycloak (each sets password + TOTP at first login).
8. Keycloak admin console blocked by Nginx; reach it through an SSH tunnel to the Keycloak container. Storage console not exposed. `/api/v1/health/ready` blocked from the Internet.
9. Run the go-live checklist (`docs/07`).

Container hardening (`docs/06` NFR-S16) is set in `docker-compose.prod.yml`: `user:` non-root, `read_only: true` + tmpfs where possible, `cap_drop: [ALL]`, `security_opt: [no-new-privileges:true]`, `mem_limit`/`cpus`, health checks, `restart: unless-stopped`, exact image tags.

Deploy: `deploy.sh vX.Y.Z` pulls images, backs up the database, runs migrations, restarts services, checks health. Rollback: redeploy the previous tag; restore the pre-deploy backup only if a migration is not backward-compatible (migrations are written expand-then-contract to avoid this).

## 4.6 Backups and restore

- Nightly at 02:00 Africa/Algiers, in this order: (1) `pg_dump` of `aube_app` and `keycloak` (custom format); (2) object storage sync (private documents + public media); (3) published static site and config files → encrypted restic repository on the second location in Algeria. Objects are immutable and deleted only 35 days after their database row (delayed cleanup), so every document referenced by the dump is present in the same snapshot.
- Each run writes a manifest: start/end time, restic snapshot IDs, dump sizes and SHA-256, object count, audit integrity checkpoint, result of `restic check` on a sample.
- After any restore, the newest external anonymization ledger (from the backup site) is replayed before reopening the service (D-59). The ledger directory is synced to the backup site every 15 minutes and at each backup; ledger copies there are never deleted.
- Retention: 30 daily, 12 monthly. Backup success/failure emailed.
- Restore drill before go-live and every 3 months on a clean machine: restore DB + storage + config, start the stack, log in, open a document; record duration.
- Restic password stored offline by two people.
- Disaster-recovery secrets escrow (`docs/06` NFR-R4b): encrypted file on two USB keys in two places; the quarterly drill rebuilds on a clean machine using **only** the backup and the escrow.

## 4.7 Monitoring

Uptime Kuma (separate small host or the backup machine) checks the public site, `/api/v1/health/live` and certificate expiry every minute; Docker health checks use `/api/v1/health/ready` internally. Node exporter + simple alert rules (disk > 80%, memory, container restarts) send emails. Logs: Docker json-file with rotation (100 MB × 5), application logs kept 90 days.

## 4.8 Operations responsibilities

| Topic | Owner | Rule |
|---|---|---|
| Server SSH access | Developer (operator) | Personal keys only; list in runbook; reviewed quarterly; removal = immediate revocation |
| Backup encryption key | General Manager + developer | Offline copies in two places |
| Production secrets | Developer | Rotated yearly and on any departure; procedure in runbook; escrow file updated after each rotation |
| Updates (OS, Keycloak, PostgreSQL, storage engine, Puck, dependencies) | Developer | Monthly security window; minor/major upgrades tested on staging with a restored copy of synthetic data first |
| Emergency recovery | Developer, GM informed | Runbook: restore latest backup on the standby/backup machine, switch DNS |
| Capacity | Developer | Server size in `docs/06` NFR-F4 is a starting point; review disk and CPU usage monthly and before buying the office hardware |

## 4.9 Migration to the office data center

1. Prepare the new host with the same OS baseline and Compose files.
2. Restore the latest backup there; verify counts, document checksums and logins.
3. Freeze writes (maintenance page), take a final backup, restore it, verify.
4. Switch DNS (low TTL set 48 h before); issue certificates.
5. Keep the old server read-only for 14 days as rollback, then wipe it securely.
