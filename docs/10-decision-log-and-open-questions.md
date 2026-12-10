# 10. Decision Log and Open Questions

## 10.1 Approved decisions

| ID | Date | Decision | Approved by |
|---|---|---|---|
| D-01 | 2026-12-04 | Phase 1 = public website + forms + admin portal only. No applicant, expert, trainer or investor accounts. | AUBE-DZ |
| D-02 | 2026-12-04 | Investor form built but hidden at launch (`FEATURE_INVESTOR_FORM=false`); switched on after legal validation. No investor/funding wording publicly meanwhile. | AUBE-DZ |
| D-03 | 2026-12-04 | Current services presented on the site with a fifth form "Service request". | AUBE-DZ |
| D-04 | 2026-12-04 | Optional uploads: PDF/JPG/PNG, 10 MB per file, 5 files per submission. | AUBE-DZ |
| D-05 | 2026-12-04 | Two administrator accounts (General Manager, Marketing Manager), identical rights, every action attributed. | AUBE-DZ |
| D-06 | 2026-12-04 | Keycloak used from Phase 1 with mandatory TOTP for admins. | AUBE-DZ |
| D-07 | 2026-12-04 | Admin features: view, filter, status, notes (incl. contact notes), uploads on behalf, Excel export, audit log. Interviews and contracts offline (see D-36). | AUBE-DZ |
| D-08 | 2026-12-04 | Confirmation email from contact@aube-dz.com when SMTP access is available; otherwise confirmation page only. | AUBE-DZ |
| D-09 | 2026-12-04 | Arabic default (RTL), French second; English not required in Phase 1. | AUBE-DZ (brand rule) |
| D-10 | 2026-12-04 | Official AUBE DZ brand (`docs/11`) applies to the platform; French logo on all pages. | AUBE-DZ (brand rule) |
| D-11 | 2026-12-04 | Prices hidden publicly in Phase 1 (`FEATURE_SHOW_PRICES=false`). | Default, changeable by flag |
| D-12 | 2026-12-04 | Diaspora supported in all forms (country, international phone, remote interviews). | AUBE-DZ (audience rule) |
| D-13 | 2026-12-04 | ~~Interview mandatory, enforced by the platform~~ → revised by D-36: interview remains an offline AUBE-DZ procedure (recommended for Expert and Investor), not enforced by software in Phase 1. | AUBE-DZ |
| D-14 | 2026-12-04 | Contracts signed by hand in Phase 1; signed scan uploaded. | Default |
| D-15 | 2026-12-04 | Information requests handled by phone/WhatsApp/email and logged; secure applicant links in Phase 2. | Follows D-01 |
| D-16 | 2026-12-04 | ORM Prisma; package manager pnpm; queue pg-boss; shared zod schemas (ADR-002 to ADR-005). | Technical |
| D-17 | 2026-12-04 | S3-compatible storage behind an adapter; MinIO for development; production engine chosen at the pre-production gate (ADR-006). | Technical |
| D-18 | 2026-12-04 | Proposed RPO/RTO 24 h, backups in Algeria (NFR-R1..R5). | Proposed — AUBE-DZ may tighten |
| D-19 | 2026-12-04 | Proposed retention schedule (NFR-P3). | Proposed — lawyer validation required |
| D-20 | 2026-12-04 | Documentation language English; website copy AR/FR. | AUBE-DZ |
| D-21 | 2026-12-04 | Phase 1 includes a page builder and a form builder so admins edit pages and forms without code (`docs/12`). | AUBE-DZ |
| D-22 | 2026-12-04 | Page builder = Puck (MIT, self-hosted); form builder = in-house (ADR-013, ADR-014). | Technical, after comparison |
| D-23 | 2026-12-04 | ~~Several contract records per submission~~ → superseded by D-36 (contracts offline; kept as Phase 2 design). | AUBE-DZ |
| D-24 | 2026-12-04 | No automatic person linking; admin confirms duplicates, reversible — answers Q-09. | AUBE-DZ ("ok") |
| D-25 | 2026-12-04 | Anonymization at two levels: submission and person; PII matrix — answers Q-10. | AUBE-DZ ("ok") |
| D-26 | 2026-12-04 | ~~Interview guard~~ → superseded by D-36 (kept as Phase 2 design). | AUBE-DZ |
| D-27 | 2026-12-04 | ~~Archive with completion conditions~~ → superseded by D-37 (COMPLETED status replaces archiving). | AUBE-DZ |
| D-28 | 2026-12-04 | Both admins can accept, reject, reopen and anonymize independently — answers Q-13 (confirms D-05). | AUBE-DZ ("ok") |
| D-29 | 2026-12-04 | RPO 24 h / RTO 24 h approved — answers Q-18. | AUBE-DZ ("ok") |
| D-30 | 2026-12-04 | Scan failures: automatic retries, then admin "Retry scan" or asks the applicant for a new file — answers Q-14. | Default |
| D-31 | 2026-12-04 | Corrections after a decision are recorded without changing status; admin reopens explicitly if the decision basis changes — answers Q-15. | Default |
| D-32 | 2026-12-04 | Companies: possible duplicates on normalized name + location; RC/NIF matching in Phase 2 — answers Q-16. | Default |
| D-33 | 2026-12-04 | ~~Contract cancellation rule~~ → superseded by D-36. | — |
| D-34 | 2026-12-04 | Audit integrity by DB permissions + nightly checkpoint; no per-row hash chain in Phase 1 (ADR-015). | Technical |
| D-35 | 2026-12-04 | `.gitignore` and `.env.example` live at the repository root; official assets shipped in `assets/`. | Technical |
| D-36 | 2026-12-04 | Phase 1 is a website and administration platform. Expert evaluation/selection/assignment, interviews, meetings, negotiations, contracts, investment execution and financial supervision stay offline; admins record results as status changes and notes. No interview or contract tables, screens or endpoints in Phase 1. | AUBE-DZ (v2.2 scope) |
| D-37 | 2026-12-04 | Seven statuses: NEW, UNDER_REVIEW, CONTACTED, ACCEPTED, REJECTED, COMPLETED, WITHDRAWN (`docs/03` §3.3). No archive status. | AUBE-DZ (v2.2 scope) |
| D-38 | 2026-12-04 | Administrators can create new categories and forms, and disable or archive forms, without code (FB-07, FB-08). | AUBE-DZ (v2.2 scope) |
| D-39 | 2026-12-04 | Service request form kept; Investor form stays hidden until legal review (confirms D-02, D-03). | AUBE-DZ |
| D-40 | 2026-12-04 | Contact notes replace the separate contact log (one notes table with kind NOTE/CONTACT). | Technical (simplification) |
| D-41 | 2026-12-05 | Interview stays offline, but accepting an EXPERT or INVESTOR requires the "Interview held" checkbox and date, enforced by the server; other categories can switch it on (revises D-13). | AUBE-DZ ("yes") |
| D-42 | 2026-12-05 | One lifecycle: the form status (DRAFT/PUBLISHED/DISABLED/ARCHIVED); categories have no status. | AUBE-DZ ("yes") |
| D-43 | 2026-12-05 | Atomic page publishing: the live page switches only after a successful render; failed render keeps the previous version. | AUBE-DZ ("yes") |
| D-44 | 2026-12-05 | Disaster-recovery secrets escrow (encrypted, two custodians, two places), tested in the restore drill. | AUBE-DZ ("yes") |
| D-45 | 2026-12-05 | Named permissions checked by the API; role `admin` maps to all in Phase 1. | AUBE-DZ ("yes") |
| D-46 | 2026-12-05 | Revocation: disable + sign out sessions in Keycloak; API refuses DISABLED users; worst case 5 minutes. | AUBE-DZ ("yes") |
| D-47 | 2026-12-05 | Upload tokens bound to the form session and category, single-use, hashed. Notes in append-only `note_versions`. Detail tables `ON DELETE RESTRICT`. Job retry/timeout policy. Hardened containers, pinned GitHub Actions. Self-hosted fonts only in the design-system files. | AUBE-DZ ("yes") |
| D-48 | 2026-12-05 | Build order: core application (M1–M7) first, page and form builders in M8 (M8.1 RTL/CSP proof of concept, M8.2 page builder, M8.3 form builder), production in M9. | AUBE-DZ ("yes") |
| D-49 | 2026-12-05 | Anonymization = physical redaction through one `SECURITY DEFINER` database function `privacy_redact`, idempotent, replayed after restore; no cryptographic erasure. Submission-level anonymization detaches the submission from a shared person. | AUBE-DZ ("ok") |
| D-50 | 2026-12-05 | Interview confirmation stores both `interview_confirmed` and `interview_held_on`; contact note recommended, not required. | AUBE-DZ ("ok") |
| D-51 | 2026-12-05 | Retention by closure event; COMPLETED = 5 years after completion (like accepted relationships); spam closed as REJECTED/SPAM and anonymized after 30 days, never deleted. Durations pending lawyer validation. | AUBE-DZ ("ok") |
| D-52 | 2026-12-05 | External SMTP allowed after provider assessment; only recipient address, name, reference and category leave the server. | AUBE-DZ ("ok") |
| D-53 | 2026-12-05 | Duplicates: entity-specific not-duplicate and merge tables with the list of moved submissions; undo is exact. | AUBE-DZ ("ok") |
| D-54 | 2026-12-05 | Publishing: the `current` release symlink is the single source of truth; full release directories; site-wide releases; reconciliation job. | AUBE-DZ ("ok") |
| D-55 | 2026-12-05 | A custom category becomes archive-only after its first form publication. | AUBE-DZ ("ok") |
| D-56 | 2026-12-05 | Secrets escrow: either custodian may open it alone (redundancy); every opening is announced to the other. | AUBE-DZ ("ok") |
| D-57 | 2026-12-05 | The developer is a privileged infrastructure operator with written confidentiality, no data copies, break-glass rules. | AUBE-DZ ("ok") |
| D-58 | 2026-12-05 | Public form islands load the current published form definition live from the API (no page republish on form change). | AUBE-DZ ("ok") |
| D-59 | 2026-12-05 | External append-only anonymization ledger outside the database, synced to the backup site, replayed after any restore; `request_id` in `anonymization_log`. | AUBE-DZ ("ok") |
| D-60 | 2026-12-05 | Submission-level anonymization also detaches from a shared organization (placeholder organization, membership removed). No organization merging in Phase 1 (information only); Phase 2. | AUBE-DZ ("ok") |
| D-61 | 2026-12-05 | Release builds serialized (one queue, concurrency 1, advisory lock); active site settings = version in the active release manifest. | AUBE-DZ ("ok") |
| D-62 | 2026-12-05 | Upload tokens store form version and upload slot key; tokens used in the wrong slot are refused. | AUBE-DZ ("ok") |
| D-63 | 2026-12-09 | `submission_status_history.reason_code` (SPAM, DUPLICATE, OUT_OF_SCOPE, NO_ANSWER, APPLICANT_DECLINED, NOT_ELIGIBLE, APPLICANT_REQUEST, REOPEN, OTHER) next to the free-text reason; the 30-day spam retention (D-51) reads the code. | Implementation — to confirm by AUBE-DZ |
| D-64 | 2026-12-09 | Development object storage = SeaweedFS (S3 API): official MinIO images are no longer published. Production engine still confirmed at the pre-production gate (ADR-006). | Implementation |
| D-65 | 2026-12-09 | Enum multi-choice reporting fields (specializations, languages, engagement types, support needs, formats) use one junction table `submission_multi_choices (submission_id, field_key, code)`; services and sectors keep FK junction tables. Codes are validated against the form version before insert. | Implementation |
| D-66 | 2026-12-09 | Every submission also stores a JSON snapshot of all non-core answers (`submission_custom_answers`), so detail pages and exports render any form version uniformly; typed reporting columns stay the source for filters and statistics. Anonymization keeps only choice codes in the snapshot. | Implementation |
| D-67 | 2026-12-09 | Rich text in the page builder is a restricted Markdown subset (headings, bold, lists, safe links) rendered to React elements; HTML is stripped on save and never rendered. | Implementation |
| D-68 | 2026-12-09 | The runtime role has `CREATE` on its own database because pg-boss runs `CREATE SCHEMA IF NOT EXISTS` at start; it has no DDL right in `public`. Release builds are serialized by the single worker processing the release queue one job at a time, and a release never activates if a newer one is already active. | Implementation |
| D-69 | 2026-12-09 | Every built-in and custom category gets a system-generated public form page `/<lang>/apply/<category>/` (layout + live form island); the Join page cards link to it. Forms can still be embedded in any page with the Form block. | Implementation |
| D-70 | 2026-12-09 | **Supersedes D-06 / NFR-S2 on one point (owner request):** TOTP is asked only on a browser that is not trusted yet. After a successful TOTP, Keycloak sets an HttpOnly, SameSite=Lax, Secure (on https) cookie signed with HMAC-SHA256 (key `AUBE_TRUSTED_DEVICE_KEY`, outside the DB) and bound to the user, their current OTP credential and a per-user trust epoch; it is valid 30 days. A new browser, cleared cookies, a TOTP reset or “forget trusted browsers” (epoch bump) all ask again. Password is always required; SSO session limits are unchanged. Implemented as a custom browser flow `aube-browser` with two small Keycloak authenticators (`infra/keycloak/extensions/trusted-device`). A newly enrolled account enters the code once more at its second login (enrolment is a required action, not the OTP step), then the browser is trusted. The per-user epoch is an admin-only attribute (user profile `unmanagedAttributePolicy=ADMIN_EDIT`, set by the setup script; without it Keycloak 26 silently drops the attribute and revocation would not work). Trade-off: a stolen unlocked laptop with a remembered browser only needs the password for 30 days; mitigated by disable + sign-out and “forget trusted browsers”. | Owner / Implementation |
| D-71 | 2026-12-09 | **Deviation from docs/04 §4.3 (console-only accounts, owner request):** admins with `users.manage` (role `admin`) can create admin accounts, edit names/e-mail, disable/re-enable, issue a temporary password, reset TOTP and revoke trusted browsers from Settings → Administrators. The API calls the Keycloak admin API through a confidential client `aube-user-admin` limited to manage/view/query users; Keycloak remains the only store of passwords and TOTP secrets. New accounts must change the temporary password and enrol TOTP at first login. You cannot disable yourself or the last active admin. Every action is audited (`account.*`). Lost-TOTP identity checks (call-back + second admin) still apply before a reset. | Owner / Implementation |

**Baseline frozen at v2.5.** Further changes go through a new decision in this log and a changelog entry; no new review cycle is planned before M1.

## 10.2 Remaining questions (non-blocking for coding)

| ID | Question | Needed before | Default if unanswered |
|---|---|---|---|
| Q-01 | SMTP for contact@aube-dz.com: host, port, user, and **provider assessment** (provider name; processing and storage location; whether processing may happen outside Algeria; retention of messages and logs; who at the provider can access them; contract/DPA terms). Approval recorded here as a decision before `SMTP_ENABLED=true` (NFR-H6). | Go-live | Emails disabled |
| Q-02 | Which Algerian hosting provider and data center? Where will the second backup copy live (second server or office NAS)? | Pre-production | — (blocking for go-live only) |
| Q-03 | Legal notice data: RC number, NIF, director of publication. | Go-live | Placeholders hidden |
| Q-04 | Lawyer review of privacy notice and retention schedule; ANPDP formalities. | Go-live | — (blocking for go-live only) |
| Q-05 | Arabic spelling of the street name (شارع محمد حملت?). | Go-live | French address only |
| Q-06 | Own HD photos for the website (team, office, entrepreneurs). | Design | Illustrations without stock photos |
| Q-07 | Production storage engine (maintained MinIO build, SeaweedFS or Garage). | Pre-production | Decided by developer per ADR-006 |

Questions Q-08 to Q-18 raised by the second review are answered by D-23 to D-33 (several later superseded by D-36/D-37).

## 10.3 Phase 2 workshop questions

1. Multiple investors on one project: allocation rules.
2. Disbursement in tranches tied to milestones?
3. With several investors, whose expense review counts? Is silence after the review window acceptance?
4. Meaning of investor review: acknowledgement, approval with veto, or dispute only?
5. KYC / source-of-funds checks.
6. Model 1 guarantee parameters (`docs/05` §5.5).
7. Investment instruments (equity, loan, profit-sharing, Islamic finance).
8. Revenue reporting frequency.
9. Trainer and client roles on the platform.
10. Expert evaluation grids per service model; confidentiality and conflict-of-interest rules.
11. Should interviews and contracts be tracked online (interview records, contract records with statuses), and is a richer status machine needed?
12. Contract termination, cancellation, guarantee arrangements and financial responsibilities (before any automated financial workflow).
13. Decision authority and four-eyes rule.
14. Re-application cooldown and appeal.

## 10.4 Phase 3 question

May any personal or financial data be processed by an AI service outside Algeria (even anonymized)? If not, plan a local GPU server in the office data center.
