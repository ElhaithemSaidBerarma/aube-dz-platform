# Google Stitch — AUBE DZ UI/UX Master Prompt (v2.4)

How to use: (1) paste the MASTER PROMPT once to create the design system; (2) generate each screen with its prompt below, always adding "use the existing AUBE DZ design system"; (3) generate Arabic first, then ask for the French version of the same screen; (4) tick `prompts/03-stitch-screen-checklist.md`. Upload the official logo (`assets/brand/logo_fr_flat.svg`, and `logo_fr_neg.svg` for dark backgrounds) and a screenshot of `assets/design-system/AubeDZ_Design-System.html` to Stitch before starting.

---

## MASTER PROMPT

Design a responsive web platform for **AUBE DZ** (AUBE DZ INVEST PRO), an Algerian company based in Hussein Dey, Algiers, that helps people create and grow companies: domiciliation, company creation, administrative advice, orientation toward opportunities, strategic project studies, and lawyer/notary services through partners. Its mission is "من مستهلك إلى منتج" (from consumer to producer). Audience: people of all ages in Algeria and the Algerian diaspora, mainly in France.

The first release has two interfaces:
1. A **public website** where visitors discover AUBE DZ and submit a form. Visitors never create an account.
2. A **private admin portal** used by two AUBE DZ staff members to review submissions and to edit the website pages and forms themselves (visual page builder and form builder).

### Brand (mandatory — do not invent another identity)
- Logo: use the uploaded AUBE DZ logo (French version) on every page, including Arabic pages. Never redraw it.
- Colors: Indigo #2E2A7A (primary: headings, primary buttons, admin sidebar); Turquoise #00B894 (accent: CTAs, icons, highlights); Turquoise text #007A63 (turquoise text on light backgrounds); Light turquoise #6FDCC9 (backgrounds only, never text); Night #1B1846 (dark sections, footer); Mist #F4F5FA (page background); Line #DDDCEA (borders); Slate #5B5C77 (secondary text); Lilac #8E8BB8 (secondary text on dark); White cards.
- Status colors only for badges: indigo (new), indigo light (under review), amber (contacted), green (accepted), red (rejected), turquoise (completed), grey (withdrawn).
- Typography: Arabic **Tajawal**, French **Montserrat**. Headings 800, labels/buttons 700, body 500 minimum. Never light weights. Do not use Inter or IBM Plex.
- Signature style: bold stacked headlines, small tilted label chips (inspired by a 57° angle), turquoise accents on indigo/night backgrounds, a phone mockup in the hero. Clean, credible, institutional yet modern. Radius 8–14 px, soft shadows, 4 px spacing grid.
- Photos: realistic Algerian entrepreneurs and an office in Algiers; no AI-looking people.

### Languages
- **Arabic is the default language (RTL)**; French is the second language (LTR) with a visible AR | FR switch.
- Use real Arabic and French text, never lorem ipsum. Western digits 0–9 in both languages. Dates DD/MM/YYYY. All names, references, emails and phone numbers shown are fictitious examples.
- Check every screen for mixed-direction content: phone numbers and emails inside Arabic forms, references like AUBE-2026-XXXXXX, dates, file names, French company names inside Arabic sentences, international addresses.
- Mirror layouts for RTL correctly; keep logos, phone numbers, emails and media controls left-to-right; arrows that mean "next" point left in Arabic.

### Content rules
- Never promise financing, guaranteed returns or guaranteed success.
- No investor or funding wording on public pages (the Investor form is hidden at launch).
- No prices on public pages.
- Legal and accounting advice is provided through partner lawyers and notaries — say so.

### Public website pages
Home · About · Services · How it works · Join (choose a form) · Service request form · Project holder form · Expert form · Trainer form · Confirmation · FAQ · Contact · Privacy notice · Legal notice · 404 · Maintenance.

Header: logo, menu (Home, Services, How it works, About, Contact), AR | FR switch, "انضم إلينا / Rejoignez-nous" button. Floating WhatsApp button on every page. Footer (night background): logo, short mission, contacts — Rue Mohamed Hamlet N°08, Étage 02, Hussein Dey, Alger · WhatsApp +213 654 88 00 40 · France +33 6 62 36 69 14 · contact@aube-dz.com · Instagram/TikTok @aubedz.officiel — links to Privacy and Legal notice.

### Forms (all)
Multi-step with a progress stepper, required/optional markers, helper text, inline validation, review step before submit, privacy checkbox (not pre-ticked) and accuracy declaration. Contact step supports applicants abroad: country of residence (default Algeria), wilaya only if Algeria, city, phone with country code selector (+213 default, +33 etc.), optional WhatsApp number, preferred language (AR/FR), preferred channel (phone / WhatsApp / email). Optional file upload: PDF, JPG, PNG, max 10 MB per file, max 5 files, with progress bar, remove button, and error per file. Show: submit loading state, network error with "try again" (data kept), success redirect.

### Admin portal
Desktop-first, responsive down to tablet. Indigo sidebar with logo: Dashboard, Submissions, Export, Website (Pages, Media, Site settings), Forms, Audit log; top bar with search, AR | FR switch, admin name and logout. Breadcrumbs, tables with filters and pagination, status badges, tabs, modals for confirmations. Clearly mark internal content with a label "داخلي — فريق AUBE DZ فقط / Interne — équipe AUBE DZ uniquement".

### Output expectations
One coherent design system (tokens, buttons, inputs, phone input, selects, checkboxes, file upload, stepper, badges, tables, tabs, modals, toasts, empty/loading/error states), then screens built from it. Desktop and mobile variants for public screens; desktop and tablet for admin. Implementation-friendly, consistent spacing and components.

---

## SCREEN PROMPTS (stable IDs match `prompts/03`)

**DS-01 Design system.** Create the AUBE DZ component library and token sheet from the master prompt: colors, typography scale (12/14/16/20/25/31/39/49 px), spacing, radii, shadows, all components with default/hover/focus/disabled/error states, in Arabic RTL and French LTR.

**PUB-01 Home.** Hero: title "مؤسستك في الجزائر، بلا تأخير وبلا تعقيد" (FR: "Votre entreprise en Algérie. Sans délai. Sans complication."), subtitle "من الفكرة إلى مشروع ناجح: نرافقك خطوة بخطوة", CTA "انضم إلينا", secondary "اكتشف خدماتنا", phone mockup. Then: promise band "محاور واحد، وملف متابَع من الألف إلى الياء"; six service cards; who can join (project holder, expert, trainer, client); 5-step process (send request → study → exchange → agreement → launch); values (Clarté, Engagement, Proximité, Exigence, Utilité nationale); partners note (lawyers/notaries); diaspora band "من الجزائر أو من الخارج" ; FAQ; contact CTA; footer. Desktop and mobile.

**PUB-02 About.** Mission, taglines « De l'idée au projet réussi » and « Ancrés en Algérie, ouverts sur le monde », values, team (General Manager, Marketing Manager), office in Hussein Dey with map placeholder.

**PUB-03 Services.** Six cards (Domiciliation, Company creation, Administrative advice, Orientation toward opportunities, Strategic study, Lawyer & notary via partners), each with description, what is included, "Request this service" button. No prices.

**PUB-04 How it works.** Visual timeline of the 5 steps with what the client provides and what AUBE DZ does at each step, typical delays shown as "to be confirmed with the team".

**PUB-05 Join.** Four cards: Service request (client), Project holder, Expert, Trainer — who it is for, what you will need (documents, ~time), "Continue".

**PUB-06 Service request form.** Steps: Contact → Services (multi-select chips) and situation (company not created / in creation / existing) → Description and timeline → Documents (optional) → Review & submit.

**PUB-07 Project holder form.** Steps: Contact → Project (name, sector, location, stage) → Market and product → Team → Budget ranges and support needed → Documents (optional business plan) → Review & submit.

**PUB-08 Expert form.** Steps: Contact → Specializations and sectors → Experience and qualifications → Languages, engagement type, availability, remote → CV (optional) → Review & submit.

**PUB-09 Trainer form.** Steps: Contact → Training topics and audience → Experience and qualifications → Formats and languages → Availability → Program (optional) → Review & submit.

**PUB-10 Confirmation.** Success icon, "تم استلام طلبك", reference AUBE-2026-7K3QZP in a copyable box, "احتفظ بهذا الرقم", what happens next (the team contacts you by your preferred channel), WhatsApp button, back to home. No other personal data.

**PUB-11 Submission error.** Network/server error state with retry, data kept; file-level upload errors.

**PUB-12 Contact.** Contact cards (WhatsApp, phones Algeria/France, emails, address, Instagram/TikTok), map placeholder, office hours placeholder.

**PUB-13 FAQ, Privacy notice, Legal notice.** Readable long-text layouts with table of contents, version and date of the privacy notice.

**PUB-14 404 and Maintenance.** Friendly, branded, bilingual.

**ADM-01 Login (Keycloak theme).** Branded login card (logo, indigo/turquoise, AR/FR switch), username/password, then TOTP code screen, TOTP enrolment screen with QR code, forgot password, account temporarily locked message. Simple layout that can be applied as CSS on Keycloak's default theme.

**ADM-02 Dashboard.** Exactly these KPI cards: total submissions, new, under review, contacted, accepted, rejected, completed, follow-ups due/overdue; period selector (all time / last 30 days); one bar chart of open submissions by category; table of the 10 most recent submissions; list of the 10 latest activities.

**ADM-03 Submissions list.** Table: reference, category, name, country/wilaya, service or sector, status badge, assigned admin, submitted date, follow-up date, duplicate icon. Filters: category, status, submission date range, service, country, wilaya, sector, assigned admin, "Show closed" toggle; search box (name, reference, project name, email, phone). Pagination, row click to detail, "Export" button. Empty, loading, error states.

**ADM-04 Submission detail.** Header: reference, category, status badge, assigned admin selector, follow-up date, actions "Change status" (only allowed transitions). Duplicate warning banner when another submission has the same email/phone. Possible-duplicates panel (match reasons, "Link to this person" / "Not the same person"). Tabs: Overview (key facts), Form data (grouped as the form steps, labels of the form version used), Documents (list with scan status badge — scanning, clean, infected, scan failed + Retry — source, view/download, "Add document received"), Notes & contacts (one timeline of internal notes and contact notes — call, WhatsApp, email, meeting, video — with versions, "Add note" and "Add contact note"; label "Internal — never visible to the applicant"), History (timeline of status changes with reason and admin, and actions). No interview or contract tabs: those activities are offline in Phase 1; on ACCEPTED show a small hint "Accepted ≠ contract signed".

**ADM-05 Status change modal.** Select allowed target status (New, Under review, Contacted, Accepted, Rejected, Completed, Withdrawn — only allowed ones shown), mandatory reason for rejected/withdrawn/reopen, optional note, confirm. When accepting an Expert (or Investor): mandatory checkbox "تمت المقابلة / Entretien effectué" with the interview date, labelled as administrative evidence ("the interview itself is held offline"), plus an optional link "Add a contact note"; the Confirm button stays disabled until both are filled; error state if the server refuses.

**ADM-06 Add note / Add contact note / Add document modals.** Note: text. Contact note: date-time, channel (phone, WhatsApp, email, meeting, video, other), direction, summary, optional follow-up date. Document: type (incl. Signed contract), source (email, WhatsApp, in person, other), file.

**ADM-07 Document viewer.** Side panel or modal previewing PDF/images with download button and "access is logged" note; blocked state for "scan in progress" and "infected file".

**ADM-08 Export.** Modal: current filters summary, column checklist, row count, "Download Excel", note that the export is logged.

**ADM-09 Audit log.** Read-only table: date-time, admin, action, entity (link), details drawer showing before/after; filters by admin, action, date.

**ADM-10 Admin states.** Session expired, no access (403), not found, server error, offline.

**ADM-11 Duplicates.** Panel and modals: compare two person records side by side, "Link", "Not the same person", and "Undo link" with reason.

**ADM-12 Anonymization confirmation.** Two variants (this submission / this person and all submissions); red warning "irreversible"; type the reference or name to confirm; legal retention warning when a signed-contract document exists; failure state "Anonymization failed — nothing was changed, retry".

**ADM-13 Confirmations.** Reopen submission (reason).

**ADM-14 Export and audit states.** Export in progress / ready; empty audit log; "Failed jobs" list (email not sent, scan failed, page render failed) with Retry.

**ADM-15 Admin profile and states.** Current admin profile (name, last login, "Manage password and TOTP" link to Keycloak); "Permission denied" state for a refused action; failed email badge on a submission.

**CMS-01 Pages list.** Table of pages (system pages with a lock icon, custom pages), languages (AR+FR / AR only / FR only), status, last published by/at, "New page".

**CMS-02 Page editor (Puck).** Full-screen editor: left = block library (Hero, Rich text, Services grid, Values cards, Process steps, Image + text, CTA band, Form embed, FAQ, Contact cards, Stats, Testimonials, Columns, Spacer) with AUBE DZ icons; centre = live canvas showing the real page in Arabic RTL (tab "العربية") or French LTR (tab "Français"), desktop/mobile toggle; right = properties of the selected block (only predefined variants, no color pickers); top bar = page name, save state, "Preview", "Publish", versions, lock banner "being edited by Omar".

**CMS-03 Versions and publish states.** Side panel listing versions with date, admin and render status (Publishing… / Live / Failed), "Restore as draft"; failed-publish banner "The live page was not changed — Retry"; site-wide release status in the top bar when settings change ("Publishing site… / Live / Failed — Retry").

**CMS-04 Media library.** Grid of images, upload zone (JPG/PNG/WebP ≤ 5 MB), mandatory alt text AR/FR, "used on" list, delete blocked when used.

**CMS-05 Site settings.** Contacts (address AR/FR, phones, WhatsApp, emails, social), menu order and labels, footer links, SEO image, maintenance mode switch with confirmation.

**FB-01 Categories & forms list.** Cards per category (Service request, Project holder, Expert, Trainer, Investor with "Blocked until legal validation" badge, plus custom categories), form status badge Draft / Published / Disabled / Archived (categories have no separate status), published version, visible on Join toggle, menu (Edit form, Disable, Archive, Delete for empty custom categories), "+ New category" button, filter to show archived.

**FB-02 Form builder.** Left = steps; centre = fields of the step with drag handles, lock badge on locked fields, "retired" style for retired fields, "+ Add field" menu (short text, long text, number, email, phone, date, single choice, multiple choice, yes/no, wilaya, country, sector, file slot, information text); right = properties (label AR/FR, help AR/FR, required, limits, options with AR/FR labels, "show if" condition). Top bar: Save draft, Preview, Publish.

**FB-03 Form preview and publish.** Preview in AR/FR and desktop/mobile; publish modal summarizing changes (added, retired, relabelled fields).

**FB-04 Form settings and Category settings.** Two separate panels. Form settings: title/intro AR/FR, steps titles, confirmation message AR/FR, Join visibility and order. Category settings: names/descriptions AR/FR, icon, "Interview required before acceptance" switch (locked on for Expert and Investor). Investor appears in the admin list with a "Hidden — legal validation pending" badge, never as a public Join card.

**FB-05 New category and lifecycle.** Modal: code (auto from name, editable once), names AR/FR, description AR/FR, icon picker (fixed set). Confirmation modals for Disable ("stops new applications; existing ones are kept"), Archive and Delete (only for a category never published; otherwise a blocked state "This category was published — archive it instead").

**EML-01 Email templates.** Branded AR and FR emails: "Submission received" with reference; "New submission" internal notification without personal data.

**P2-xx Future concepts (Phase 2, mark "Phase 2 — Future module", never in Phase 1 navigation).** Investor dashboard, project holder dashboard, expert assignments and evaluation form with confidentiality acceptance, trainer dashboard, project dossier, investment opportunity detail, express interest, expense submission, AUBE DZ expense verification, investor expense review, financial report. Show clearly that AUBE DZ verification happens before investor review.
