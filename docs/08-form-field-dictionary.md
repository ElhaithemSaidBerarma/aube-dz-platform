# 8. Form Field Dictionary

This file defines the **initial published version** of each form and its **locked fields** (core block and reporting fields). After go-live, administrators change labels, help texts, steps and custom fields with the form builder (`docs/12`); locked fields keep their key, type and required rule.

Legend — **Req.**: R required, O optional, C conditional. **Vis.**: who can see the value (Phase 1: admins only). Every field is shown in Arabic and French; labels below are indicative, final copy in the translation files.
Purposes: **CT** contact the applicant · **EV** evaluate the request · **ST** statistics · **LG** legal proof.

## 8.1 Common block (all forms)

| Key | Label AR / FR | Type & validation | Req. | Purpose |
|---|---|---|---|---|
| `applicant_type` | شخص / مؤسسة · Particulier / Entreprise | enum PERSON, ORGANIZATION | R | EV |
| `full_name` | الاسم واللقب · Nom et prénom | text 2–120 | R | CT |
| `organization_name` | اسم المؤسسة · Raison sociale | text 2–160 | C (ORGANIZATION) | EV |
| `organization_legal_form` | الشكل القانوني · Forme juridique | enum SARL, EURL, SPA, SNC, AUTO_ENTREPRENEUR, OTHER | O | EV |
| `role_in_organization` | الصفة · Fonction | text ≤ 80 | C (ORGANIZATION) | EV |
| `email` | البريد الإلكتروني · E-mail | RFC 5322, lower-cased, ≤ 254 | R | CT |
| `phone` | الهاتف · Téléphone | E.164 with country selector (default +213) | R | CT |
| `whatsapp_same_as_phone` | نفس رقم واتساب · Même numéro WhatsApp | boolean | O | CT |
| `whatsapp_phone` | رقم واتساب · Numéro WhatsApp | E.164 | C | CT |
| `country_of_residence` | بلد الإقامة · Pays de résidence | ISO 3166-1 alpha-2, default DZ | R | EV, ST |
| `wilaya_id` | الولاية · Wilaya | reference list | C (country = DZ) | EV, ST |
| `city` | المدينة / البلدية · Ville / Commune | text 2–80: the town or municipality (commune in Algeria; city or town abroad), not a full address | R | EV |
| `preferred_language` | لغة التواصل · Langue de contact | enum AR, FR | R (defaults to UI language) | CT |
| `preferred_channel` | وسيلة التواصل المفضلة · Moyen de contact préféré | enum PHONE, WHATSAPP, EMAIL | R | CT |
| `how_did_you_hear` | كيف عرفتنا؟ · Comment nous avez-vous connus ? | enum INSTAGRAM, TIKTOK, FACEBOOK, WHATSAPP, FRIEND, EVENT, QR_FLYER, OTHER | O | ST |
| `documents[]` | الوثائق · Documents | ≤ 5 files, PDF/JPG/PNG, ≤ 10 MB each, each with `document_type` | O | EV |
| `privacy_ack` | قرأت سياسة الخصوصية · J'ai lu la politique de confidentialité | checkbox, must be true | R | LG |
| `accuracy_declaration` | أصرّح بصحة المعلومات · Je certifie l'exactitude des informations | checkbox, must be true | R | LG |
| `hp_website` | (hidden honeypot) | must be empty | — | Security |

Not collected in Phase 1: national ID number, date of birth, nationality, bank details, card numbers, photos of persons.

## 8.2 Service request

| Key | Label AR / FR | Type & validation | Req. | Purpose |
|---|---|---|---|---|
| `services[]` | الخدمات المطلوبة · Services demandés | multi-select of the six service codes (`docs/01` §1.4), ≥ 1 | R | EV |
| `request_description` | وصف الطلب · Description de la demande | text 20–2000 | R | EV |
| `company_status` | وضعية المؤسسة · Situation de l'entreprise | enum NOT_CREATED, IN_CREATION, EXISTING | R | EV |
| `activity_sector_id` | قطاع النشاط · Secteur d'activité | reference | O | EV, ST |
| `desired_timeline` | الأجل المرغوب · Délai souhaité | enum ASAP, ONE_MONTH, THREE_MONTHS, NOT_SURE | R | EV |
| `in_person_visit` | زيارة المكتب ممكنة؟ · Visite au bureau possible ? | boolean | O | CT |

## 8.3 Project holder

| Key | Label AR / FR | Type & validation | Req. | Purpose |
|---|---|---|---|---|
| `project_name` | اسم المشروع · Nom du projet | text 2–120 | R | EV |
| `project_sector_id` | القطاع · Secteur | reference | R | EV, ST |
| `project_location_country` / `project_wilaya_id` | مكان المشروع · Lieu du projet | ISO country + wilaya if DZ | R | EV |
| `project_stage` | مرحلة المشروع · Stade du projet | enum IDEA, PROTOTYPE, LAUNCH, OPERATING, EXPANSION | R | EV, ST |
| `project_description` | وصف المشروع والمشكل الذي يحله · Description et problème résolu | text 50–3000 | R | EV |
| `target_market` | الزبائن المستهدفون · Clients cibles | text 10–1500 | R | EV |
| `product_or_service` | المنتج أو الخدمة · Produit ou service | text 10–1500 | R | EV |
| `team_size` | عدد أعضاء الفريق · Taille de l'équipe | integer 1–500 | R | EV |
| `team_description` | الفريق والخبرة · Équipe et expérience | text ≤ 1500 | O | EV |
| `estimated_budget_range` | الميزانية التقديرية · Budget estimé | enum (DZD): LT_1M, 1M_5M, 5M_20M, 20M_100M, GT_100M, UNKNOWN | R | EV, ST |
| `self_funding_range` | التمويل الذاتي المتوفر · Autofinancement disponible | same enum + NONE | R | EV |
| `support_needed[]` | نوع المرافقة المطلوبة · Accompagnement souhaité | multi: CREATION, STRATEGY, INCUBATION, TRAINING, NETWORK, FINANCING_ORIENTATION | R | EV |
| `revenue_model` | نموذج المداخيل · Modèle de revenus | text ≤ 1000 | C (stage ≥ LAUNCH) | EV |
| `has_business_plan` | لديك مخطط أعمال؟ · Avez-vous un business plan ? | boolean | R | EV |

Business plan is never mandatory (an upload is offered when `has_business_plan` = true). `FINANCING_ORIENTATION` is shown only when `FEATURE_INVESTOR_FORM=true`.

## 8.4 Expert

| Key | Label AR / FR | Type & validation | Req. | Purpose |
|---|---|---|---|---|
| `specializations[]` | التخصصات · Spécialisations | multi: FINANCE, LEGAL, MARKETING, STRATEGY, TECHNICAL, HR, ACCOUNTING, DIGITAL, INDUSTRY, AGRICULTURE, OTHER | R | EV |
| `sectors[]` | القطاعات · Secteurs | reference multi | R | EV |
| `years_experience` | سنوات الخبرة · Années d'expérience | integer 0–60 | R | EV |
| `qualifications` | الشهادات · Diplômes et certifications | text ≤ 1500 | R | EV |
| `experience_summary` | ملخص الخبرة · Résumé de l'expérience | text 50–3000 | R | EV |
| `languages[]` | اللغات · Langues | multi: AR, FR, EN, TZM (Tamazight), OTHER | R | EV |
| `engagement_type[]` | نوع التعاون · Type de collaboration | multi: PROJECT_EVALUATION, CONSULTING, MENTORING, TRAINING | R | EV |
| `availability` | التوفر · Disponibilité | enum FULL_TIME, PART_TIME, ON_DEMAND | R | EV |
| `remote_possible` | العمل عن بعد ممكن · Travail à distance possible | boolean | R | EV |
| `linkedin_url` | رابط لينكدإن · Lien LinkedIn | URL https, ≤ 200 | O | EV |

CV is an optional upload (`document_type = CV`).

## 8.5 Trainer

| Key | Label AR / FR | Type & validation | Req. | Purpose |
|---|---|---|---|---|
| `training_topics` | مواضيع التكوين · Thèmes de formation | text 10–1500 | R | EV |
| `training_experience_years` | سنوات الخبرة في التكوين · Années d'expérience | integer 0–60 | R | EV |
| `qualifications` | الشهادات · Diplômes et certifications | text ≤ 1500 | R | EV |
| `formats[]` | صيغة التكوين · Format | multi: IN_PERSON, ONLINE, HYBRID | R | EV |
| `languages[]` | لغات التكوين · Langues de formation | multi as Expert | R | EV |
| `audience[]` | الجمهور المستهدف · Public visé | multi: STUDENTS, ENTREPRENEURS, EMPLOYEES, MANAGERS, OTHER | O | EV |
| `availability` | التوفر · Disponibilité | enum as Expert | R | EV |

Sample program is an optional upload (`document_type = TRAINING_PROGRAM`).

## 8.6 Investor (hidden until `FEATURE_INVESTOR_FORM=true`)

| Key | Label AR / FR | Type & validation | Req. | Purpose |
|---|---|---|---|---|
| `investor_profile` | صفة المستثمر · Profil | enum INDIVIDUAL, COMPANY, DIASPORA_INDIVIDUAL, OTHER | R | EV |
| `sectors[]` | القطاعات المفضلة · Secteurs préférés | reference multi | R | EV |
| `capacity_range` | قدرة الاستثمار · Capacité d'investissement | enum (DZD equivalent): LT_5M, 5M_20M, 20M_100M, GT_100M, PREFER_NOT_SAY | R | EV |
| `investment_experience` | الخبرة في الاستثمار · Expérience | enum NONE, SOME, EXPERIENCED | R | EV |
| `involvement` | مستوى المشاركة · Implication souhaitée | enum PASSIVE, ADVISORY, ACTIVE | R | EV |
| `objectives` | الأهداف · Objectifs | text ≤ 1500 | R | EV |

## 8.7 Locked fields per form

| Form | Locked fields (besides the common block) |
|---|---|
| Service request | `services[]`, `company_status`, `desired_timeline` |
| Project holder | `project_name`, `project_sector_id`, `project_stage`, `estimated_budget_range`, `self_funding_range`, `support_needed[]` |
| Expert | `specializations[]`, `sectors[]`, `years_experience`, `languages[]`, `engagement_type[]` |
| Trainer | `training_topics`, `formats[]`, `languages[]` |
| Investor | `investor_profile`, `sectors[]`, `capacity_range`, `involvement` |

All other fields of §8.2–8.6 are created as editable custom fields in the initial version.

## 8.8 Document types (reference `document_types`)

`CV`, `BUSINESS_PLAN`, `FEASIBILITY_STUDY`, `TRAINING_PROGRAM`, `PORTFOLIO`, `COMPANY_DOCUMENT`, `SIGNED_CONTRACT`, `OTHER`.

## 8.9 Admin-only fields

`status`, `assigned_admin_id`, `follow_up_at`, notes and contact notes, document source (`APPLICANT_UPLOAD`, `ADMIN_EMAIL`, `ADMIN_WHATSAPP`, `ADMIN_IN_PERSON`, `ADMIN_OTHER`).
