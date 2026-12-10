# 7. Phase 1 Acceptance Criteria (go-live checklist)

Phase 1 goes live only when every MUST box is ticked and evidence (test run, screenshot or log) is attached to the release notes.

## Public website
- [ ] All public pages listed in requirement PUB-01 (`docs/02` §2.1: Home, About, Services, How it works, Join, FAQ, Contact, Privacy, Legal, 404, maintenance) exist in Arabic (default, RTL) and French (LTR); no missing translation key.
- [ ] Official logo, colors and fonts from `docs/11` are used; no placeholder logo.
- [ ] No investor/funding wording and no prices while the flags are off.
- [ ] WhatsApp button and contact details are correct on every page.
- [ ] Published pages are served as static HTML; Lighthouse mobile performance ≥ 85, accessibility ≥ 95.
- [ ] 404 and maintenance pages exist in both languages.

## Forms
- [ ] At launch the Join page shows exactly: Service request, Project holder, Expert, Trainer.
- [ ] Investor form returns 404 / is rejected by the API while `FEATURE_INVESTOR_FORM=false`, and works when set to `true` (tested).
- [ ] An applicant living in France can submit with an international phone number and no wilaya.
- [ ] Required fields and formats are validated identically in browser and server (shared schema tests).
- [ ] Privacy acknowledgement is required; its version is stored.
- [ ] Double submission (double click, retry) creates one record only; a retry after a lost response returns the same reference (200); the same key with a different payload returns 422 (automated tests, including two concurrent requests).
- [ ] Reference has format `AUBE-YYYY-XXXXXX` and is unique.
- [ ] A failed submission keeps the entered data and shows an error, never a success.
- [ ] Honeypot, minimum fill time, proof-of-work and rate limit block an automated script (tested).
- [ ] A complete form can be filled on a 360 px phone.

## Documents
- [ ] Only PDF/JPG/PNG ≤ 10 MB accepted, max 5; a renamed `.exe` → `.pdf` is rejected by magic-byte check.
- [ ] EICAR test file is detected (INFECTED) and never downloadable.
- [ ] With ClamAV stopped, a submission with files still succeeds; files stay PENDING_SCAN, then SCAN_ERROR after retries; "Retry scan" works once ClamAV is back.
- [ ] An interrupted upload can be retried by the applicant.
- [ ] Files are not reachable by URL guessing; storage keys never appear in API responses.
- [ ] Every view/download appears in the audit log.
- [ ] Orphan uploads (never submitted) are deleted after 24 hours.

## Admin portal
- [ ] Only the two admin accounts can log in; TOTP is enforced on first login.
- [ ] Session expires after 30 minutes of inactivity.
- [ ] Dashboard counts match database queries (automated test with seed data).
- [ ] Search and every filter of ADM-03 work, with pagination.
- [ ] Status transitions follow `docs/03` §3.3 exactly (automated test of every allowed and forbidden transition).
- [ ] Reason is required for REJECTED, WITHDRAWN and reopen.
- [ ] Accepting an Expert (or Investor) without the "Interview held" date is refused (`INTERVIEW_CONFIRMATION_REQUIRED`); with it, both the confirmation and the date are stored in the status history (automated test).
- [ ] Two concurrent edits of the same note: one succeeds, the other gets 409; old versions remain readable.
- [ ] An upload token from another form session or category, or already consumed, is rejected (`UPLOAD_TOKEN_INVALID`).
- [ ] A disabled admin loses access within 5 minutes (tested: disable + sign out sessions in Keycloak, then call the API).
- [ ] Notes and contact notes are saved with author and time, edits keep the previous version, and they appear in History; no public endpoint returns a note.
- [ ] History shows every status change with old/new status, reason, admin and time.
- [ ] Closed submissions are hidden by default and shown with "Show closed".
- [ ] No interview, contract or expert-assignment screen or endpoint exists (scope check, D-36).
- [ ] Admin upload stores the source and never replaces an original.
- [ ] Possible duplicates are listed for same email/phone/name; nothing is merged automatically; link and unlink work and are audited.
- [ ] Anonymization runs only through `privacy_redact`; the runtime role still cannot UPDATE `note_versions`/`document_versions` directly (tested); running it twice changes nothing; after restoring a backup taken **before** the anonymization and replaying the external ledger from the backup site, the test person's name, email and phone are found nowhere.
- [ ] Submission-level anonymization of a person with other submissions detaches the anonymized submission from the person record.
- [ ] Merge then undo re-points exactly the moved submissions (automated test).
- [ ] Submission-level anonymization of a submission whose organization has other submissions detaches it to a placeholder organization and removes the membership link.
- [ ] Organization duplicates are shown as information only; no organization merge endpoint exists.
- [ ] Route-permission test: every admin route (GET included) declares a permission, else the test fails.
- [ ] An upload token used in a different upload slot or form version is refused.
- [ ] Retention job: a REJECTED submission past its period is anonymized; one with a legal-retention exception is skipped and listed.
- [ ] Submission-level and person-level anonymization clear every location of the PII matrix (`technical/02` §2.3) — automated test searches the database for the test person's name, email and phone afterwards.
- [ ] Excel export contains only allowed columns and is logged.
- [ ] Audit log cannot be modified: an UPDATE/DELETE on `audit_events` with the runtime DB role fails (tested).
- [ ] Unauthenticated or non-admin calls to every `/api/v1/admin/*` route return 401/403 (automated test over the route list).
- [ ] Admin interface works in Arabic and French.
- [ ] Admin login, logout and failed-login events from Keycloak appear in the audit log within 10 minutes, without duplicates.
- [ ] TOTP reset procedure (`docs/04` §4.3) rehearsed once.

## Page builder and form builder
- [ ] RTL proof of concept passed: every block edited in Arabic in the Puck canvas without layout breaks.
- [ ] An admin adds, edits, removes and reorders sections, changes text, images and buttons, creates a new page; edits the Home page in AR and FR, previews it privately, publishes it; the static page updates within 1 minute; an old version can be restored.
- [ ] Raw HTML/script in any text prop is stripped on save (test with `<script>` and `onerror=` payloads).
- [ ] A page whose render fails (simulated) stays live on the previous release; the failed release shows "Retry".
- [ ] Killing the worker between the symlink switch and the database update: after restart, reconciliation makes the database match `current/manifest.json` (automated test).
- [ ] A site-settings change produces one full site release; rollback to the previous release works and the admin screen then shows the rolled-back settings version as active.
- [ ] Two admins publish two different pages at the same time: both changes are live after the second release (automated test).
- [ ] Publishing a new form version updates the form on every page within 60 seconds without republishing pages.
- [ ] A custom category with a published form cannot be deleted (409), only archived; one never published can be deleted with its draft form.
- [ ] Puck editor works under the admin CSP (M8.1 test).
- [ ] Only one admin can edit a page at a time; lock takeover after 30 minutes idle works.
- [ ] Media uploads accept only JPG/PNG/WebP ≤ 5 MB, strip metadata, require alt text.
- [ ] Form builder: adding a custom field, publishing, submitting and seeing the answer in the admin detail and Excel export works; old submissions still show their original labels.
- [ ] Locked fields cannot be deleted or retyped; a field with answers can only be retired.
- [ ] INVESTOR form cannot be published while `FEATURE_INVESTOR_FORM=false`.
- [ ] An admin creates a new category with its form (custom questions incl. an upload question), previews and publishes it; it appears on the Join page; a submission is received, listed, filtered by category and exported with its answers.
- [ ] Disabling a form/category removes it from the Join page and the API refuses new submissions; existing submissions stay visible and unchanged; archiving hides it from the builder list.
- [ ] Questions can be added, removed and reordered; required/optional and validation rules are enforced identically in browser and server.
- [ ] All page, form and settings changes appear in the audit log.

## Notifications
- [ ] If SMTP is configured: confirmation email in the applicant's language; failures retried and visible.
- [ ] If SMTP is not configured: no error; confirmation page only.

## Security and operations
- [ ] Application builds from a clean clone with documented commands.
- [ ] `.gitignore` and `.env.example` are at the repository root; `git check-ignore -v .env` confirms `.env` is ignored; pre-commit hook blocks secrets and dumps.
- [ ] No secret in the Git history (secret scan passes).
- [ ] External port scan of the production server shows only 22 (restricted), 80 and 443.
- [ ] Keycloak admin console and storage console are not reachable from the Internet.
- [ ] HTTPS with valid certificate; security headers present (securityheaders.com grade A).
- [ ] Nightly backups run in the documented order with a manifest; a full restore on a clean machine succeeds (database, documents, media, static site, Keycloak); documents referenced in the database all exist; anonymization log replayed; restore time recorded (≤ 24 h).
- [ ] Worker can send email and renew certificates while PostgreSQL, storage and ClamAV have no Internet access (network zones verified).
- [ ] Monitoring alerts tested (disk, uptime, certificate, backup failure).
- [ ] Logs contain no tokens, passwords or full contact details.
- [ ] Restore drill rebuilds the platform on a clean machine using only the backup and the secrets escrow (NFR-R4b).
- [ ] Containers run as non-root with the hardening of NFR-S16 (`docker inspect` check); no `latest` tag.
- [ ] CSP header present on public site and admin; no inline script; no font or script loaded from another domain.
- [ ] Every GitHub Action is pinned to a commit SHA; deploy requires approval.
- [ ] Runbook written: deploy, rollback, restore, add/disable an admin, rotate secrets.

## Legal
- [ ] All items of `docs/05` §5.9 are complete.

## Outside Phase 1 (must NOT be present)
Applicant/expert/investor accounts, expert portal, expert assignment or evaluation, interview scheduling, contract tracking, investor or project dashboards, investment features, payments, expenses, AI, native mobile apps.
