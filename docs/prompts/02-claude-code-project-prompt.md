# Claude Code — AUBE-DZ Project Instructions (v2.5)

Copy this file to the repository root as `CLAUDE.md`.

## Read first
`README.md`, `docs/01`, `docs/02`, `docs/03`, `docs/08`, `docs/10`, `docs/11`, `docs/12`, `technical/01`–`05`, `assets/README.md`. These files are the requirements. If code and documentation disagree, stop and ask; do not silently choose.

## Product rules (Phase 1)
1. Public website (Arabic default RTL, French LTR) + private admin portal. Nothing else.
2. No accounts except the two admin accounts in Keycloak. No expert, trainer, investor or applicant login.
3. Launch categories: SERVICE_REQUEST, PROJECT_HOLDER, EXPERT, TRAINER visible. INVESTOR is built but hidden by `FEATURE_INVESTOR_FORM=false` and rejected by the API while hidden. Admins can create more categories (`categories` table, FB-07/FB-08).
4. Seven statuses and transitions exactly as `docs/03` §3.3 (NEW, UNDER_REVIEW, CONTACTED, ACCEPTED, REJECTED, COMPLETED, WITHDRAWN), including the interview confirmation for EXPERT/INVESTOR (D-41); BR-01..BR-16 in `docs/05`.
5. **Do not build** interview, contract, expert-assignment, expert-evaluation, investor/project dashboard or investment features: they are offline in Phase 1 (D-36). Admins record outcomes with status changes and notes (kind NOTE or CONTACT). If a task seems to need one of them, stop and ask.
5b. Page builder (Puck, allow-listed blocks only) and form builder (categories, locked core fields, versions, disable/archive) per `docs/12`.
6. Official AUBE DZ brand from `docs/11` and the files in `assets/` (tokens, French logo, Tajawal/Montserrat, no light weights). Never recreate the logo.
7. No prices and no investor/funding wording on public pages while flags are off.
8. Phase 2 and Phase 3 features are out of scope until explicitly requested.

## Technical rules
- pnpm monorepo: `apps/web-public`, `apps/web-admin`, `apps/api`, `packages/shared`, `packages/ui` (`technical/04`).
- TypeScript strict everywhere; ESLint + Prettier.
- Shared zod schemas for every form and API payload (front and back).
- Prisma + raw SQL for roles, triggers, CHECK constraints; follow `technical/02` exactly. Present the Prisma schema for review before the first migration.
- Every state change: service method in a transaction that also writes history and `audit_events`.
- Optimistic concurrency with `rowVersion` on mutable aggregates.
- Authorization: Keycloak JWT guard + named permission per route (`docs/04`, D-45; role `admin` maps to all permissions in Phase 1); refuse tokens of DISABLED users; deny by default.
- Uploads through temporary tokens bound to the form session and category (D-47), quarantine, ClamAV, download only when CLEAN, access logged.
- Errors as RFC 9457 Problem Details with stable codes.
- Money as `NUMERIC(18,2)` and strings in JSON; timestamps UTC.
- i18n keys for every string (AR and FR files complete); Tailwind logical properties (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`).
- No external runtime calls with personal data: no Google Fonts, reCAPTCHA, analytics or SaaS error tracking.
- Logs: Pino, redact email/phone/tokens; never log document contents.
- Never commit secrets, real data or dumps; commit Prisma migration files. `.gitignore`/`.env.example` at the repository root; pre-commit gitleaks.
- Idempotent submissions exactly as `technical/03` §3.6; no automatic person merging; anonymization per the PII matrix (`technical/02` §2.3).
- Page content is sanitized server-side; no block may render raw HTML. Publishing is atomic: never switch the live page before a successful render (D-43).
- Background jobs follow the retry/timeout table of `technical/01` §1.6; every handler is idempotent.
- Containers non-root and hardened per `docs/06` NFR-S16; GitHub Actions pinned to commit SHAs.
- Detail tables use `ON DELETE RESTRICT`; notes are append-only versions (`note_versions`).
- Anonymization only through the `privacy_redact` database function (D-49), each one also appended to the external ledger (D-59); never grant the runtime role UPDATE on immutable tables.
- Every admin route declares a permission from `technical/03` §3.3.1; route-permission test required.
- Fonts: convert the TTF files in `assets/fonts/` to WOFF2 at build time (Tajawal 500/700/800, Montserrat variable 500–800 only) into `packages/ui/fonts/`; serve them from our own domain; CI fails if any built HTML/CSS references an external font or script host.

## Tests (required for each feature)
- Unit tests for schemas, status machine (every allowed and forbidden transition, reason rule), reference generator, policy checks, form-definition validation (locked fields), page-content sanitization.
- Integration tests (PostgreSQL container) for submission creation, idempotency, uploads, transitions, audit append-only, exports.
- Route-security test: every admin route returns 401 without token and 403 without `admin` role.
- Playwright smoke tests: submit each visible form in AR and FR on mobile viewport; admin login (test realm), change status, add note, export.

## Working method
1. Inspect the repository; summarize current state.
2. Propose a short plan for one feature; wait for approval when it changes the data model or a documented rule.
3. Implement one feature at a time on a feature branch.
4. Run lint, typecheck, tests and build; report exact commands and results. Never claim a test passed without running it.
5. Update documentation in the same PR when behaviour changes; add an ADR for structural changes.

## Milestones
Core application first, no-code builders after (D-48). Page and form data structures exist from M2; until M8, pages come from seeded Puck JSON and forms from seeded form definitions.
1. M1 Skeleton: monorepo, Docker Compose dev (PostgreSQL, Keycloak with realm import, MinIO, ClamAV, Mailpit), health endpoint, CI (pinned actions), `packages/ui` tokens and self-hosted fonts.
2. M2 Reference data + full data model (incl. categories, forms, form_versions, pages, page_versions) + seed.
3. M3 Public site blocks and static rendering (AR/FR) from seeded page data.
4. M4 Form renderer from seeded form definitions + session-bound uploads + idempotent submission API + confirmation (+ email if enabled).
5. M5 Admin auth (PKCE, TOTP, named permissions, revocation check) + dashboard + list + detail.
6. M6 Status machine (incl. interview confirmation), notes (`note_versions`) and contact notes, status history, follow-ups, admin uploads, possible duplicates.
7. M7 Export, audit viewer, failed-jobs panel, Keycloak event import, audit checkpoint, anonymization (two levels).
8. M8 No-code: M8.1 Puck RTL + CSP proof of concept; M8.2 page builder (Puck editor, drafts/versions/locks, release-based publishing with reconciliation, media, site settings); M8.3 form builder (categories, draft, validate, publish, versions, preview, disable/archive).
9. M9 Production compose (hardened containers), Nginx + CSP, backups/restore + secrets escrow drill, monitoring, go-live checklist (`docs/07`).
