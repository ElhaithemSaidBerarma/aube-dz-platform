# AUBE-DZ Digital Ecosystem — Project Documentation v2.5

**Owner:** AUBE DZ INVEST PRO SARL (Hussein Dey, Algiers)
**Version:** 2.5 — 5 December 2026 (**frozen baseline**)
**Status:** Approved baseline for Phase 1 implementation (decisions D-01 to D-62 in `docs/10-decision-log-and-open-questions.md`).

This package is the single source of truth for designing (Google Stitch) and building (Claude Code) the AUBE-DZ platform. Version 2 replaced version 1 entirely; version 2.1 added the page builder and form builder and fixed the findings of the second independent review; version 2.2 simplifies Phase 1 to a website and administration platform (offline interviews and contracts, seven statuses, admin-created categories); version 2.3 applies the third review's valid technical fixes (interview confirmation, single form lifecycle, atomic publishing, secrets escrow, permissions, hardening, self-hosted fonts); version 2.4 closed data-integrity and publishing gaps; version 2.5 adds the external anonymization ledger, organization rules, release serialization and the complete permission matrix, and freezes the baseline for M1 — see `CHANGELOG-v2.md`. It integrates the official AUBE-DZ brand, contacts, services and asset files.

## Phase 1 in one paragraph

A bilingual (Arabic first, French second) public website presents AUBE-DZ and its services and offers application forms. A visitor submits a form without creating an account and receives a reference number (and, when email is configured, a confirmation email). Two AUBE-DZ administrators (and only them) log in to a private portal to review submissions, change their status, write internal notes and contact notes (phone, WhatsApp, email, meeting), see the status history, attach documents received later, export lists to Excel, and **edit the website pages, the forms and the application categories themselves without code** (page builder based on Puck, in-house form builder — `docs/12`). Every action is recorded in an audit log. **There are no applicant, expert, trainer or investor accounts in Phase 1.** Expert evaluation, interviews, meetings, negotiations, contracts and investment execution stay offline (D-36); admins record the outcome as a status change and a note.

## Phase 1 public forms

| Form | Visible at launch | Purpose |
|---|---|---|
| Service request (طلب خدمة / Demande de service) | Yes | Request one of AUBE-DZ's current services (domiciliation, company creation, administrative advice, orientation, strategic study, lawyer/notary via partners) |
| Project holder (حامل مشروع / Porteur de projet) | Yes | Submit a project for support or incubation |
| Expert (خبير / Expert) | Yes | Apply to join the AUBE-DZ expert network |
| Trainer (مكوّن / Formateur) | Yes | Apply to provide training |
| Investor (مستثمر / Investisseur) | **No** — built, hidden behind feature flag `FEATURE_INVESTOR_FORM=false` | Switched on only after legal validation and an explicit AUBE-DZ decision |
| New categories | Created by admins | Any additional application type with its own form (form builder, `docs/12`) |

## Package contents

| File | Content |
|---|---|
| `CHANGELOG-v2.md` | What changed (v1 → v2 → v2.1 → v2.2 → v2.3 → v2.4 → v2.5) and how each review finding was resolved |
| `.env.example`, `.gitignore` | Repository-root configuration files (copy to the root of the code repository as they are) |
| `assets/` | Official logo files, fonts and design tokens |
| `docs/01-product-vision-and-scope.md` | Organization, audience, services, phases, scope boundaries |
| `docs/02-functional-requirements.md` | Numbered requirements with priority (MUST / SHOULD / LATER) |
| `docs/03-user-workflows-and-status-model.md` | Workflows, status machine, transition matrix |
| `docs/04-roles-permissions.md` | Phase 1 roles and Phase 2/3 role plan |
| `docs/05-business-rules-and-contracts.md` | Business rules, contracts, investment and expense governance |
| `docs/06-non-functional-requirements.md` | Security, privacy, data residency, reliability, performance, accessibility |
| `docs/07-acceptance-criteria.md` | Testable go-live checklist |
| `docs/08-form-field-dictionary.md` | Every form field: type, rule, purpose, visibility |
| `docs/09-glossary.md` | Arabic / French / English terminology |
| `docs/10-decision-log-and-open-questions.md` | Approved decisions and the remaining non-blocking questions |
| `docs/11-brand-content-and-contacts.md` | Official brand, typography, colors, contacts, website copy (AR/FR) |
| `docs/12-page-and-form-builder.md` | Page builder (Puck) and form builder: scope, components, versioning, gates |
| `technical/01-technical-architecture.md` | Stack, components, environments, architecture decisions |
| `technical/02-data-model.md` | Phase 1 schema and Phase 2/3 extensions |
| `technical/03-api-specification.md` | REST endpoints, standards, error format |
| `technical/04-local-development-and-deployment.md` | Repository, local setup, CI/CD, Algerian server, backups, migration |
| `technical/05-architecture-decision-records.md` | ADR-001 to ADR-017 |
| `prompts/01-stitch-ui-ux-master-prompt.md` | Google Stitch master prompt and per-screen prompts |
| `prompts/02-claude-code-project-prompt.md` | Instructions for Claude Code |
| `prompts/03-stitch-screen-checklist.md` | Screen inventory with stable IDs |

## Confirmed technical decisions

Local development on the developer's PC · GitHub (private repository) · React + Vite + TypeScript · Tailwind CSS · NestJS + TypeScript · PostgreSQL · Prisma · Keycloak · S3-compatible object storage (MinIO API) · Puck page editor · Docker + Docker Compose · Nginx · Google Stitch for UI/UX · Claude Code for implementation · first production on a dedicated server hosted in Algeria · later migration to an AUBE-DZ in-office data center. All production data and documents stay on AUBE-DZ-controlled infrastructure in Algeria; the only exception is the limited, assessed email flow of `docs/06` NFR-H6 (recipient address, name, reference, category), and only once SMTP is approved.

## Implementation order

1. Read `docs/01`, `docs/10` and `docs/02`.
2. Stitch: build the design system from `docs/11`, then the Phase 1 screens (`prompts/01`, `prompts/03`).
3. Repository skeleton and CI (`technical/04`).
4. Public site and forms from seeded content (Release 1.0).
5. Admin portal (Release 1.0).
6. Page builder and form builder after the core works (Release 1.0, same release; RTL proof of concept first) — D-48.
7. Pre-production gate: security checks, backup and restore drill, legal checklist (`docs/07`).
8. Go live on the Algerian server.
9. Phase 2 specification workshop (questions in `docs/10`, section 3).

## Legal notice

This package is a product and engineering baseline, not legal advice. Before production, AUBE-DZ completes the legal checklist in `docs/05` section 9 (personal data under Law 18-07 as amended by Law 25-11, ANPDP formalities, privacy notice text, retention schedule). Investment intermediation, the Model 1 guarantee and funds passing through AUBE-DZ are Phase 2 topics and require separate legal validation before any implementation.
