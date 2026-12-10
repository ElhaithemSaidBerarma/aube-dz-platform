# 5. Business Rules and Contracts

Rules are numbered (BR-xx) so code and tests can reference them.

## 5.1 Phase 1 rules

| ID | Rule |
|---|---|
| BR-01 | No account is created for applicants in Phase 1. |
| BR-02 | Only PUBLISHED forms accept submissions (D-42); a submission for an unpublished, disabled or archived form, or a flagged category (e.g. INVESTOR while its flag is off) is rejected by the server. |
| BR-03 | Interviews, expert evaluations, meetings and contract signature happen offline in Phase 1 (D-36). An interview is mandatory before accepting an Expert (and an Investor when that category opens): the interview itself is offline and summarized in a contact note, and the server refuses ACCEPTED unless the admin confirms "Interview held" with its date, both stored as evidence (D-41, D-50); a contact note is recommended. |
| BR-04 | REJECTED, WITHDRAWN and any reopening require a written reason. |
| BR-05 | ACCEPTED does not mean a contract is signed. Contracts are prepared and signed on paper outside the platform; a signed scan may be uploaded as a `SIGNED_CONTRACT` document. |
| BR-06 | Submissions are never deleted; they are closed (REJECTED, COMPLETED, WITHDRAWN) or anonymized. |
| BR-07 | Original uploaded documents are never overwritten; additional files are new documents with their source recorded. |
| BR-08 | A document is downloadable only after its virus scan result is CLEAN. |
| BR-09 | Every state change, note, contact note, upload, download, export and login is audited. |
| BR-10 | Prices are not shown publicly while `FEATURE_SHOW_PRICES=false`; quotes are given individually. |
| BR-11 | Legal and accounting advice is delivered only by partner lawyers and notaries; the website must say so. |
| BR-12 | Applicant acceptance is not a project investment approval. The website and emails must not suggest that acceptance means financing. |
| BR-13 | Disabling or archiving a form never changes or hides its existing submissions. |
| BR-14 | No automatic merging of people or organizations; duplicates are linked only by an admin decision, which can be undone. |
| BR-15 | Core and reporting form fields cannot be deleted or have their type changed in the form builder; fields with answers are retired, never deleted; each submission keeps the exact form version it was filled with. |
| BR-16 | Website content is published only through the page builder's allow-listed blocks; no raw HTML or scripts. |

## 5.2 Contract categories

| Contract | Parties | Phase |
|---|---|---|
| Client agreement | AUBE-DZ ↔ client | Offline in Phase 1; online tracking Phase 2 |
| Project holder agreement | AUBE-DZ ↔ project holder | Offline in Phase 1; online tracking Phase 2 |
| Expert agreement + confidentiality undertaking | AUBE-DZ ↔ expert | Offline in Phase 1; online tracking Phase 2 |
| Trainer agreement | AUBE-DZ ↔ trainer | Offline in Phase 1; online tracking Phase 2 |
| Investor agreement | AUBE-DZ ↔ investor | Phase 2 |
| Business introducer agreement (apport d'affaires) | AUBE-DZ ↔ partner (e.g. B2S) | Outside the platform (existing paper contract, 10% default commission, 24 months) |
| Subcontractor agreement | AUBE-DZ ↔ provider | Phase 2 |
| Investment agreement | Investor ↔ project holder (± AUBE-DZ) | Phase 2, legal validation required |

Phase 1: no contract workflow in the platform (D-36). Signature method: printed contract signed by hand; the signed scan may be uploaded as a `SIGNED_CONTRACT` document and the admin adds a note; the submission moves to COMPLETED when the administrative process is finished. An uploaded signature image is not treated as a qualified electronic signature (Law 15-04 requires a certified provider).

## 5.3 Contract management (Phase 2 module)

Approved templates per contract type and language, unique contract number, parties table, link to project and service model, statuses DRAFT → SENT → SIGNED → ACTIVE → EXPIRED / TERMINATED (+ CANCELLED, ARCHIVED), effective and end dates, renewal terms, immutable versions of signed copies, access limited to entitled parties.

## 5.4 Service models

Stored as reference data (`service_models`) with code, AR/FR labels, active flag and validated parameters. Phase 1 uses only the six current service codes (`docs/01` §1.4) for Service requests. The five long-term models are created inactive.

## 5.5 Guarantee Model 1 (Phase 2, blocked until legal approval)

Before any implementation, AUBE-DZ provides in writing: eligible company criteria, exact meaning and scope of the 50% guarantee, ceiling amount, duration, trigger conditions, exclusions, claim process, how exposure is calculated across projects, AUBE-DZ remuneration, and legal/financial approval of the structure. The software stores approved parameters and computes only from them; it never invents guarantee terms.

## 5.6 Investment transfer models (Phase 2)

| Model | Description | Platform role |
|---|---|---|
| DIRECT | Investor pays the project holder directly | Records declared transfers and evidence; does not claim to verify bank movements |
| THROUGH_AUBE | Funds pass through AUBE-DZ | Allowed only after legal, banking, accounting and anti-money-laundering review; records each stage, evidence, responsible person and reconciliation status |

Each investment references the signed contract that fixes its model. Build DIRECT first.

## 5.7 Expense governance (Phase 2)

1. Project holder submits an expense with invoice and evidence.
2. AUBE-DZ verifies first (budget line, readability, supplier, amount, duplicate risk, contract rules).
3. Verified expenses go to the investor(s) entitled by contract.
4. Rejections, correction requests and disputes need a reason.
5. Corrections create a new expense revision; originals are kept.
6. Duplicate detection on supplier identifier + invoice number + amount.
7. Behaviour when several investors exist and when an investor does not answer within the review window is defined by contract (Phase 2 workshop question).

## 5.8 Revenue reporting (Phase 2)

Project holders report revenue per period with evidence; AUBE-DZ reviews; investors see reports they are entitled to.

## 5.9 Legal checklist before Phase 1 production

- [ ] Privacy notice text (AR/FR) written or reviewed by a lawyer, versioned.
- [ ] Personal data formalities with the national authority (ANPDP) under Law 18-07 as amended by Law 25-11.
- [ ] Retention schedule approved (`docs/06` §6.3).
- [ ] Legal notice page (company name, RC, NIF, address, director of publication).
- [ ] Hosting contract confirms that servers and backups are located in Algeria.
- [ ] Email provider assessed for data location (confirmation emails contain name and reference only).

Phase 2 adds: investment intermediation status, guarantee Model 1, custody of funds, KYC/anti-money-laundering obligations, electronic signature, tax and accounting treatment.
