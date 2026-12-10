# 2. Functional Requirements

Priorities: **MUST** = required for Phase 1 go-live · **SHOULD** = Phase 1 if time allows, otherwise first update after go-live · **LATER** = Phase 2 or 3.
Field-level details for every form are in `docs/08-form-field-dictionary.md`.

## 2.1 Public website

| ID | Requirement | Priority |
|---|---|---|
| PUB-01 | Pages: Home, About, Services, How it works, Join, FAQ, Contact, Privacy notice, Legal notice, 404, 500/maintenance. | MUST |
| PUB-02 | Arabic is the default language (RTL); French available through a language switch (LTR). The choice is kept in the URL (`/ar/...`, `/fr/...`). | MUST |
| PUB-03 | Page content comes from the page builder (AR and FR documents); interface strings (buttons, errors, form system texts) come from translation files. English is not required in Phase 1. | MUST |
| PUB-04 | Official AUBE DZ identity: logo, colors, typography from `docs/11`. | MUST |
| PUB-05 | Responsive from 360 px mobile to 1440 px desktop. | MUST |
| PUB-06 | Primary call to action "انضم إلينا / Rejoignez-nous" opens the Join page; secondary CTA opens Services. WhatsApp contact button on every page. | MUST |
| PUB-07 | Services page lists the six current services (`docs/01` §1.4) with a "Request this service" button that opens the Service request form with the service pre-selected. | MUST |
| PUB-08 | No investor or funding wording on public pages while `FEATURE_INVESTOR_FORM=false`. | MUST |
| PUB-09 | No claims of guaranteed financing, returns or success. | MUST |
| PUB-10 | Public pages are rendered to static HTML when published (good SEO and fast first load on mobile networks) — `docs/12` §12.8. | MUST |
| PUB-11 | Prices hidden while `FEATURE_SHOW_PRICES=false`. | MUST |
| PUB-12 | Basic SEO: title/description per page and language, `hreflang` AR/FR, sitemap, Open Graph image. | SHOULD |

## 2.2 Forms — common rules

| ID | Requirement | Priority |
|---|---|---|
| FRM-01 | Join page shows the PUBLISHED forms marked visible: at launch Service request, Project holder, Expert, Trainer (+ Investor only when its flag is on), plus any category created later by an admin. | MUST |
| FRM-02 | Multi-step layout with progress indicator and a final review step. | MUST |
| FRM-03 | Same validation rules in the browser and on the server (shared schemas). | MUST |
| FRM-04 | Field-level error messages in the active language. | MUST |
| FRM-05 | Supports applicants abroad: country of residence (default Algeria), wilaya only when country = Algeria, city free text, international phone in E.164 format with country selector. | MUST |
| FRM-06 | Preferred contact language (AR/FR) and preferred contact channel (phone, WhatsApp, email). | MUST |
| FRM-07 | Optional document upload: PDF, JPG, PNG only; 10 MB per file; 5 files per submission; upload progress; clear failure message per file; an interrupted upload can be retried (new upload token). The applicant can submit while files are still being scanned. | MUST |
| FRM-08 | Privacy notice acknowledgement (checkbox, not pre-ticked) and accuracy declaration; the accepted privacy notice version is stored. | MUST |
| FRM-09 | Anti-spam: honeypot field, minimum fill time, rate limit per IP, self-hosted proof-of-work challenge. No third-party captcha. | MUST |
| FRM-10 | Idempotent submission: double-click or network retry never creates two submissions; a retry returns the original reference (`technical/03` §3.6). | MUST |
| FRM-11 | Unique non-sequential reference `AUBE-YYYY-XXXXXX` (6 random characters, Crockford base32). | MUST |
| FRM-12 | Confirmation page shows the reference, next steps and contact channels; it shows no other submitted data. | MUST |
| FRM-13 | A failed submission never shows a success message; entered data stays in the form so the applicant can retry. | MUST |
| FRM-14 | Draft auto-save in the browser only (local storage), cleared after submission. Nothing is saved on the server before submission. | SHOULD |
| FRM-15 | Data minimization: no national ID number, no bank details, no card numbers, no date of birth in Phase 1. | MUST |

## 2.3 Specific forms (summary — full list in `docs/08`)

| Form | Key content |
|---|---|
| Service request | Requester (person or company), requested service(s), short description, desired timeline, optional documents |
| Project holder | Applicant, project (name, sector, location, stage, description, market, team), estimated budget range, self-financing range, support needed, optional business plan |
| Expert | Profile, specializations, sectors, years of experience, qualifications, languages, engagement type, availability, CV (optional upload) |
| Trainer | Profile, training topics, experience, formats (in person / online), languages, availability, sample program (optional upload) |
| Investor (hidden) | Person or organization, sectors of interest, capacity range, involvement, objectives |
| Categories created by admins | Common contact block + custom questions defined in the form builder |

## 2.4 Confirmation and notifications

| ID | Requirement | Priority |
|---|---|---|
| NOT-01 | Confirmation email in the applicant's preferred language with the reference, sent through a background job, when `SMTP_ENABLED=true`. | SHOULD (MUST if SMTP is available at go-live) |
| NOT-02 | New-submission email to the admin mailbox (no applicant data in the email body, only reference, category and link to the portal). | SHOULD |
| NOT-03 | Email failures are retried 5 times with back-off and visible in the admin detail page. | SHOULD |
| NOT-04 | Decision emails (accepted/rejected) are **not** automatic in Phase 1; administrators contact applicants personally and add a contact note. | MUST |

## 2.5 Admin portal

| ID | Requirement | Priority |
|---|---|---|
| ADM-01 | Login through Keycloak; mandatory TOTP two-factor authentication; session timeout after 30 minutes of inactivity. | MUST |
| ADM-02 | Dashboard (final KPI list): (1) total submissions; (2) new; (3) under review; (4) contacted; (5) accepted; (6) rejected; (7) completed; (8) follow-ups due today or overdue; with a period selector (all time / last 30 days); plus a bar chart of open submissions by category, the 10 most recent submissions and the 10 latest activities. All values computed from the database. | MUST |
| ADM-03 | Submission list with search (reference, name, email, phone, project name), filters (category, status, submission date range, service, country, wilaya, sector, assigned admin, show closed), sorting, pagination (25/50/100). | MUST |
| ADM-04 | Submission detail with tabs: Overview, Form data (labels of the form version used), Documents, Notes & contacts, History. | MUST |
| ADM-05 | Change status only through allowed transitions (`docs/03` §3.3); a reason is required for REJECTED, WITHDRAWN and reopening; accepting a category with interview required (EXPERT, INVESTOR) requires the "Interview held" checkbox and date (D-41). | MUST |
| ADM-06 | Internal notes (author and time shown; edits create a new version; notes are never deleted; never visible to applicants). | MUST |
| ADM-07 | Contact notes: a note of kind CONTACT with date/time, channel (phone, WhatsApp, email, meeting, video, other), direction (outgoing/incoming) and summary. Used for contacts, interviews and meetings held offline. | MUST |
| ADM-08 | Status history: every status change with old/new status, reason, admin and time, shown in the History tab together with the administrative activity for that submission. | MUST |
| ADM-09 | Follow-up date (optional) on a submission; overdue follow-ups appear on the dashboard. | MUST |
| ADM-10 | Upload a document on behalf of the applicant with its source (email, WhatsApp, in person, other); stored as a new document, never replacing an original. | MUST |
| ADM-11 | View/download documents through the API only, after authorization; every view/download is logged. Files still being virus-scanned or infected cannot be opened. | MUST |
| ADM-12 | Assign a submission to one of the administrators (optional field used for filtering). | MUST |
| ADM-13 | Possible-duplicate panel when another person record shares the email or phone (organizations: information only, no merge in Phase 1); the admin decides to **link** the submission to the existing person or keep it separate; a wrong link can be undone (`docs/03` §3.6). No automatic merging. | MUST |
| ADM-14 | Excel export (.xlsx) of the current filtered list; columns chosen from an allow-list; export action logged with filter and row count. | MUST |
| ADM-15 | Audit log viewer: filter by admin, action, entity, date; read-only. | MUST |
| ADM-16 | Printable summary of a submission (browser print stylesheet / PDF). | SHOULD |
| ADM-17 | Closed submissions (REJECTED, COMPLETED, WITHDRAWN) are hidden from the list by default and shown with the filter "Show closed". | MUST |
| ADM-18 | Anonymization at two levels — one submission, or a whole person — on a justified request or at the end of the retention period (`docs/06` §6.3, `technical/02` §2.3). Irreversible; double confirmation. | SHOULD |
| ADM-19 | Admin interface available in Arabic and French. | MUST |

## 2.6 Page builder, form builder and site settings

Full specification: `docs/12`.

| ID | Requirement | Priority |
|---|---|---|
| CMS-01 | Edit existing pages and create new pages with the Puck editor, using only the allow-listed AUBE DZ blocks. | MUST |
| CMS-02 | Separate Arabic (RTL canvas) and French (LTR canvas) documents per page; publish only when both are complete unless the page is marked single-language. | MUST |
| CMS-03 | Draft, private preview, publish, unpublish; immutable versions; restore an old version as a new draft. | MUST |
| CMS-04 | Soft edit lock per page with takeover after 30 minutes idle. | MUST |
| CMS-05 | Media library: upload JPG/PNG/WebP ≤ 5 MB to the public media bucket, re-encoded, alt text mandatory. | MUST |
| CMS-06 | Site settings: contacts, menu, footer links, SEO image, maintenance mode; versioned and audited. | MUST |
| CMS-07 | Server-side sanitization of all page content; no HTML, script or external embed block. | MUST |
| FB-01 | Form builder: create and edit forms; add, remove and reorder questions and steps; question types in `docs/12` §12.5; labels, descriptions and instructions AR/FR; required/optional; validation rules; options; one-level conditions; document upload questions. | MUST |
| FB-02 | Core and reporting fields are locked (labels editable only). | MUST |
| FB-03 | Form versions: draft/publish; each submission references the exact form version used; editing a form never changes earlier submissions; fields with answers are retired, never deleted. | MUST |
| FB-04 | Form settings: Join-page visibility and order, confirmation message AR/FR. Category settings: names, icon, interview required before acceptance (forced on for EXPERT and INVESTOR). | MUST |
| FB-05 | INVESTOR form cannot be published or shown while `FEATURE_INVESTOR_FORM=false`. | MUST |
| FB-06 | Live preview of a form draft in AR and FR, desktop and mobile widths. | MUST |
| FB-07 | Create additional categories (code, names AR/FR, description, icon from the fixed set); each new category gets its own form with the locked common block. | MUST |
| FB-08 | Form lifecycle (one status, on the form — D-42): Draft → Published → Disabled (no new submissions, hidden) → Archived (hidden from the builder list, read-only). Disabling or archiving never affects existing submissions. Built-in categories cannot be deleted; a custom category can be deleted only if its form was never published, otherwise archived (D-55). | MUST |

## 2.7 Phase 2 requirements (LATER — summary)

- Online interview records (status separate from outcome) and contract tracking (several contract records per submission) — offline in Phase 1.
- Account activation only after ACCEPTED and contract signed; account linked to the person record, not to a single submission.
- Secure, single-use information-request links for applicants to answer and upload.
- Expert assignment with confidentiality and conflict-of-interest acceptance; versioned evaluation templates; expert portal limited to assigned dossiers.
- Separate decisions: applicant acceptance and project investment readiness.
- Contract module: templates, parties, versions, status history.
- Project dossiers, milestones, budgets with versions.
- Investment opportunities with controlled visibility; interest requests (never automatic investment); investment rounds, allocations, disbursements with evidence.
- Expenses: project holder submits; AUBE-DZ verifies first; investor reviews per contract; corrections create revisions; duplicate-invoice detection.
- Revenues and periodic reports.
- In-app notifications.

## 2.8 Phase 3 requirements (LATER — summary)

AI may summarize, draft and extract. AI output is labelled as AI-assisted, keeps source references, respects the requesting user's permissions, and always needs human approval for consequential actions. No AI on personal or financial data outside the approved hosting boundary.
