# 1. Product Vision and Scope

## 1.1 Organization

**AUBE DZ INVEST PRO** (SARL, registered in Algeria in July 2026), brand name **AUBE DZ**.
Office: Rue Mohamed Hamlet N°08, 2nd floor, Hussein Dey, Algiers.
Mission: *من مستهلك إلى منتج* — help Algerians move from consumers to producers by supporting the creation and growth of companies.
Taglines: « De l'idée au projet réussi » · « Ancrés en Algérie, ouverts sur le monde ».
Values: Clarity, Commitment, Proximity, Rigor, National usefulness.

Full contact details and brand rules: `docs/11-brand-content-and-contacts.md`.

## 1.2 Product name and vision

**AUBE-DZ Digital Ecosystem** — the digital platform supporting AUBE-DZ's activities: company creation services, entrepreneurship support, project incubation, expert and training networks, and, in later phases, investment orientation and project monitoring.

The platform is **not** a public crowdfunding marketplace. AUBE-DZ reviews every applicant and every project, conducts interviews, signs contracts and, in later phases, connects approved investors with approved projects and monitors execution and supporting financial documents. In Phase 1 these procedures stay offline; the platform receives applications, lets administrators manage them, and keeps a reliable history of every decision (D-36).

## 1.3 Audience

| Audience | Notes |
|---|---|
| People living in Algeria | All ages, all wilayas |
| Algerian diaspora | Mainly France; must be able to apply from abroad (country of residence, international phone, remote interviews) |
| Companies | Existing companies seeking services or support |
| AUBE-DZ staff | Two administrators in Phase 1: General Manager and Marketing Manager |

## 1.4 Services

### Current services (Phase 1 — presented on the website and requestable)

| Code | Arabic | French |
|---|---|---|
| `DOMICILIATION` | توطين المؤسسة | Domiciliation |
| `COMPANY_CREATION` | إنشاء المؤسسة | Création d'entreprise |
| `ADMIN_ADVICE` | استشارة إدارية | Conseil administratif |
| `OPPORTUNITY_ORIENTATION` | التوجيه نحو الفرص | Orientation vers les opportunités |
| `STRATEGIC_STUDY` | دراسة استراتيجية للمشروع | Étude stratégique du projet |
| `LEGAL_PARTNERS` | محامي وموثق عبر شركائنا | Avocat & notaire via partenaires |

Legal and accounting advice is provided only through partner professionals (lawyer, notary). Prices are **not** displayed on the website in Phase 1 (feature flag `FEATURE_SHOW_PRICES=false`); the admin answers each request individually.

### Long-term service models (Phase 2 — not shown at launch)

| Code | Description |
|---|---|
| `INVESTMENT_ORIENTATION` | Guiding investors toward suitable opportunities in Algeria |
| `SELF_FINANCED_SUPPORT` | Accompanying project holders who have their own financing |
| `EXPANSION_GUARANTEE_MODEL_1` | Operating company seeking investment, with an AUBE-DZ guarantee of 50% up to a ceiling (legal validation required) |
| `EXPANSION_NO_GUARANTEE_MODEL_2` | Operating company seeking investment, no guarantee |
| `INCUBATION_AND_FINANCING` | Accompanying project holders who need financing |

These models are configuration data, not hard-coded workflows. Their legal and financial terms must be approved before Phase 2 implementation.

## 1.5 Delivery phases

### Phase 1 — Public website + application intake + admin review (this release)

Public side:
- Home page, About, Services, How it works, Join (form selection), FAQ, Contact, Privacy notice, Legal notice.
- Forms: Service request, Project holder, Expert, Trainer. Investor form built but hidden (`FEATURE_INVESTOR_FORM=false`). Admins can add new categories and forms later without code.
- Optional document upload (PDF, JPG, PNG, 10 MB per file, 5 files per submission).
- Confirmation page with a unique reference; confirmation email when SMTP is configured.
- Arabic (default, RTL) and French (LTR).

Admin side (two accounts, identical rights):
- Secure login through Keycloak with mandatory two-factor authentication.
- Dashboard: total, new, under review, contacted, accepted, rejected, completed, follow-ups, recent submissions.
- Submission list: search, filters, pagination.
- Submission detail: data (with the exact form version used), documents, status (7 simple statuses, `docs/03` §3.3), internal notes and contact notes, status history and activity.
- Upload documents received later (by email, WhatsApp or in person) with their source recorded.
- Excel export of filtered lists.
- Audit log viewer.
- **Page builder** (Puck): edit text, images and buttons, create pages, add/edit/remove/reorder sections, preview, publish and unpublish, in Arabic and French, without code.
- **Form builder**: create and edit forms and categories, add/remove/reorder questions, question types, required fields, upload questions, preview, publish, disable, archive; locked core fields protect data and legal requirements; old submissions never change (`docs/12`).
- Site settings: contacts, menu, footer, maintenance mode.

Explicitly **not** in Phase 1 (handled offline, D-36): expert evaluation, selection and assignment; interview scheduling and records; contract tracking and signature workflow; negotiations; investment execution; financial supervision. Also not in Phase 1: applicant/expert/trainer/investor accounts, secure applicant upload links, project dossiers, investor or project dashboards, expenses, payments, AI.

### Phase 2 — Accounts and operations

Role-based accounts (project holder, investor, expert, trainer, optionally client and subcontractor), account activation after acceptance and contract, expert assignment and evaluation portal, secure information-request links, interview module, contract module, project dossiers, investment opportunities and interest requests, budgets, expenses with AUBE-DZ verification then investor review, revenues and reports, notifications. Scope is fixed in a Phase 2 workshop (`docs/10` section 3).

### Phase 3 — AI assistance

Assistive AI for each user category (business-plan drafting, document summaries, evaluation support, financial report drafts). AI never approves or rejects applicants, investments or expenses. Hosting of AI must respect data residency (`docs/06` section 6.8).

## 1.6 Success measures for Phase 1

- A visitor understands AUBE-DZ and finds the right form in under 1 minute.
- An applicant completes a form on a phone in under 8 minutes.
- No submission is lost; every submission has a reference.
- Administrators no longer use Google Forms or spreadsheets as the primary tool.
- Every status change, note, download and export is traceable to a named administrator.
- A full restore from backup succeeds on a clean machine before go-live.
