# 5. Architecture Decision Records

Format: context → decision → consequences. A new ADR is added for every structural change.

**ADR-001 Modular monolith.** One NestJS application (api + worker modes) with strict module boundaries. Simpler for one developer than microservices; modules can be extracted later if ever needed.

**ADR-002 Prisma as ORM.** Typed client, reliable migrations, Decimal support. Roles, triggers, CHECK constraints and trigram indexes are written as raw SQL migration steps. Consequence: migration files (`migration.sql`) must be committed (see `.gitignore`).

**ADR-003 pnpm workspaces monorepo.** One repository for apps and shared packages; consistent versions; fast installs.

**ADR-004 pg-boss for background jobs.** Jobs (virus scan, emails, cleanup, anonymization, audit checkpoint, Keycloak event import, static page rendering) are stored in PostgreSQL. No Redis to run, secure or back up. Redis + BullMQ can be introduced in Phase 2 only if load requires it.

**ADR-005 Shared zod schemas.** The same schemas validate React forms and NestJS requests (nestjs-zod), and generate OpenAPI types. Prevents front/back drift.

**ADR-006 S3-compatible storage behind an adapter.** MinIO Community Edition entered maintenance mode and its upstream repository was archived in late 2025, so free upstream security fixes and images are no longer guaranteed. The code talks only to the S3 API through `StorageAdapter`. Development uses a pinned MinIO image. The production engine (maintained MinIO build/extended support, SeaweedFS or Garage) is chosen at the pre-production gate after a restore test. Consequence: no MinIO-specific features in code.

**ADR-007 Keycloak from Phase 1.** Exact image tag of the latest stable release pinned at M1 and written here; quarterly upgrade after a staging test; release notes reviewed for breaking changes. Realm `aube-dz`; realm role `admin`; public client `aube-admin-web` (PKCE); confidential client `aube-audit-reader` (service account, `view-events` only) for the login-event import (`technical/01` §1.7); TOTP required; brute-force detection; password policy; events enabled for audit. Login theme = Keycloak default theme customized with AUBE DZ CSS, logo and AR/FR messages (no Keycloakify in Phase 1). Keycloak uses its own database. Realm export without secrets is versioned.

**ADR-008 Two frontends, public pages rendered to static HTML at publish time.** Public pages come from the page builder; the worker renders each published page per language to static HTML (with hydrated form islands) and writes it to a volume served by Nginx (SEO, speed on mobile networks). A full re-render runs after each deployment. `web-admin` is a SPA served under `/admin/`; admin code never ships to visitors.

**ADR-009 Self-hosted anti-spam.** Honeypot + minimum fill time + IP rate limit + ALTCHA proof-of-work. No Google reCAPTCHA (data leaves Algeria).

**ADR-010 Lightweight monitoring.** Uptime Kuma + node exporter alerts by email in Phase 1. Prometheus/Grafana and self-hosted error tracking (GlitchTip) considered in Phase 2.

**ADR-011 Uploads with temporary tokens.** Files are uploaded during the form to a quarantine prefix and referenced by single-use tokens in the final submission; orphans are deleted after 24 h; ClamAV scan before files become downloadable.

**ADR-012 Feature flags by environment variable.** `FEATURE_INVESTOR_FORM`, `FEATURE_SHOW_PRICES`, `SMTP_ENABLED` are read at startup and exposed to the public site through `/public/config`; changing them requires a restart, which is acceptable in Phase 1.

**ADR-013 Puck as page builder.** Puck (`@puckeditor/core`, MIT, React) renders our own AUBE DZ block components, stores pages as JSON in PostgreSQL, has no hosted dependency and allows editor translation. Alternatives rejected: GrapesJS (HTML-centric, harder to keep brand components), Craft.js (lower activity), Builder.io/Plasmic (hosted SaaS, data leaves Algeria), full CMS such as Payload/Strapi/Directus (an extra server and admin UI to secure and back up for one developer). Risks: pre-1.0 versioning (pin exact version, upgrade deliberately); RTL not documented (proof of concept is the first task of M8.1; fallback: editor UI in French/LTR with an RTL canvas).

**ADR-014 In-house form builder.** Forms are deeply tied to our data model, legal fields, anti-spam and admin views. A focused builder (steps, field list, properties panel, dnd-kit ordering, AR/FR labels, versions) with locked core fields is cheaper to secure than adapting a generic tool. SurveyJS Form Library is MIT but its visual Creator requires a paid commercial licence; Form.io's builder is tied to its platform; react-jsonschema-form and JSON Forms have no visual builder. Fallback if needs grow: SurveyJS Creator (licence purchase) with our renderer kept for the public site.

**ADR-015 Audit integrity without a per-row hash chain.** Append-only enforced by DB permissions + trigger, audit rows free of direct personal data, and a nightly count + SHA-256 checkpoint stored outside the database (backup manifest + email). A per-row chain adds write serialization for little benefit with two admins; it may be revisited in Phase 2.

**ADR-016 No automatic identity merging; durable idempotency records.** Public submissions always create new person records; admins link duplicates explicitly (reversible). Submission retries are handled by `idempotency_records` with payload hash and stored reference (`technical/03` §3.6).

**ADR-017 Phase 1 keeps offline operations offline; categories as data.** Interviews, contracts and expert work are not modelled in Phase 1 (D-36): fewer tables, endpoints, guards and screens for one developer. Notes (kind NOTE/CONTACT) record outcomes. Application categories are rows in `categories` (not a code enum), so admins can add categories; built-in categories keep typed detail tables for filters and exports, custom categories store answers in `submission_custom_answers`. The Phase 2 interview/contract design from v2.1 is kept in `technical/02` §2.4.
