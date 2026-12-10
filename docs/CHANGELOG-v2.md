# Changelog

## Implementation 0.2.0 — 9 December 2026 (owner review round 2)

| Change | Where |
|---|---|
| Trusted browser 30 days after TOTP (D-70): Keycloak extension + flow `aube-browser`, setup script `infra/keycloak/setup-realm.mjs`, custom Keycloak image target in the Dockerfile and CI | infra/keycloak, infra/docker, compose |
| Admin account management in the portal (D-71): `/admin/accounts` API, permission `users.manage`, Keycloak client `aube-user-admin`, own profile + forget-browsers | apps/api/src/accounts, Settings |
| Settings redesigned: side section menu (site + team), full width; My account and Administrators sections | web-admin |
| Keycloak login theme rebuilt on the Stitch admin login design (AR/FR) | infra/keycloak/themes/aube |
| Maintenance page keeps header and footer; dashboard numbers aligned to the reading side; submission detail: long answers wrap, duplicates collapsed to 3 with “show all”, side column scrolls on its own | web-public, web-admin |
| `.env.example`: `AUBE_TRUSTED_DEVICE_KEY`, `KEYCLOAK_USER_ADMIN_CLIENT_ID/SECRET` | .env.example |

## Implementation 0.1.0 — 9 December 2026 (Phase 1 build, M1–M9)

| Change | Where |
|---|---|
| Phase 1 platform implemented: API + worker, public static site with form islands, admin portal, Puck page builder, form builder, production compose/Nginx/scripts | repository |
| Implementation decisions D-63 … D-69 (reason codes, SeaweedFS, multi-choice junction, answer snapshot, Markdown rich text, pg-boss privilege, apply pages) | docs/10 |
| `.env.example`: added public media bucket, Keycloak audit-reader credentials, preview secret, ledger path, renderer/static paths; inline comments moved to their own lines (Docker env files keep them as values) | .env.example |
| Operations runbook | docs/RUNBOOK.md |

## v2.5 — 5 December 2026 (frozen baseline)

| Change | Where |
|---|---|
| External append-only anonymization ledger outside the DB, synced to the backup site, replayed after restore; `request_id` column (D-59) | technical/02, 04, docs/06 NFR-P4b, docs/07 |
| Organization detachment on submission anonymization; `organization_members` in the PII matrix; organization merging deferred to Phase 2 (D-60) | technical/02, 03, docs/02, 03, 07 |
| Release builds serialized; active site settings follow the active release (D-61) | technical/02, docs/07 |
| Upload tokens store form version + slot key; `uploadTokens[]` = `{token, slotKey}` (D-62) | technical/02, 03, docs/07 |
| Complete route → permission matrix incl. GET routes; failed-jobs endpoints | technical/03 |
| SMTP provider assessment checklist in Q-01; README notes the limited email exception | docs/10, README |
| README changelog description fixed | README |


## v2.4 — 5 December 2026 (frozen baseline)

| Change | Where |
|---|---|
| Redaction through one `SECURITY DEFINER` function `privacy_redact` (idempotent, replayed after restore); immutable tables stay non-updatable for the app role; shared-person detachment (D-49) | technical/02 §2.3, docs/07, prompts/02 |
| Interview confirmation persisted as `interview_confirmed` + `interview_held_on`; contact note recommended (D-50) | technical/02, 03, docs/03, 05, prompts/01 |
| Retention table by closure event, incl. COMPLETED, open and spam; spam never deleted (D-51) | docs/06 NFR-P3 |
| Email data flow incl. recipient address and provider assessment (D-52) | docs/06 NFR-H6 |
| Duplicates: entity-specific not-duplicate/merge tables with moved submissions (D-53) | technical/02 |
| Release-based publishing: `current` symlink = truth, full releases, site-wide releases, reconciliation job, `site_releases` (D-54) | docs/12 §12.8, technical/01, 02, docs/07 |
| Category archive-only after first publish (D-55); category settings vs form settings separated | docs/02, 12, technical/02, 03, prompts/01 |
| Escrow: either custodian alone, openings announced (D-56) | docs/06 NFR-R4b |
| Privileged operator rules and break-glass (D-57) | docs/04 |
| Form islands load the form definition live (D-58) | docs/12, technical/03 |
| Route → permission matrix; authentication vs authorization wording | technical/03 §3.3.1, docs/04, docs/06 NFR-S4 |
| Upload request contract (`X-Form-Session`, `categoryCode`, `uploadSlotKey`) | technical/03 |
| Category ACTIVE leftovers removed | technical/01, 03 |
| M3b → M8.1 (RTL + CSP proof of concept); PUB-01 reference; workshop question numbering; WOFF2 build rule | docs/12, 07, 10, assets/README, prompts/02 |


## v2.3 — 5 December 2026 (third review: valid technical fixes)

| Change | Where |
|---|---|
| Design-system files use only self-hosted Tajawal and Montserrat (Google Fonts, Inter, IBM Plex removed) | assets/design-system/tokens.css, AubeDZ_Design-System.html, assets/README.md |
| Interview confirmation ("Interview held" + date) required to accept EXPERT/INVESTOR (D-41) | docs/02 ADM-05, 03 §3.3, 05 BR-03, technical/02, 03, prompts/01 ADM-05, docs/07 |
| One lifecycle on the form; `categories.status` removed (D-42) | docs/03 §3.4, 12, technical/02, 03 |
| Atomic page publishing with rollback (D-43) | docs/12 §12.8, technical/02, 03, prompts/01 CMS-03, docs/07 |
| Disaster-recovery secrets escrow (D-44) | docs/06 NFR-R4b, technical/04, docs/07 |
| Named permissions (D-45) and revocation policy (D-46) | docs/04, technical/03 §3.5, prompts/02 |
| `note_versions` (append-only), detail tables `ON DELETE RESTRICT`, session-bound upload tokens (D-47) | technical/02, 03 |
| Background jobs retry/timeout/dead-letter table | technical/01 §1.6 |
| CSP detail, hardened containers, pinned GitHub Actions, SBOM | docs/06 NFR-S9/S13/S16, technical/04 |
| Health paths standardized to `/api/v1/health/*` | technical/03 |
| Build order: core first, builders in M8, production M9 (D-48) | prompts/02, README |
| New Stitch states: interview checkbox, publish failed, failed jobs, admin profile, permission denied | prompts/01, 03 |

Not adopted from the third review (no benefit for Phase 1): 11-domain database reorganization, `roles`/`user_profiles` tables, Phase 2 financial model detail now (kept as workshop questions, `docs/10` §10.3).


## v2.2 — 4 December 2026 (Phase 1 scope correction)

Source: AUBE-DZ "Phase 1 Scope & Documentation Review" and answers of 4 December (Service request kept, Investor hidden, Withdrawn status added).

| Change | Where |
|---|---|
| Phase 1 = website + administration platform; expert evaluation/assignment, interviews, meetings, negotiations, contracts, investment execution and financial supervision stay offline (D-36) | docs/01, 02, 03 §3.2 and §3.5, 05 BR-03/BR-05, 10, prompts/02 |
| Seven statuses NEW, UNDER_REVIEW, CONTACTED, ACCEPTED, REJECTED, COMPLETED, WITHDRAWN; new transition matrix; archive status and its guard removed (D-37) | docs/03 §3.3, technical/02, prompts/01 |
| Interview guard, `interviews`, `submission_contracts`, `contract_status_history`, `contract_types`, `form_type_rules`, `form_type_required_contracts`, related endpoints, error codes and tabs removed from Phase 1 (design kept for Phase 2) | technical/02 §2.4, technical/03, docs/07 |
| Contact log merged into notes (`notes.kind` NOTE/CONTACT) (D-40) | docs/02 ADM-07, technical/02, technical/03 |
| Categories as data (`categories` table); admins create categories and forms, disable and archive forms (FB-07, FB-08, D-38, ADR-017) | docs/02, 03 §3.4, 12, technical/02, technical/03, prompts/01 FB-01/FB-05 |
| Dashboard KPIs: total, new, under review, contacted, accepted, rejected, completed, follow-ups, recent submissions | docs/02 ADM-02, prompts/01 |
| Submission detail: 5 tabs (Overview, Form data, Documents, Notes & contacts, History) | docs/02 ADM-04, prompts/01, prompts/03 |
| Page editor wording: text, images, buttons, add/edit/remove/reorder sections, new pages | docs/01, docs/12 |
| Acceptance tests for categories, disable/archive, scope check (no interview/contract features) | docs/07 |
| Phase 2 workshop questions 13–14 (online interviews/contracts; termination, guarantees, financial responsibilities) | docs/10 §10.3 |

Points of the scope review already covered in v2.1 (no change needed): form versioning, Puck page editor with drafts/preview/publish, private document storage, backend authorization, audit history, backup restore test, PII matrix, ClamAV signature updates through the `egress` network.


## v2.1 — 4 December 2026

### Added
- **Page builder (Puck) and form builder** in Phase 1: `docs/12-page-and-form-builder.md`, requirements CMS-01..07 and FB-01..06 (`docs/02` §2.6), tables (`technical/02`), endpoints (`technical/03`), modules `cms/` and `forms/`, packages `blocks/` and `forms/`, ADR-013 and ADR-014, Stitch screens CMS-01..05 and FB-01..04, acceptance tests.
- `assets/` with the official logo SVGs, Tajawal and Montserrat fonts, `tokens.css` and design-system reference.
- Decisions D-21 to D-35 (`docs/10`).

### Fixed (second independent review)
| Finding | Resolution | Where |
|---|---|---|
| CRITICAL-01 config files location | `.gitignore` and `.env.example` moved to the package root = repository root; first-commit checklist with `git check-ignore`; pre-commit gitleaks | root, technical/04, README |
| CRITICAL-02 anonymization of shared records | Two levels (submission / person), PII matrix covering every table, documents, outbox, backups; anonymization log replayed after restore; audit rows free of direct personal data | technical/02 §2.3, docs/03 §3.7, docs/06 NFR-P3/P4 |
| CRITICAL-03 idempotency retries | `idempotency_records` (key, payload hash, status, reference, 7-day expiry) and a full behaviour table (201/200/409/422) | technical/02, technical/03 §3.6 |
| CRITICAL-04 contract tracking | `submission_contracts` (several per submission, type, dates, signed document, verifying admin, cancellation reason) + required contracts per form type | docs/03 §3.4–3.5, docs/05, technical/02 |
| CRITICAL-05 interview enforcement | Status separated from outcome everywhere; guard: most recent COMPLETED interview must be POSITIVE; error codes | docs/02 ADM-08, docs/03 §3.3, docs/05 BR-03, technical/03 §3.4 |
| HIGH-01 Keycloak events | Pull job via admin REST API with dedicated read-only client, dedupe by event id, failure alerting, 90-day Keycloak retention | technical/01 §1.6, technical/02 |
| HIGH-02 hash chain concurrency | Per-row chain removed; DB permissions + trigger + nightly checkpoint stored outside the DB (ADR-015) | docs/06 §6.7, technical/02 |
| HIGH-03 person matching | No automatic merge; possible duplicates; admin link / keep separate / unlink | docs/03 §3.6, technical/02, technical/03 |
| HIGH-04 upload failure states | Scan lifecycle PENDING_SCAN/CLEAN/INFECTED/SCAN_ERROR, retries, Retry scan, ClamAV-down behaviour, interrupted uploads | technical/02, technical/03, docs/02 FRM-07 |
| HIGH-05 backup consistency | Ordered backup (DB then storage), immutable objects with delayed deletion, manifest, restore validation | docs/06 NFR-R2, technical/04 §4.6 |
| HIGH-06 outbound connectivity | Network zones edge / data (internal) / egress, outbound allow-list | technical/01, technical/04 §4.5, docs/06 NFR-S12 |
| HIGH-07 brand assets missing | `assets/` folder | assets/README.md |
| HIGH-08 health route | `/api/v1/health/live` (public) and `/api/v1/health/ready` (internal) | technical/03, technical/04 |
| HIGH-09 interview/contract UI | Separate Interviews and Contracts tabs; "Accepted ≠ contract signed" banner | docs/02 ADM-04, prompts/01 |
| MED-01 KPI list | One final KPI list in ADM-02, same in Stitch | docs/02, prompts/01 |
| MED-02 city | Defined as town/municipality | docs/08 |
| MED-03/04 arrays | Junction tables; `document_type_form_types` | technical/02 |
| MED-05 API examples | Error table, examples, idempotency examples | technical/03 |
| MED-06 Keycloak version | Exact tag pinned at M1, quarterly upgrade policy | technical/01, ADR-007 |
| MED-07 export handling | Rules for exports and downloads | docs/04 §4.4 |
| MED-08 TOTP recovery | Account lifecycle and recovery procedure | docs/04 §4.3 |
| MED-09 corrections after decision | Recorded without status change; explicit reopen | docs/03 §3.7 |
| MED-10 sample data | Mockup data marked fictitious | prompts/01, 03 |
| MED-11 archive semantics | Completion conditions, read-only archive, restore rules | docs/03 §3.3, §3.8 |
| MED-12 PUT notes | `POST /admin/notes/{id}/versions` | technical/03 |
| Q-08..Q-18 | Answered by D-23..D-33 | docs/10 |
| Server sizing, ops ownership | Operations responsibilities table | technical/04 §4.8 |

## v2.0 — v1 → v2 (4 December 2026)

## Main changes

- Phase 1 simplified to: public website + forms + two admin accounts (decision D-01).
- Official AUBE DZ brand, contacts, services and copy integrated (`docs/11`).
- Fifth form "Service request" for current services; Investor form hidden behind a flag.
- Diaspora support in all forms.
- One status machine with a transition matrix; contract status and interviews separated from review status.
- New documents: field dictionary (08), glossary (09), decision log (10), brand & content (11), ADRs (technical/05).
- Data model rebuilt: users from Phase 1, people/organizations, typed detail tables, documents + versions, append-only audit enforced in the database.
- API rewritten with command-style transitions, upload tokens, Problem Details errors, concurrency control.
- Stack decisions closed: Prisma, pnpm, pg-boss, shared zod, prerendered public site, Keycloak PKCE, ClamAV, self-hosted anti-spam, storage adapter.
- Security, backup (in Algeria), monitoring and retention defined with concrete values.
- Stitch prompts rewritten with brand, Arabic-first and all missing screens; Claude Code prompt rewritten as `CLAUDE.md`.
- `.env.example` and `.gitignore` corrected.

## Audit findings → resolution

| Finding | Resolution | Where |
|---|---|---|
| C1 Expert identity in Phase 1 | No expert accounts or expert portal in Phase 1 (D-01); expert portal is Phase 2 | docs/01, 02, 04 |
| C2 No identity table in Phase 1 | `users` table from Phase 1 (staff), linked to `people` in Phase 2 | technical/02 |
| C3 Overloaded status, 3 contract lists | One review status machine + separate contract status + interviews table; single matrix | docs/03, technical/02 |
| C4 Info-request return path | Admin contacts applicant off-platform, logs contact, uploads received documents with source; secure links in Phase 2 (D-15) | docs/02, 03 |
| C5 Legal gates | Investor form hidden, no investor/funding wording, legal checklist before go-live | docs/01, 05, 10 |
| C6 Person vs application | `people` + `organizations`; many submissions per person; duplicate warning | docs/03, technical/02 |
| C7 Documents & audit integrity | `documents` + immutable `document_versions` + typed links; DB-enforced append-only audit with hash chain | technical/02, docs/06 |
| C8 Diaspora | Country, E.164 phone, preferred language/channel, remote interviews | docs/02, 08 |
| Interview rule mismatch | Mandatory for Expert and Investor (BR-03, D-13) | docs/03, 05 |
| Expert evaluation timing | Phase 2, per service model | docs/03 |
| Phase leak (account activation) | Moved to Phase 2 | docs/01, 02 |
| Languages SHOULD vs MUST | Arabic default + French = MUST | docs/02, 06 |
| Wrong brand in Stitch | Official tokens, logo, fonts | docs/11, prompts/01 |
| `assigned_expert_id` duplicate | Removed | technical/02 |
| W1–W8 workflow gaps | Follow-up dates, contact log, interview statuses, duplicates, withdrawal/correction/anonymization flows | docs/02, 03 |
| W9 Signature method | Hand-signed, scan uploaded (D-14) | docs/05 |
| W10–W17 Phase 2 gaps | Listed as Phase 2 workshop questions; data model extensions prepared | docs/10, technical/02 |
| W18 Clients / current services | Service request form | docs/01, 02, 08 |
| D4–D19 database findings | Resolved in the new model (decisions in Phase 2 table, contract history, reference tables, CHECK constraints, row_version, reference format, retention, AI tables reserved) | technical/02 |
| B1–B13 backend findings | Command endpoints, upload tokens, Prisma, policy service, audit in transaction, zod, pg-boss, Problem Details, static content, validated config, idempotency, no public lookup | technical/01, 03, 05 |
| U1–U8 Stitch findings | Brand, AR-first, official copy, diaspora, RTL cases, design system first, screen IDs | prompts/01, 03 |
| S1 MinIO maintenance | Storage adapter; production engine chosen at pre-production gate (ADR-006) | technical/05 |
| S2–S18 security & infrastructure | Backups in Algeria, no foreign services, Docker/UFW rule, consoles not exposed, upload rules, streaming downloads, RPO/RTO, secrets, env/gitignore fixes, GitHub settings, hardening, monitoring, logging, headers, CI/CD, TLS | docs/06, technical/04 |

## Remaining items (non-blocking for coding)

SMTP details, hosting provider and backup site, legal notice data, lawyer review and ANPDP formalities, Arabic street spelling, own photos, production storage engine — see `docs/10` §10.2.
