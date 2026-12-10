# 3. API Specification

Base path `/api/v1`. OpenAPI generated from the NestJS code and published at `/api/docs` in non-production environments only.

## 3.1 Standards

- JSON, UTF-8; dates ISO 8601 UTC; money as strings.
- Validation with shared zod schemas; unknown fields rejected (400).
- Errors: RFC 9457 Problem Details `{ type, title, status, code, detail, errors[] }`; `code` is stable (e.g. `SUBMISSION_INVALID_TRANSITION`) and translated by the frontend.
- Pagination: `?page=1&pageSize=25` (max 100); response `{ items, page, pageSize, total }`.
- Sorting and filtering only on allow-listed fields.
- Optimistic concurrency: mutable resources return `rowVersion`; updates send it; mismatch → 409.
- Idempotency: `Idempotency-Key` header required on `POST /public/submissions`.
- Every response carries `X-Request-Id`.
- Rate limits per `docs/06` NFR-S8 (429 with `Retry-After`).

## 3.2 Public endpoints (no authentication)

| Method | Path | Purpose |
|---|---|---|
| GET | `/public/config` | Visible categories and their published form version IDs, feature flags relevant to the UI, active privacy notice version, upload limits |
| GET | `/public/forms/{categoryCode}` | Published form definition (current version) — used by the form island; 404 if the category is hidden, disabled or archived |
| GET | `/public/reference/{countries\|wilayas\|sectors\|services\|document-types}` | Reference lists (AR/FR labels), cacheable |
| GET | `/public/privacy-notice/current` | Current privacy notice (AR/FR) |
| GET | `/public/anti-spam/challenge` | ALTCHA proof-of-work challenge |
| POST | `/public/uploads` | Headers `X-Form-Session: <uuid>` (the same UUID later sent as `Idempotency-Key`) and multipart fields `categoryCode`, `uploadSlotKey`, `file`; returns `{ uploadToken, filename, size, scanStatus }`; file stored in quarantine prefix; the token is bound to the session hash and category (D-47) |
| DELETE | `/public/uploads/{uploadToken}` | Header `X-Form-Session` required and must match the token's session; removes a file before submission |
| POST | `/public/submissions` | Header `Idempotency-Key`; body: `categoryCode`, `formVersionId`, common block, core details, `customAnswers`, `uploadTokens[]`, `privacyNoticeVersionId`, anti-spam fields; returns `{ reference }` — see §3.6 |
| GET | `/api/v1/health/live` | Liveness: process up; returns `{ status: "ok" }` only. Public (used by uptime monitoring) |
| GET | `/api/v1/health/ready` | Readiness: database, storage, ClamAV, Keycloak JWKS reachable; returns per-dependency `ok/fail` without hostnames or errors. Blocked by Nginx from the Internet; used by Docker health checks and deploy script |

No endpoint returns stored submission data to the public. There is no lookup by reference.

## 3.3 Admin endpoints (authenticated admin, Bearer token from Keycloak; each route requires the permission in §3.3.1)

Submissions
| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/dashboard` | Counts and lists of ADM-02 |
| GET | `/admin/submissions` | List with filters: `categoryId, status, service, country, wilaya, sector, assignedAdminId, from, to, q, includeClosed` |
| GET | `/admin/submissions/{id}` | Full detail (common + details + custom answers with form-version labels + documents metadata + duplicates) |
| GET | `/admin/submissions/{id}/allowed-transitions` | Transitions allowed now, with "reason required" and "interview confirmation required" flags |
| POST | `/admin/submissions/{id}/transitions` | `{ toStatus, reason?, interviewConfirmed?, interviewHeldOn?, rowVersion }` — when accepting a category with interview required, `interviewConfirmed: true` and `interviewHeldOn` (not in the future) are required and both are stored in the status-history row (D-41, D-50) |
| PATCH | `/admin/submissions/{id}/assignment` | `{ assignedAdminId \| null, rowVersion }` |
| PATCH | `/admin/submissions/{id}/follow-up` | `{ followUpAt, rowVersion }` |
| PATCH | `/admin/submissions/{id}/contact-details` | Corrections requested by the applicant; old values kept in audit; status unchanged |
| POST | `/admin/submissions/{id}/anonymize` | `{ reason, confirmReference, legalRetentionOverride? }` — submission-level |
| GET | `/admin/submissions/{id}/possible-duplicates` | Candidate people/organizations with match reasons |
| POST | `/admin/people/{id}/link` | `{ targetPersonId, reason }` — link (merge) into an existing person |
| POST | `/admin/people/{id}/unlink` | `{ reason }` — undo a link |
| POST | `/admin/people/not-duplicate` | `{ personAId, personBId, reason }` (people only; organization duplicates are information only in Phase 1) |
| POST | `/admin/people/{id}/anonymize` | `{ reason, confirmName, legalRetentionOverride? }` — person-level |
| GET | `/admin/submissions/{id}/history` | Status history and audit events for this submission |

Notes and contact notes
| Method | Path |
|---|---|
| GET / POST | `/admin/submissions/{id}/notes` (POST `{ kind: NOTE \| CONTACT, body, contactChannel?, contactDirection?, occurredAt? }`; `?kind=CONTACT` filter) |
| POST | `/admin/notes/{noteId}/versions` (`{ body, …, rowVersion }`; edit = new row in `note_versions`; the previous one is kept; 409 on concurrent edit) |

There are no interview or contract endpoints in Phase 1 (offline, D-36).

Documents
| Method | Path | Purpose |
|---|---|---|
| POST | `/admin/submissions/{id}/documents` | Multipart upload on behalf, with `documentType` and `source` |
| GET | `/admin/documents/{documentId}/versions/{versionId}/content` | Streams the file after authorization and scan check; logs access; `?disposition=inline` allowed for PDF/JPG/PNG only; 423 `DOCUMENT_NOT_AVAILABLE` while PENDING_SCAN/INFECTED/SCAN_ERROR |
| POST | `/admin/documents/{documentId}/versions/{versionId}/rescan` | Only from SCAN_ERROR; resets attempts |

Exports and audit
| Method | Path | Purpose |
|---|---|---|
| POST | `/admin/exports/submissions` | `{ filter, columns[] }` → streamed .xlsx; logged |
| GET | `/admin/audit-events` | Filters: `actorUserId, action, entityType, entityId, from, to` |
| GET | `/admin/me` | Current admin profile and roles |
| GET | `/admin/admins` | List of admin users (for assignment) |

Page builder, form builder, settings
| Method | Path | Purpose |
|---|---|---|
| GET / POST | `/admin/pages` | List / create custom page (`slug`, `languages`) |
| GET | `/admin/pages/{id}` | Page with AR/FR drafts, lock, versions |
| POST / DELETE | `/admin/pages/{id}/lock` | Take / release edit lock (`force=true` after 30 min idle) |
| PUT | `/admin/pages/{id}/drafts/{lang}` | Save Puck data + SEO (`rowVersion`); validated against the block allow-list and sanitized |
| POST | `/admin/pages/{id}/preview-token` | Private preview URL valid 1 hour |
| POST | `/admin/pages/{id}/publish` | Creates a page version (PENDING) and queues rendering; the live page switches only after a successful render (D-43). `GET /admin/pages/{id}` shows render status; `POST /admin/pages/{id}/versions/{versionId}/retry-render` after FAILED |
| POST | `/admin/pages/{id}/unpublish` | Custom pages only |
| POST | `/admin/pages/{id}/versions/{versionId}/restore` | Copies a version into the drafts |
| DELETE | `/admin/pages/{id}` | Custom, unpublished pages only |
| GET / POST | `/admin/media` | List / upload images (public media bucket) |
| PATCH / DELETE | `/admin/media/{id}` | Alt texts / soft delete (refused if used by a published page) |
| GET / PUT | `/admin/site-settings` | Active settings (from the active release) and newer draft / save new version (triggers a site release) |
| GET | `/admin/jobs/failed` | Failed background jobs (type, entity, error, attempts) |
| POST | `/admin/jobs/{jobId}/retry` | Retry a failed job |
| GET / POST | `/admin/categories` | List / create a custom category (`code`, names and descriptions AR/FR, icon); creates its form in DRAFT with the locked common block |
| PATCH | `/admin/categories/{id}` | Category settings: names, descriptions, icon, **interview required** (locked for EXPERT/INVESTOR) (`rowVersion`); code is immutable |
| DELETE | `/admin/categories/{id}` | CUSTOM category whose form was never published only (D-55); otherwise 409 `CATEGORY_ALREADY_PUBLISHED` → archive the form instead |
| GET | `/admin/forms` | Forms with category, status, draft and published versions |
| PUT | `/admin/forms/{formId}/draft` | Save draft definition (`rowVersion`) |
| POST | `/admin/forms/{formId}/validate` | Check draft rules (locked fields, retired fields, keys, translations complete) |
| POST | `/admin/forms/{formId}/publish` | Publish a new form version (refused if the form is ARCHIVED, or for a flagged category such as INVESTOR while its flag is off). Public pages load the form definition live (D-58), so no page republish is needed |
| POST | `/admin/forms/{formId}/disable` · `/enable` · `/archive` · `/restore` | The only lifecycle (D-42): stop new submissions / re-enable / hide from the builder list / back to DISABLED; never affects existing submissions |
| GET | `/admin/forms/{formId}/versions` | Version history |
| PUT | `/admin/privacy-notice` | Publish a new privacy notice version (AR/FR) |

### 3.3.1 Route → permission matrix (D-45) — every admin route is listed

| Routes | Permission |
|---|---|
| `GET /admin/dashboard`, `GET /admin/submissions`, `GET /admin/submissions/{id}`, `GET …/allowed-transitions`, `GET …/history`, `GET …/possible-duplicates`, `GET …/notes`, `GET /admin/me`, `GET /admin/admins` | `submissions.read` |
| `PATCH …/assignment`, `PATCH …/follow-up`, `PATCH …/contact-details`, `POST …/notes`, `POST /admin/notes/{id}/versions`, `POST /admin/people/{id}/link`, `POST /admin/people/{id}/unlink`, `POST /admin/people/not-duplicate` | `submissions.update` |
| `POST …/transitions` | `submissions.decide` |
| `GET /admin/documents/{d}/versions/{v}/content` | `documents.read` |
| `POST /admin/submissions/{id}/documents`, `POST …/rescan` | `documents.upload` |
| `POST /admin/exports/submissions` | `exports.create` |
| `GET /admin/audit-events`, `GET /admin/jobs/failed` | `audit.read` |
| `POST /admin/jobs/{jobId}/retry` | `settings.manage` |
| `GET /admin/pages`, `GET /admin/pages/{id}`, `POST /admin/pages`, `POST/DELETE …/lock`, `PUT …/drafts/{lang}`, `POST …/preview-token`, `GET /admin/media`, `POST /admin/media`, `PATCH /admin/media/{id}` | `cms.edit` |
| `POST …/publish`, `POST …/unpublish`, `POST …/versions/{v}/restore`, `POST …/versions/{v}/retry-render`, `DELETE /admin/pages/{id}`, `DELETE /admin/media/{id}` | `cms.publish` |
| `GET /admin/forms`, `GET /admin/forms/{id}/versions`, `PUT /admin/forms/{id}/draft`, `POST …/validate` | `forms.edit` |
| `POST /admin/forms/{id}/publish`, `…/disable`, `…/enable`, `…/archive`, `…/restore` | `forms.publish` |
| `GET /admin/categories`, `POST /admin/categories`, `PATCH /admin/categories/{id}`, `DELETE /admin/categories/{id}` | `categories.manage` |
| `POST /admin/submissions/{id}/anonymize`, `POST /admin/people/{id}/anonymize` | `privacy.anonymize` |
| `GET /admin/site-settings`, `PUT /admin/site-settings`, `PUT /admin/privacy-notice` | `settings.manage` |

In Phase 1 the role `admin` holds all permissions. An automated test walks the route list and fails if a route has no permission declared.

## 3.4 Error codes (main)

| HTTP | Code | When |
|---|---|---|
| 400 | `VALIDATION_FAILED` | Schema validation; `errors[]` lists field keys and message keys |
| 400 | `FORM_VERSION_OUTDATED` | Form version unpublished more than 24 h ago; client reloads the form |
| 404 | `FORM_NOT_AVAILABLE` | Hidden, unpublished, disabled or archived form or category |
| 409 | `ROW_VERSION_CONFLICT` | `rowVersion` mismatch |
| 409 | `IDEMPOTENCY_IN_PROGRESS` | Same key still processing (`Retry-After: 2`) |
| 422 | `IDEMPOTENCY_KEY_REUSED` | Same key with a different payload |
| 422 | `SUBMISSION_INVALID_TRANSITION` | Transition not in the matrix |
| 422 | `REASON_REQUIRED` | Reject, withdraw, reopen |
| 409 | `CATEGORY_CODE_TAKEN` | Category code already exists |
| 409 | `CATEGORY_ALREADY_PUBLISHED` | Delete refused; archive the form instead |
| 422 | `FORM_NOT_PUBLISHABLE` | Publish refused (archived form, or publication flag off) |
| 422 | `INTERVIEW_CONFIRMATION_REQUIRED` | ACCEPTED without "Interview held" date in a category with interview required |
| 400 | `UPLOAD_TOKEN_INVALID` | Token unknown, expired, consumed, or from another form session / category |
| 403 | `PERMISSION_DENIED` | Authenticated but missing the named permission (D-45) |
| 423 | `DOCUMENT_NOT_AVAILABLE` | Scan not CLEAN |
| 423 | `PAGE_LOCKED` | Another admin holds the edit lock |
| 422 | `FORM_LOCKED_FIELD_CHANGED` | Draft removes/retypes a locked field or deletes a field with answers |
| 422 | `CONTENT_NOT_ALLOWED` | Unknown block or disallowed content in page data |
| 429 | `RATE_LIMITED` | Rate limit |

Example (transition refused):

```json
{
  "type": "https://aube-dz.com/errors/submission-invalid-transition",
  "title": "Status change not allowed",
  "status": 422,
  "code": "SUBMISSION_INVALID_TRANSITION",
  "detail": "REJECTED → ACCEPTED is not allowed; reopen to UNDER_REVIEW first.",
  "requestId": "01JD8Z…"
}
```

## 3.5 Authentication

- Admin SPA: Authorization Code + PKCE with public client `aube-admin-web` (no client secret in the browser).
- API validates `iss`, `aud` (`aube-api`), signature via JWKS (cached), `exp`, maps the realm role `admin` to the named permissions of `docs/04` (D-45) and checks the permission required by each route; a token of a DISABLED `users` row is refused (`docs/04` revocation policy).
- Browser refresh with an expired access token: the SPA silently renews through Keycloak (refresh token / SSO cookie); if the Keycloak session has ended (30 min idle, 10 h max, or admin disabled), it redirects to login and keeps the current URL to return to it.
- Tokens are kept in memory; refresh through Keycloak; logout ends the Keycloak session.

## 3.6 Idempotent submission behaviour

The browser generates one UUID v4 per filled form (kept until success) and sends it as `Idempotency-Key`. The server computes `payload_sha256` over the canonical JSON body (anti-spam fields excluded).

| Situation | Server behaviour | Response |
|---|---|---|
| New key | Insert `idempotency_records` (IN_PROGRESS) and the submission in one transaction; set COMPLETED with the reference | `201 { reference }` |
| Same key, same payload, COMPLETED | No new submission | `200 { reference }` (same reference) |
| Same key, same payload, IN_PROGRESS (concurrent request) | Wait up to 2 s for the first transaction; else | `409 IDEMPOTENCY_IN_PROGRESS`, `Retry-After: 2` |
| Same key, different payload | Refused | `422 IDEMPOTENCY_KEY_REUSED` |
| Key older than 7 days | Treated as a new key (record purged) | `201` |
| First transaction failed (rolled back) | No record remains; a retry is processed as new | `201` |

Concurrency safety comes from the primary key on `idempotency_records.key` (the second insert waits or fails).

The `uploadTokens[]` items are `{ token, slotKey }`; each must match the token's stored slot key and form version (D-62).

Example request (abridged):

```http
POST /api/v1/public/submissions
Idempotency-Key: 6f1c2a3e-8d1b-4c39-9a51-0f2d7b1e4c90
Content-Type: application/json

{ "categoryCode": "EXPERT", "formVersionId": "…", "applicantType": "PERSON",
  "fullName": "Exemple Fictif", "email": "exemple@example.com", "phone": "+33600000000",
  "countryOfResidence": "FR", "city": "Lyon", "preferredLanguage": "FR",
  "preferredChannel": "WHATSAPP", "details": { "specializations": ["FINANCE"], "yearsExperience": 12, "…": "…" },
  "customAnswers": {}, "uploadTokens": ["…"], "privacyNoticeVersionId": "…",
  "privacyAck": true, "accuracyDeclaration": true, "antiSpam": { "altcha": "…", "hp": "", "elapsedSeconds": 214 } }
```

Response: `201 { "reference": "AUBE-2026-7K3QZP" }`.

Upload response: `201 { "uploadToken": "…", "filename": "cv.pdf", "size": 482113, "scanStatus": "PENDING_SCAN" }`. An interrupted upload is simply retried (new token); the unused token expires after 24 h.

## 3.7 Phase 2 endpoints (outline)

`/me/*` for external users · `/expert/assignments` and `/expert/assignments/{id}/evaluation` · `/applicant/information-requests/{token}` · `/admin/decisions` · `/admin/interviews` · `/admin/contracts` · `/projects` · `/opportunities` · `/investment-interests` · `/investments` · `/projects/{id}/expenses`, `/expenses/{id}/aube-verification`, `/expenses/{id}/investor-review` · `/projects/{id}/revenues`. Every Phase 2 route uses resource-level policies.
