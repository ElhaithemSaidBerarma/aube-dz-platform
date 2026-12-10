# 1. Technical Architecture

## 1.1 Stack

| Layer | Choice | Notes |
|---|---|---|
| Monorepo | pnpm workspaces | ADR-003 |
| Public website | React + Vite + TypeScript; pages rendered to static HTML at publish time from page-builder data | ADR-008, ADR-013 |
| Page builder | Puck (`@puckeditor/core`, MIT), exact version pinned at M1 | ADR-013 |
| Form builder | In-house (admin portal), form definitions as versioned JSON; dnd-kit for reordering | ADR-014 |
| Rich text sanitization | sanitize-html on the server with a strict allow-list | |
| Admin portal | React + Vite + TypeScript SPA | Separate app; never shipped to public visitors |
| Styling | Tailwind CSS with AUBE DZ tokens; logical properties for RTL | `docs/11` |
| UI components | Headless accessible primitives (Radix UI) + own components in `packages/ui` | |
| Forms | React Hook Form + zod (shared schemas) | ADR-005 |
| i18n | i18next (react-i18next); AR default, FR | |
| Backend | NestJS + TypeScript (strict) | Modular monolith |
| ORM / migrations | Prisma; raw SQL migrations for roles, triggers, constraints | ADR-002 |
| Database | PostgreSQL 16 | One server, databases `aube_app` and `keycloak` |
| Identity | Keycloak — latest stable release at M1 pinned to an exact version tag (e.g. `quay.io/keycloak/keycloak:<x.y.z>`), recorded in ADR-007; upgraded quarterly after testing on staging | ADR-007 |
| Object storage | S3-compatible via adapter; MinIO in development | ADR-006 |
| Background jobs | pg-boss (queue in PostgreSQL) | ADR-004 |
| Antivirus | ClamAV daemon container | |
| Anti-spam | Honeypot + timing + rate limit + ALTCHA (self-hosted proof-of-work) | ADR-009 |
| Email | SMTP (Nodemailer), optional by flag | |
| Excel export | exceljs (streamed) | |
| Reverse proxy | Nginx (TLS, static files, rate limits, security headers) | |
| Containers | Docker + Docker Compose | |
| Monitoring | Uptime Kuma + Docker health checks + node exporter alerts by email | ADR-010 |
| Logs | Pino JSON logs, redaction, rotation | |
| CI | GitHub Actions | `technical/04` |

## 1.2 Runtime architecture (production)

```text
Internet
  │ 443/80
  ▼
Nginx ──► /            static public site (rendered at publish time, AR/FR)
      ──► /admin/      static admin SPA
      ──► /media/      public media (images from the page builder, via API cache)
      ──► /api/        NestJS API ──► PostgreSQL (aube_app)
      ──► /auth/       Keycloak (login pages only; admin console blocked)
                         └──► PostgreSQL (keycloak)
                    NestJS worker (same image, WORKER mode)
                         ├──► pg-boss jobs (in aube_app)
                         ├──► page renderer → public_site volume (served by Nginx)
                         ├──► Keycloak events pull (admin REST API)
                         ├──► ClamAV (internal)
                         ├──► Object storage (internal, private bucket)
                         └──► SMTP (outbound, optional)
```

Network zones (detail in `technical/04` §4.5): `edge` (Nginx ↔ API, Keycloak), `data` (internal: PostgreSQL, object storage, ClamAV — no Internet), `egress` (API, worker, Keycloak — outbound SMTP and HTTPS only). Only Nginx publishes ports.

## 1.3 Backend modules

```text
apps/api/src/
  core/            config (validated), prisma, logging, errors (RFC 9457), i18n, request-id, health
  security/        rate limiting, anti-spam (honeypot, timing, ALTCHA), feature flags
  identity/        Keycloak JWT guard, roles, current admin, policy service
  infrastructure/
    storage/       S3 adapter (put, get stream, delete, presign disabled by default)
    mail/          SMTP adapter, AR/FR templates
    jobs/          pg-boss setup, job registry
    antivirus/     ClamAV client
  reference/       wilayas, countries, sectors, services, document types, privacy notice versions
  people/          people, organizations, possible-duplicate queries, link / keep-separate / unlink
  submissions/     public submission, idempotency, admin queries, status machine (7 statuses), assignment, follow-up, details per built-in category, custom answers
  uploads/         temporary upload tokens, quarantine, scan lifecycle (PENDING_SCAN/CLEAN/INFECTED/SCAN_ERROR, retries), orphan and delayed object cleanup
  documents/       documents, versions, admin upload, secure download, access log
  notes/           internal notes and contact notes (kind NOTE/CONTACT) with versions
  privacy/         correction, submission- and person-level anonymization (PII matrix), anonymization log replay, retention jobs
  forms/           categories (settings) and form builder: form lifecycle, drafts, validation of definitions, publication, versions, zod schema generation
  cms/             page builder: pages, drafts, versions, locks, sanitization, media library, site settings, static rendering job
  exports/         Excel export
  audit/           audit service (same transaction), audit query, nightly integrity checkpoint, Keycloak login-event import
  notifications/   email outbox and sending jobs
  dashboard/       aggregate queries
  -- Phase 2: accounts, expert-portal, evaluations, decisions, interviews, contracts, projects, investments, finance
  -- Phase 3: ai
```

Rules:
- Modules use each other only through exported services.
- Every state-changing service method runs in a transaction that also writes the audit event.
- Status changes go through `SubmissionStatusMachine`, which reads the transition table of `docs/03` §3.3 (from `packages/shared`) and the category settings (interview required).
- The API process and the worker process run from the same image (`APP_MODE=api|worker`).

## 1.4 Frontend structure

```text
apps/web-public/   page renderer (Puck <Render> with the AUBE DZ block components), form islands, confirmation; used by the worker to render static HTML
apps/web-admin/    login redirect (Keycloak PKCE), dashboard, list, detail, audit, export, Puck editor, form builder, media, site settings
packages/shared/   zod schemas, enums, status machine table, API types, i18n keys
packages/ui/       tokens (from docs/11 and assets/), Tailwind preset, self-hosted fonts, components (Button, Input, Select, PhoneInput, FileUpload, Badge, Table, Tabs, Modal, Toast, Stepper)
packages/blocks/   page-builder blocks (Hero, RichText, ServicesGrid, …) + Puck config, shared by the editor and the renderer
packages/forms/    form definition types, renderer (React Hook Form) and zod schema generator, shared by public site, admin preview and API
```

## 1.5 Environments

| Environment | Where | Data | Notes |
|---|---|---|---|
| local | Developer PC | Synthetic seed only | Docker Compose for PostgreSQL, Keycloak, MinIO, ClamAV, Mailpit |
| staging (optional) | Same Algerian server, separate stack, or a small VM | Synthetic | Rehearsal of deployments and migrations |
| production | Algerian dedicated server | Real | Only place with personal data |
| office-dc | Future AUBE-DZ data center | Migrated | Same images and env contract |

## 1.6 Background jobs policy (pg-boss)

| Job | Attempts | Back-off | Timeout | On final failure |
|---|---|---|---|---|
| Virus scan | 5 | 1, 5, 15, 60, 240 min | 2 min | SCAN_ERROR, admin "Retry scan", operator email |
| Email send | 5 | 1, 5, 15, 60, 240 min | 30 s | outbox FAILED, visible on the submission |
| Page / site render | 3 | 1, 2, 5 min | 2 min (page), 10 min (site) | release FAILED, active release unchanged, "Retry" |
| Release reconciliation | every 5 min | — | 1 min | operator email if DB and active release still differ |
| Anonymization | 3 | 5 min | 5 min | request stays PENDING, operator email (never half-applied: one transaction) |
| Retention, cleanup, audit checkpoint, Keycloak event sync | 3 | 10 min | 10 min | operator email; next run catches up |

Rules: every job handler is idempotent (safe to run twice, keyed by entity id + version); failed jobs stay in pg-boss's archive for 30 days (dead-letter); a "Jobs" panel in the admin audit area lists failed jobs with "Retry"; the worker stops gracefully on SIGTERM (stops fetching, finishes running jobs within 30 s); a job not finished before its timeout is retried.

## 1.7 Keycloak login events → audit log

- Keycloak realm events enabled for LOGIN, LOGIN_ERROR, LOGOUT, CODE_TO_TOKEN_ERROR, UPDATE_TOTP, REMOVE_TOTP; admin events enabled; event expiration 90 days.
- A confidential client `aube-audit-reader` (service account, role `view-events` only) is used by the worker.
- Every 5 minutes the worker calls the Keycloak admin REST API for events after `idp_event_sync.last_event_time` (with 1-minute overlap), maps each event to `audit_events` (actor = `users` row by `idp_subject`; unknown subject → actor NULL with the username masked), and inserts with `external_event_id` UNIQUE, so duplicates are ignored.
- On failure the job retries; after 1 hour of failures the operator is alerted by email. Because Keycloak keeps events for 90 days, an outage of the job does not lose events.
- First successful login also creates/updates the `users` row (just-in-time provisioning); a disabled Keycloak user is marked DISABLED at the next sync.

## 1.8 Architecture principles

API-first with OpenAPI · strict TypeScript · shared validation · migrations only · deny by default · server-side state machines · append-only audit · data minimization · container portability · no foreign service with personal data · simple enough for one developer.
