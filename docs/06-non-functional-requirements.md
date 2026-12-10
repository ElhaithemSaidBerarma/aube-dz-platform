# 6. Non-Functional Requirements

## 6.1 Hosting and data residency

| ID | Requirement |
|---|---|
| NFR-H1 | Development on the developer's PC with synthetic data only. |
| NFR-H2 | Source code in a private GitHub repository. GitHub never contains personal data, documents, database dumps or secrets. |
| NFR-H3 | Production on a dedicated server of an Algerian hosting provider, located in Algeria (stated in the contract). |
| NFR-H4 | Off-server backups also located in Algeria, on AUBE-DZ-controlled storage (second server or office NAS). |
| NFR-H5 | No third-party service receives personal data unless assessed and approved: no Google reCAPTCHA, no Google Analytics, no Sentry SaaS, no externally hosted fonts at runtime (fonts are self-hosted). |
| NFR-H6 | **Email data flow (D-52):** an SMTP provider necessarily processes the recipient address, sender address, subject, body and delivery metadata. Allowed content: recipient email address, applicant name, reference and category; no other applicant data, no documents. The provider (name, processing location, retention, access controls, whether processing may happen outside Algeria) is assessed and recorded in `docs/10` before `SMTP_ENABLED=true`; until then email stays disabled and the confirmation page is used. Admin notification emails contain no applicant data at all. |
| NFR-H7 | Future migration to the office data center uses the same images and environment contract. |

## 6.2 Security

| ID | Requirement |
|---|---|
| NFR-S1 | HTTPS everywhere (TLS 1.2+), HSTS. |
| NFR-S2 | Identity by Keycloak; no passwords in application tables. Admin TOTP mandatory; password policy ≥ 12 characters; brute-force lockout after 5 failures for 15 minutes. |
| NFR-S3 | Access token lifetime 5 minutes; SSO idle timeout 30 minutes; max session 10 hours. |
| NFR-S4 | **Authentication:** backend validates issuer, audience, signature and expiry of every token and refuses DISABLED users. **Authorization:** every admin route requires a named permission (route matrix in `technical/03` §3.3.1). |
| NFR-S5 | Server-side validation of every input with shared schemas; unknown fields rejected. |
| NFR-S6 | Uploads: allow-list PDF/JPG/PNG; magic-byte check; 10 MB per file, 5 files; quarantine then ClamAV scan; images re-encoded to strip metadata; random storage keys; never served inline as HTML/SVG; `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff` on downloads (PDF/images may be previewed in a sandboxed viewer). |
| NFR-S7 | Private storage bucket; no public access; downloads streamed by the API after authorization. |
| NFR-S8 | Rate limits: 5 submissions per IP per hour, 30 uploads per IP per hour, login protected by Keycloak brute-force detection; Nginx connection limits. |
| NFR-S9 | Security headers: CSP `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'` for the static site and the admin SPA (no inline scripts: the form definition is embedded as `<script type="application/json">` read by the bundled island, which CSP allows as data); Keycloak pages keep Keycloak's own CSP; frame-ancestors none, Referrer-Policy strict-origin-when-cross-origin, Permissions-Policy. CORS limited to AUBE-DZ domains. |
| NFR-S10 | Secrets only in environment files outside Git (chmod 600) or Docker secrets; different secrets per environment; rotation procedure documented. |
| NFR-S11 | Separate database roles: migration (DDL) and runtime (DML only, no UPDATE/DELETE on audit tables). |
| NFR-S12 | Network zones (`technical/04` §4.5): only Nginx publishes ports (80, 443); PostgreSQL, object storage and ClamAV sit on an internal network without Internet access; API/worker/Keycloak have controlled outbound access (SMTP, image pulls, certificate renewal only). |
| NFR-S13 | Dependency and image scanning in CI; monthly update window. GitHub Actions pinned to full commit SHAs; `permissions:` set per workflow (read-only by default); production deploy needs manual approval in a protected GitHub environment; pull requests from forks never receive secrets; an SBOM is produced for each release image. |
| NFR-S16 | Containers: application images run as a non-root user, read-only root filesystem where possible (writable volumes only where needed), `cap_drop: [ALL]`, `no-new-privileges`, CPU/memory limits, health checks and restart policies, exact image tags (never `latest`), Docker socket never mounted into a container. |
| NFR-S14 | Logs never contain passwords, tokens, document content, or full email/phone (masked). |
| NFR-S15 | Page builder and form builder: allow-listed blocks only, server-side sanitization of all content, no raw HTML/scripts/embeds, separate **public media** bucket (validated and re-encoded images only) distinct from the private documents bucket, every change versioned and audited (`docs/12` §12.7). |

## 6.3 Privacy and data minimization

| ID | Requirement |
|---|---|
| NFR-P1 | Each field has a documented purpose (`docs/08`). |
| NFR-P2 | Consent/acknowledgement and privacy notice version stored with each submission. |
| NFR-P3 | **Proposed retention (D-51, all durations to be validated by the lawyer)**, counted from the closure event: |

| Situation | Starts at | Retention |
|---|---|---|
| Open submission (NEW, UNDER_REVIEW, CONTACTED) | — | Kept while open; a submission with no activity for 12 months is listed on the dashboard for an admin decision (close or keep) |
| REJECTED or WITHDRAWN | `closed_at` | Anonymized 24 months later |
| REJECTED as spam (reason SPAM) | `closed_at` | Anonymized 30 days later |
| ACCEPTED (relationship ongoing) | — | Kept while ACCEPTED |
| COMPLETED (service delivered / relationship ended) | `closed_at` | Anonymized 5 years later (same as accepted relationships) |
| Legal retention exception (signed contract, accounting) | Recorded on the request | Until the exception ends; reviewed yearly |
| Bot attempts blocked by anti-spam | — | Never become submissions; only counters in logs (90 days) |
| Audit log | — | 5 years |
| Exports | — | Not stored on the server (`docs/04` §4.4) |
| Backups | — | 30 daily + 12 monthly (anonymized data disappears from backups within 12 months; replay after restore, NFR-P4b) |

Submissions are never deleted (BR-06): spam is closed as REJECTED with reason SPAM and anonymized, not deleted. |
| NFR-P4 | Two anonymization levels: **submission** (one submission's own data) and **person** (the person and all linked submissions, unless a legal retention reason applies to one of them). Every table and storage location holding personal data is listed in the PII matrix (`technical/02` §2.3), and each is processed. Irreversible; double confirmation; recorded in `anonymization_log` (no personal data in the log). |
| NFR-P4b | After any restore from backup, the **external anonymization ledger** (newest copy from the backup site, `technical/02` D-59) is replayed through `privacy_redact` before the system reopens, so data anonymized after the backup date never reappears. |
| NFR-P5 | Correction, withdrawal and anonymization requests handled per `docs/03` §3.7 within 30 days. |
| NFR-P6 | Production data is never copied to a developer PC. |

## 6.4 Reliability, backup and recovery

| ID | Requirement |
|---|---|
| NFR-R1 | RPO 24 hours, RTO 24 hours (proposed; AUBE-DZ may tighten). |
| NFR-R2 | Nightly encrypted backup (restic) of all PostgreSQL databases (application and Keycloak), object storage (private documents and public media), published static site, Nginx/Keycloak configuration. Order: database dump first, then object storage; objects are immutable and deleted only by a delayed cleanup job (after 35 days), so every document referenced by a dump exists in the same night's storage snapshot. A backup manifest (IDs, sizes, checksums, verification result) is stored with each run. |
| NFR-R3 | Backup copies on a second storage location in Algeria; retention 30 daily + 12 monthly. |
| NFR-R4 | Backup encryption key stored offline, known by two people (General Manager + developer). |
| NFR-R4b | **Disaster-recovery secrets escrow (D-44):** an encrypted file (age or GPG, passphrase known by both custodians) holds everything needed to rebuild from scratch: production `.env`, database role passwords, storage keys, ALTCHA key, IP-hash pepper, Keycloak admin and `aube-audit-reader` credentials, Keycloak realm keys export, SMTP credentials, restic password, DNS/registrar and hosting account access. Two copies on USB keys in two separate places (office safe + General Manager), never on the server or in Git. Updated at every secret rotation; tested in the restore drill (rebuild on a clean machine using only the backup + escrow). **Either custodian may open it alone** (redundancy model, D-56) so recovery is never blocked; every opening is announced to the other custodian the same day and recorded in the runbook. |
| NFR-R5 | Restore drill before go-live, then every 3 months, on a clean machine; time taken recorded. |
| NFR-R6 | Monitoring: external uptime check (every minute), disk > 80%, memory, container health, certificate expiry < 14 days, backup failure → email alert. |

## 6.5 Performance

| ID | Requirement |
|---|---|
| NFR-F1 | Public pages: Largest Contentful Paint < 2.5 s on a mid-range phone over 4G; JS for public pages < 200 KB gzip. |
| NFR-F2 | Admin list API p95 < 500 ms for 50,000 submissions. |
| NFR-F3 | Uploads of 10 MB complete on a 4G connection with visible progress. |
| NFR-F4 | Sizing target: up to 2,000 submissions/month and 20 concurrent visitors on one server (8 vCPU, 16 GB RAM, 500 GB SSD recommended). |

## 6.6 Usability, languages and accessibility

| ID | Requirement |
|---|---|
| NFR-U1 | Arabic (RTL) default, French (LTR); every screen designed and tested in both. |
| NFR-U2 | Western digits (0–9) in both languages; dates displayed as DD/MM/YYYY; times in Africa/Algiers; stored in UTC. |
| NFR-U3 | WCAG 2.1 AA: contrast, labels, keyboard navigation, focus visible, error messages linked to fields. |
| NFR-U4 | Loading, empty, error and success states on every screen. |
| NFR-U5 | Supported browsers: last 2 versions of Chrome, Edge, Firefox, Safari; Android Chrome; iOS Safari. |

## 6.7 Auditability

Audited events: admin login/logout/failed login (pulled from Keycloak events, `technical/01` §1.7), submission creation, status change, assignment, follow-up, note and contact note, document upload/view/download, export, anonymization, configuration change. Audit records are append-only, enforced by database permissions (runtime role: INSERT/SELECT only) and a trigger rejecting UPDATE/DELETE; each record stores actor, action, entity, filtered before/after values, time, request ID and hashed IP. Page builder, form builder (including category create/delete and form disable/archive) and site settings changes are audited with version IDs.

Integrity checkpoint: every night the worker computes the count and a SHA-256 digest of the previous day's audit rows (ordered by id) and writes it to the backup manifest and to an email sent to the General Manager. Any later change to past rows is detectable by recomputing. This is tamper evidence, not protection against a fully privileged database administrator. A per-row hash chain is not used in Phase 1 (unnecessary complexity for two admins, concurrency issues).

## 6.8 Portability and future AI

- Docker images, environment variables, database migrations, explicit volumes, no machine-specific paths.
- Phase 3 AI must run on infrastructure in Algeria or receive only anonymized data with legal approval. This choice must be made before sizing the office data center.
