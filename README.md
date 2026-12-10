# AUBE DZ — Digital Ecosystem, Phase 1

Bilingual public website (Arabic RTL by default, French LTR) with application forms, a private admin portal for the two AUBE DZ administrators, a **page builder** (Puck) and a **form builder** — built to the frozen specification v2.5 in [`docs/`](docs/SPEC-README.md).

> Phase 1 only. No applicant/expert/investor accounts, no interviews, contracts or investment features (D-36). Phase 2 is a separate workshop.

## What is in the box

| Part | Path | Tech |
|---|---|---|
| API + background worker (one image, `APP_MODE=api\|worker`) | `apps/api` | NestJS 11, Prisma 6, PostgreSQL 16, pg-boss, Keycloak JWT, S3 adapter, ClamAV |
| Public site renderer + form island | `apps/web-public` | React 19, Vite 6, Tailwind 4 — pages rendered to **static HTML** at publish time |
| Admin portal | `apps/web-admin` | React SPA, Keycloak PKCE (tokens in memory), Puck editor, form builder |
| Shared rules (statuses, transitions, permissions, schemas, block allow-list) | `packages/shared` | zod |
| Form definitions, validation (browser = server), renderer | `packages/forms` | |
| Page-builder blocks (editor = static renderer) | `packages/blocks` | Puck 0.24 |
| Brand tokens, self-hosted fonts (WOFF2), icons | `packages/ui` | |
| Dev + production infrastructure | `infra/` | Docker Compose, Nginx, Keycloak realm/theme, scripts |

## Quick start (development, synthetic data only)

Requirements: Node 22, pnpm 10 (`npm i -g pnpm@10`), Docker Desktop.

```bash
pnpm install
cp .env.example .env               # dev values work as they are
pnpm dev:infra                     # builds the Keycloak extension once, then PostgreSQL :5433, Keycloak :8080, SeaweedFS (S3) :8333, ClamAV :3310, Mailpit :8025
pnpm keycloak:setup                # waits for Keycloak, then login flow (2FA once per browser) + accounts client
pnpm build:packages && pnpm fonts  # shared packages + WOFF2 fonts
pnpm db:migrate && pnpm seed:demo  # reference data, 5 forms, 9 pages, 40 fictitious submissions
pnpm build:public                  # SSR renderer + form island used by the worker
pnpm --filter @aube/api build
(cd apps/api && node dist/main.js)                     # API  → http://localhost:3000 (also serves the public site in dev)
(cd apps/api && APP_MODE=worker node dist/main.js)     # worker: scans, emails, site releases, jobs
pnpm dev:admin                                         # admin → http://localhost:5174/admin/
```

The worker builds the first site release on start. Public site: **http://localhost:3000/ar/** and `/fr/`.

### Dev admin accounts (dev realm only — never in production)

| User | Password | TOTP key (add to any authenticator app) |
|---|---|---|
| `admin1` | `Admin1-dev-password` | `MF2WEZJNMRSXMLLUN52HALLTMVRXEZLUFUYDC` |
| `admin2` | `Admin2-dev-password` | `MF2WEZJNMRSXMLLUN52HALLTMVRXEZLUFUYDE` |

Keycloak admin console (dev): http://localhost:8080 — `kcadmin` / `kcadmin_dev`. Mailpit (set `SMTP_ENABLED=true` to see emails): http://localhost:8025.

## Tests

```bash
pnpm test            # unit: status machine (every transition), form locks/validation, sanitizer, route→permission matrix
pnpm test:api-flow   # integration against the running stack: public flow (17 checks) + admin flow (71 checks)
pnpm test:e2e        # Playwright: AR + FR forms on a 360 px phone, admin login with TOTP, status, note, export, editors
```

Last local run (2026-12-09): **153 unit tests, 88 integration checks (17 public + 71 admin), 6 Playwright tests — all passing.** Not covered by an automated run here: the EICAR virus test (see "Before go-live").

## How the main rules are enforced

- **Statuses** (`docs/03` §3.3): one table in `packages/shared/src/status-machine.ts`, used by API and UI; reasons, interview confirmation (Expert/Investor), optimistic concurrency (`rowVersion` → 409).
- **Audit**: every state change writes its audit row in the same transaction; `audit_events` is append-only (grants + trigger, even for the owner).
- **Anonymization**: only through the `privacy_redact` SQL function (two levels, shared-person/organization detachment), appended to the external ledger `var/privacy-ledger/ledger.jsonl`; `scripts/replay-ledger.mjs` re-applies it after a restore.
- **Uploads**: session- and slot-bound single-use tokens, magic-byte check, images re-encoded, ClamAV scan, download only when CLEAN, every view/download logged.
- **Publishing**: a page publish creates an immutable version and a **complete** release directory; the `current` symlink switches only after every file is verified (D-43/D-54). Reconciliation every 5 minutes. One-click rollback in *Pages → Versions du site*.
- **Forms**: locked core/reporting fields, immutable keys and option codes, fields with answers are retired; each submission keeps its form version; public forms load the definition live (D-58).
- **Security**: deny-by-default guard + named permission per route (test fails if one is missing), strict CSP (no inline scripts), self-hosted fonts, no third-party calls, Pino redaction.

## Production

See [`docs/RUNBOOK.md`](docs/RUNBOOK.md): server preparation, `infra/compose/docker-compose.prod.yml` (three network zones, hardened containers), Nginx/TLS, production realm (`infra/keycloak/realm-prod`), `deploy.sh`, `backup.sh`, `restore.sh`, restore drill and secrets escrow.

## Deviations from the specification (recorded as decisions D-63 … D-71 in `docs/10`)

- `submission_status_history.reason_code` added (needed by the spam-retention rule).
- SeaweedFS used for S3 storage (MinIO images no longer published; ADR-006 candidate).
- Enum multi-choice reporting fields share one junction table `submission_multi_choices` (services and sectors keep FK tables).
- Non-core answers are also kept as a JSON snapshot per submission (detail rendering, export) in addition to the typed reporting columns.
- Rich text is a restricted Markdown subset rendered to React elements (no HTML ever stored or rendered).
- Runtime role has `CREATE` on its own database (pg-boss creates its schema objects); it still has no DDL rights in `public`.
- TOTP is asked once per browser, then the browser is trusted for 30 days (D-70, Keycloak extension `infra/keycloak/extensions/trusted-device`, flow created by `node infra/keycloak/setup-realm.mjs`).
- Admin accounts can be managed from the portal (Settings → Administrators) instead of only the Keycloak console (D-71).

## Before go-live (cannot be done from the developer PC)

Legal checklist `docs/05` §5.9 (privacy text reviewed by a lawyer, ANPDP), Algerian hosting + backup site (Q-02), SMTP assessment (Q-01), legal-notice data (Q-03), Arabic street spelling (Q-05), own photos (Q-06), EICAR test, restore drill on a clean machine, secrets escrow, external port scan, securityheaders.com, Lighthouse, verify the pinned GitHub Action SHAs, confirm the wilaya list (seeded: the 58 official wilayas).
