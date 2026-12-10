# 3. User Workflows and Status Model

This file is the single source of truth for statuses and transitions. The backend enforces it; the frontend only displays the actions the backend allows.

## 3.1 Visitor → applicant (all forms)

1. Visitor opens the website (Arabic by default) and may switch to French.
2. Visitor clicks **انضم إلينا / Rejoignez-nous** or **Request this service**.
3. Visitor chooses a form among the published forms marked visible (at launch: Service request, Project holder, Expert, Trainer; Investor only when enabled; plus any category created by an admin). The form shown is the current published form version.
4. Visitor completes the steps; optional files are uploaded during the form (each file receives a temporary upload token).
5. Review step shows all answers; visitor accepts the privacy notice and the accuracy declaration.
6. Browser sends the submission with an idempotency key and the upload tokens.
7. Server checks the idempotency key (`technical/03` §3.6), validates all fields against the referenced form version, checks tokens and anti-spam, and in one transaction creates a **new** person record (never auto-merged, see §3.6), the submission, its typed details (built-in categories), custom answers and document links, computes possible duplicates, and writes the audit event.
8. Server returns the reference. Browser shows the confirmation page and clears the local draft.
9. Background jobs: virus scan of each file; confirmation email (if enabled); admin notification email (if enabled).
10. The submission appears in the admin list with status `NEW`.

No account is created.

## 3.2 Admin processing (Phase 1)

Phase 1 is a website and administration platform, not the online management of AUBE-DZ operations. Expert evaluation, expert selection, interviews, meetings, negotiations, contract discussion and signing, investment execution and financial supervision happen **outside the platform** (D-36). The admin records the result as a status change and a note.

1. Admin opens a `NEW` submission and clicks "Start review" → `UNDER_REVIEW`. The admin may assign it to themself or the other admin and set a follow-up date.
2. Admin reads data and documents.
3. When the applicant is contacted outside the platform (phone, WhatsApp, email, meeting), the admin adds a **contact note** (channel + summary) and sets `CONTACTED`. Missing documents received later are uploaded by the admin with their source.
4. Any interview, expert opinion or meeting is summarized in a contact note. The platform does not schedule or score interviews, but for categories with **interview required** (EXPERT and INVESTOR always, other categories optional) acceptance needs an interview confirmation (§3.3, D-41).
5. Admin records the decision: `ACCEPTED` or `REJECTED` (reason mandatory). The applicant is informed personally and a contact note is added.
6. When the administrative process for an accepted applicant is finished (e.g. agreement signed offline, service delivered), the admin sets `COMPLETED`. A signed agreement may be uploaded as a document of type `SIGNED_CONTRACT`; the platform does not track contract steps.

For a **Service request**, "ACCEPTED" means AUBE-DZ takes the client (quote accepted / service started), "COMPLETED" means the service was delivered, and "REJECTED" means not pursued (reason: out of scope, no answer, client declined, other).

## 3.3 Submission status machine

Seven statuses. AUBE-DZ can adjust them later; the backend reads the matrix from one table in `packages/shared`.

| From \ To | UNDER_REVIEW | CONTACTED | ACCEPTED | REJECTED | COMPLETED | WITHDRAWN |
|---|---|---|---|---|---|---|
| NEW | ✔ | ✔ | | ✔ (spam/duplicate) | | ✔ |
| UNDER_REVIEW | | ✔ | ✔ | ✔ | | ✔ |
| CONTACTED | ✔ | ✔ (new contact) * | ✔ | ✔ | | ✔ |
| ACCEPTED | ✔ (reopen) | | | | ✔ | ✔ |
| REJECTED | ✔ (reopen) | | | | | |
| COMPLETED | ✔ (reopen) | | | | | |
| WITHDRAWN | ✔ (reopen) | | | | | |

\* Adding a contact note never requires a status change; `CONTACTED` only shows that the applicant has been reached and the file is waiting for the next step.

Rules enforced by the backend (error codes in `technical/03`):
- **Allowed transitions only:** anything not in the matrix → `SUBMISSION_INVALID_TRANSITION`.
- **Reason:** mandatory for REJECTED, WITHDRAWN and any reopen → `REASON_REQUIRED`.
- **Interview confirmation (D-41):** for a category with `interview_required = true`, a transition to ACCEPTED must include the confirmation checkbox "Interview held" (`interviewConfirmed`) and `interviewHeldOn` (date, not in the future); both are stored in the status-history row (D-50). A contact note summarizing the interview is recommended, not required → `INTERVIEW_CONFIRMATION_REQUIRED`. EXPERT and INVESTOR are always true; admins can switch it on for other categories.
- **Hidden or disabled category:** no transition to ACCEPTED for a category whose publication is blocked by a flag (e.g. INVESTOR while `FEATURE_INVESTOR_FORM=false`).
- **Concurrency:** `rowVersion` must match.
- Open statuses: NEW, UNDER_REVIEW, CONTACTED, ACCEPTED. Closed statuses: REJECTED, COMPLETED, WITHDRAWN (`closed_at` set). The list hides closed submissions by default (filter "Show closed").

Every transition writes a status-history row and an audit event in the same transaction.

Status labels:

| Code | Arabic | French | Badge color |
|---|---|---|---|
| NEW | جديد | Nouveau | Indigo |
| UNDER_REVIEW | قيد الدراسة | En cours d'étude | Indigo light |
| CONTACTED | تم الاتصال | Contacté | Amber |
| ACCEPTED | مقبول | Accepté | Green |
| REJECTED | مرفوض | Refusé | Red |
| COMPLETED | مكتمل | Terminé | Turquoise |
| WITHDRAWN | منسحب | Retiré | Grey |

## 3.4 Categories

A **category** is a type of application with its own form (`docs/12`). Launch categories:

| Category | Visible at launch | Detail table | Notes |
|---|---|---|---|
| SERVICE_REQUEST | Yes | `service_request_details` | Service(s) requested stored as a list |
| PROJECT_HOLDER | Yes | `project_holder_details` | Acceptance is not a financing decision (BR-12) |
| EXPERT | Yes | `expert_details` | Interview held offline; confirmation required before ACCEPTED (D-41) |
| TRAINER | Yes | `trainer_details` | |
| INVESTOR | **No** (`FEATURE_INVESTOR_FORM=false`) | `investor_details` | Built and testable; published only after legal review (D-02); interview confirmation required (D-41) |

Administrators can **create new categories** (e.g. "Partner", "Volunteer", "Event registration"). A new category gets the locked common block (contact details, consent) and custom fields only; its answers are stored in `submission_custom_answers`. It uses the same status machine, list, filters, notes, documents, export and audit as the built-in categories. Built-in categories cannot be deleted. The lifecycle lives on the category's **form only** (D-42): its form can be **disabled** (stops accepting submissions, hidden from the Join page) or **archived** (hidden from the builder list too). Existing submissions are never affected.

## 3.5 Offline activities (organizational procedures)

| Activity | Where it happens | What is recorded in Phase 1 |
|---|---|---|
| Expert evaluation and selection | Offline (AUBE-DZ team, experts) | Note with the conclusion |
| Interviews and meetings | In person, phone or video | Contact note (channel MEETING / PHONE / VIDEO) with a short summary; for EXPERT/INVESTOR the interview date is confirmed when accepting (D-41) |
| Contracts (preparation, negotiation, signature) | Paper, signed by hand (D-14) | Status ACCEPTED → COMPLETED; signed scan uploaded as `SIGNED_CONTRACT` document if wanted |
| Investment execution, financial follow-up | Offline / Phase 2 | Nothing in Phase 1 |

Accepting a submission never means a contract is signed or a project is financed; the UI and emails never suggest it.

## 3.6 Duplicates and returning applicants

- Every public submission creates a new person record. Email and phone are **not** unique identities (families, companies and assistants share them).
- The system lists **possible duplicates**: other person records with the same normalized email, the same phone, or the same name + wilaya/country.
- The admin decides: **Link** (the new person record is merged into the existing one: its submissions are re-pointed, the merged record keeps `merged_into_person_id` and is hidden) or **Keep separate** (the pair is marked "not a duplicate" and no longer suggested).
- A wrong link can be undone by an admin within the audit trail (submissions are re-pointed back to the original record).
- The same person may submit different categories (e.g. Expert and Trainer). Each submission has its own status.
- A rejected applicant may submit again; the admin sees the history. No cooldown in Phase 1.
- Companies: possible duplicates on normalized legal name + wilaya are **shown as information only**; organization merging and RC/NIF matching are Phase 2 (D-60).

## 3.7 Withdrawal, correction and data requests

An applicant asks by phone, WhatsApp or email, quoting the reference. The admin verifies that the request comes from the contact details on file, adds a contact note and performs:
- **Correction:** edited fields keep their previous value in the audit log. A correction does **not** change the status. If the correction changes the basis of a decision already taken, the admin reopens the submission explicitly (reason mandatory).
- **Withdrawal:** `WITHDRAWN`.
- **Anonymization:** of one submission or of the whole person (ADM-18, `technical/02` §2.3).

Target answer time: 30 days.

## 3.8 Phase 2 workflows (preview, to be detailed in the Phase 2 workshop)

- **Online interviews and contract tracking:** interview records (status and outcome) and contract records (several per submission, PREPARING → SENT → SIGNED) move into the platform in Phase 2 if AUBE-DZ wants them.
- **Expert evaluation:** assignment → expert accepts with confidentiality and conflict-of-interest declaration → structured evaluation (template per service model) → admin consolidates → revision possible.
- **Two decisions for project holders:** applicant acceptance (Phase 1 status) and project investment readiness (Phase 2 `decisions` table).
- **Investment:** approved investor expresses interest → AUBE-DZ checks fit → meetings and due diligence → contracts signed → investment active → transfer model DIRECT or THROUGH_AUBE as stated in the signed contract → each disbursement recorded with evidence. The platform never claims to have moved money.
- **Expenses:** project holder submits expense and invoice → AUBE-DZ verifies (AUBE_VERIFIED / CORRECTION_REQUIRED / REJECTED) → verified expenses go to the investor(s) for review (ACKNOWLEDGED / APPROVED / DISPUTED, per contract) → disputes return to AUBE-DZ → every step is appended to history; documents are never overwritten.
