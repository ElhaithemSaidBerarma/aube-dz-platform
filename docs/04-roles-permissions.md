# 4. Roles and Permissions

## 4.1 Phase 1 roles

| Role | Who | Authentication | Rights |
|---|---|---|---|
| Public visitor / applicant | Anyone | None | View public pages; submit a form; see own confirmation page. Cannot read any stored data. |
| Administrator (`admin`) | 2 named accounts: General Manager, Marketing Manager | Keycloak, password + mandatory TOTP | Everything in the admin portal (`docs/02` §2.5 and §2.6), including page builder, form builder (categories and forms), site settings, acceptance, rejection, reopening and anonymization. Both have identical rights (D-05). |
| Platform operator (privileged) | The developer | SSH + Keycloak master realm (via tunnel only) | Server operations, Keycloak user management, TOTP reset, backups. Has no admin-portal account unless given one, but **technically can reach applicant data** through the server, database and backups; bound by the operator rules in §4.3 (D-57). |
| System | Background jobs | Internal | Virus scan, emails, cleanup, scheduled anonymization. Recorded as actor `SYSTEM` in the audit log. |

Rules:
- Accounts are personal. Sharing a login is forbidden; every action is attributed to the person who performed it.
- Admin accounts are created and disabled only in the Keycloak admin console, reachable only through SSH tunnel or VPN (`technical/04`).
- A third administrator can be added later without code change.
- There is no expert, trainer, investor or applicant login in Phase 1.

## 4.2 Phase 1 permission matrix

| Action | Visitor | Admin |
|---|---|---|
| View public pages | ✔ | ✔ |
| Submit a form / upload files during submission | ✔ | — |
| View submissions, documents, notes, contacts | ✘ | ✔ |
| Change status, assign, add notes, log contacts | ✘ | ✔ |
| Upload a document on behalf of an applicant | ✘ | ✔ |
| Export to Excel | ✘ | ✔ (logged) |
| View audit log | ✘ | ✔ (read-only) |
| Edit/publish pages, forms, site settings | ✘ | ✔ (audited) |
| Anonymize a submission or a person | ✘ | ✔ (double confirmation, audited) |
| Edit or delete audit history | ✘ | ✘ (nobody, enforced in the database) |
| Delete a submission | ✘ | ✘ (close or anonymize only) |

## 4.3 Account lifecycle and recovery

- **Creation:** the operator creates the user in Keycloak (realm `aube-dz`, role `admin`), sends a one-time setup link; the user sets a password and enrolls TOTP. The internal `users` row is created on first login and linked by `idp_subject`.
- **Lost TOTP device or password:** the admin calls the operator (or the other admin calls on their behalf). The operator verifies identity by a call-back to the known phone number **and** confirmation by the other admin, then resets the OTP credential in the Keycloak console (via SSH tunnel). The reset is logged in Keycloak admin events and recorded manually in the audit log by the other admin. Each admin also stores Keycloak recovery codes (if enabled) in a sealed envelope at the office.
- **Departure or compromise:** the operator disables the Keycloak user and signs out all sessions immediately; access tokens expire within 5 minutes; the `users` row is set DISABLED by the next login-event sync.
- **Operator access:** SSH keys listed in the runbook; removing a key from `authorized_keys` revokes access; keys reviewed every 3 months.
- **Operator rules (D-57):** written confidentiality undertaking signed with AUBE-DZ; production data is accessed only for operations or incidents, never browsed; no copy of production data or dumps outside the server and the backup site (never on a personal PC, never sent to AI tools, Stitch or Claude Code); SSH sessions logged (auth log + `sudo` log kept 1 year); **break-glass** database access (direct SQL on production) only with the General Manager informed beforehand or, in an emergency, the same day, and noted in the runbook; at the end of the relationship: keys removed, secrets rotated, escrow updated.

## 4.4 Handling of exported and viewed data

Excel exports and downloaded documents contain personal data. Rules: export only what is needed; file name includes date and admin; store only on AUBE-DZ encrypted devices; never send by personal WhatsApp or public cloud; delete after use (maximum 30 days); no screenshots of applicant data on social media. These rules are shown in the export dialog and signed by each admin.

## 4.5 Permission principles (all phases)

1. Deny by default. Authentication (valid token of an ACTIVE admin) is checked first; then authorization: every API route declares its required **permission** (`technical/03` §3.3.1).
2. Authorization is enforced in the backend (guards + policy service), never only by hiding buttons.
3. Resource-level checks on every read of a submission, document or export.
4. Internal notes are never visible to applicants or external users.
5. Sensitive access (document view/download, export) is logged.
6. Stronger authentication for administrators (TOTP mandatory).
7. **Revocation policy (D-46):** disabling an admin = (1) disable the user in Keycloak **and** (2) "Sign out all sessions" for that user in Keycloak. Refresh tokens stop working immediately; an already issued access token stays valid at most 5 minutes (its lifetime). The API also refuses any token whose `users` row is DISABLED (checked on every request, cached 60 s), and the Keycloak event sync marks the row DISABLED within 5 minutes. Worst case after disabling: 5 minutes.
8. **Named permissions (D-45):** the API checks permissions, not just the role: `submissions.read`, `submissions.update`, `submissions.decide`, `documents.read`, `documents.upload`, `exports.create`, `audit.read`, `cms.edit`, `cms.publish`, `forms.edit`, `forms.publish`, `categories.manage`, `privacy.anonymize`, `settings.manage`. In Phase 1 the Keycloak role `admin` maps to all of them (both admins identical, D-05); the mapping lives in one policy file in `packages/shared`, so Phase 2 roles are added without touching controllers.

## 4.6 Phase 2 role plan (to confirm in the Phase 2 workshop)

| Role | Scope |
|---|---|
| `super_admin` | Users, roles, settings |
| `admin` / case officer | Submissions, projects, contracts |
| `decision_maker` | Final acceptance and investment-readiness decisions |
| `finance_officer` | First verification of expenses and revenues |
| `expert` | Only assigned dossiers, after confidentiality and conflict-of-interest acceptance |
| `trainer` | Own profile and training sessions |
| `project_holder` | Own projects, budgets, expenses, documents |
| `investor` | Opportunities shared with them; investments, verified expenses and reports they are contractually entitled to |
| `client`, `subcontractor` | If needed |

| Action (Phase 2) | Admin | Expert (assigned) | Project holder | Investor |
|---|---|---|---|---|
| View all submissions | ✔ | ✘ | ✘ | ✘ |
| View project dossier | ✔ | Assigned only | Own | Shared opportunity only |
| Submit expert evaluation | ✔ | ✔ | ✘ | ✘ |
| Final applicant decision | `decision_maker` | ✘ | ✘ | ✘ |
| Submit expense | ✔ | ✘ | Own project | ✘ |
| Verify expense first | `finance_officer` | ✘ | ✘ | ✘ |
| Review verified expense | ✔ | ✘ | See status | Own investment, per contract |
| View internal notes | ✔ | Notes shared with experts only | ✘ | ✘ |

A four-eyes rule (second approver) for acceptance decisions and expense verifications will be decided in the Phase 2 workshop.
