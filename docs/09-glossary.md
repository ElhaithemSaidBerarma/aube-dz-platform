# 9. Glossary

One term = one meaning in code, UI and documents. Code names are English.

| Code / English | Arabic | French | Definition |
|---|---|---|---|
| Submission | طلب | Demande | One form sent by a visitor; identified by a reference |
| Reference | رقم الطلب | Référence | `AUBE-YYYY-XXXXXX`, given to the applicant |
| Applicant | المترشح / صاحب الطلب | Demandeur | Person who sent a submission |
| Person | شخص | Personne | Stable record of a human, reused across submissions |
| Organization | مؤسسة | Entreprise / organisme | Company represented by a person |
| Built-in category | فئة أساسية | Catégorie intégrée | SERVICE_REQUEST, PROJECT_HOLDER, EXPERT, TRAINER, INVESTOR (admins can add more) |
| Service request | طلب خدمة | Demande de service | Request for one of the six current services |
| Project holder | حامل مشروع | Porteur de projet | Person or company presenting a project |
| Expert | خبير | Expert | Professional who can evaluate projects or advise |
| Trainer | مكوّن | Formateur | Professional delivering training |
| Investor | مستثمر | Investisseur | Person or organization seeking investment opportunities (Phase 2) |
| Client | زبون | Client | Person or company buying an AUBE-DZ service |
| Administrator | المسؤول | Administrateur | AUBE-DZ staff member with portal access |
| Status | الحالة | Statut | Position in the review process (`docs/03` §3.3) |
| Internal note | ملاحظة داخلية | Note interne | Comment visible to AUBE-DZ staff only |
| Contact note | ملاحظة اتصال | Note de contact | Internal note recording a call, WhatsApp message, email, meeting or interview held offline |
| Category | فئة | Catégorie | Type of application with its own form (built-in or created by an admin) |
| Interview | مقابلة | Entretien | Meeting with the applicant before a decision — offline in Phase 1 |
| Service model | نموذج الخدمة | Modèle de service | Type of long-term engagement (`docs/01` §1.4) |
| Investment readiness | جاهزية المشروع للاستثمار | Maturité pour l'investissement | Phase 2 decision on a project, separate from applicant acceptance |
| Domiciliation | توطين | Domiciliation | Providing a legal business address |
| Audit log | سجل التدقيق | Journal d'audit | Append-only history of actions |
| Anonymization | إخفاء الهوية | Anonymisation | Irreversible removal of personal data |
| Feature flag | مفتاح تفعيل | Option d'activation | Configuration switch (e.g. `FEATURE_INVESTOR_FORM`) |
| Wilaya | ولاية | Wilaya | Algerian province (reference list, may change) |
| Page builder | محرر الصفحات | Éditeur de pages | Puck-based editor for website pages |
| Block | كتلة | Bloc | Allow-listed page component (Hero, FAQ…) |
| Form builder | محرر الاستمارات | Éditeur de formulaires | Admin tool to edit forms without code |
| Form version | نسخة الاستمارة | Version du formulaire | Immutable published definition of a form |
| Locked field | حقل مقفل | Champ verrouillé | Field whose key/type/required rule cannot change |
| Custom field | حقل إضافي | Champ personnalisé | Field added by admins in the form builder |
| Contract record | سجل العقد | Suivi de contrat | Phase 2: one contract (type + status) attached to a submission |
| Possible duplicate | تكرار محتمل | Doublon possible | Record that may be the same person/company; linked only by an admin |
| Scan status | حالة الفحص | Statut d'analyse | PENDING_SCAN, CLEAN, INFECTED, SCAN_ERROR |
