# 12. Page Builder and Form Builder (Phase 1)

Goal: administrators edit website pages and forms without touching code, while security, bilingual quality, data integrity and the legal gates stay under control.

## 12.1 Tool choice

| Need | Options considered | Decision |
|---|---|---|
| Page builder | **Puck** (MIT, React, self-hosted, data saved as JSON in our database), GrapesJS (HTML-based, not React-native), Craft.js (React framework, slower development), Builder.io / Plasmic (hosted SaaS: data leaves Algeria), Payload / Strapi / Directus (full CMS: extra server and admin to run) | **Puck** (`@puckeditor/core`, version pinned at M1; latest at writing: v0.24) |
| Form builder | SurveyJS (Form Library MIT, but the visual **Creator is a paid commercial licence**), Form.io (open core, advanced builder tied to its platform), react-jsonschema-form (Apache 2.0, no visual builder), JSON Forms (MIT, no visual builder), Puck used as a form canvas (no validation model) | **In-house Form Builder** inside the admin portal, rendered with our own components + React Hook Form + zod generated from the form definition |

Why Puck: it is a React component that renders **our own** AUBE DZ components, so Stitch designs and brand rules stay intact; content is a JSON document stored in PostgreSQL in Algeria; MIT licence; no vendor lock-in; editor UI can be translated (Dictionary API). Limits: RTL support is not documented, so an RTL proof of concept is the first task of milestone M8.1 (§12.8).

Why an in-house form builder instead of SurveyJS Creator: forms are tied to our database, legal fields, anti-spam, upload tokens and admin views. A focused builder (field list, properties panel, drag to reorder) is about 2 weeks of work, has no licence cost, full Arabic/RTL control, and cannot break the locked core fields. SurveyJS Creator remains the fallback if a richer builder is needed later (ADR-014).

## 12.2 Page builder — what administrators can do

- Edit existing pages: Home, About, Services, How it works, Join, FAQ, Contact, Privacy notice, Legal notice.
- On any page: edit text, images and buttons; add, edit, remove and reorder sections (blocks, drag and drop).
- Create new simple pages (e.g. an event page, a landing page for a campaign) with a URL slug.
- Each page exists in **Arabic and French as two separate documents** (Arabic edited in RTL canvas, French in LTR). A page can be published only when both languages are complete, unless the admin marks the page "Arabic only" or "French only".
- Workflow: Draft → Preview (private URL) → Publish → (Unpublish). Every publish creates an immutable version; any previous version can be restored as a new draft.
- Only one admin edits a page at a time (soft lock with "being edited by …" and takeover after 30 minutes idle).

## 12.3 Page builder — component library (allow-list)

Only these blocks exist in the editor. There is **no raw HTML, no custom script and no external embed** block.

| Block | Editable props |
|---|---|
| Hero | title, subtitle, primary/secondary CTA (link to page, form or WhatsApp), image, phone-mockup toggle, background (indigo / night / mist) |
| Rich text | headings H2–H4, paragraphs, bold, lists, links (sanitized; internal links or https only) |
| Services grid | which services (from the `services` reference), card style |
| Feature / values cards | 2–4 columns, icon (from a fixed icon set), title, text |
| Process steps | 3–7 steps, title, text |
| Image + text | image, alt text (mandatory), text, side |
| Call to action band | text, button target |
| Form embed | choose a published form (§12.5); renders the real form |
| FAQ accordion | question/answer pairs |
| Contact cards | uses the contact settings (§12.4), not free text |
| Stats band | up to 4 figures with labels (no financial promises) |
| Testimonials | quote, name, role, optional photo (consent required) |
| Spacer / divider | size |
| Columns | 2 or 3 columns containing other blocks (Puck slots) |

Every block uses the AUBE DZ tokens; administrators choose among predefined variants, never free colors or fonts. Header, footer, language switch and WhatsApp button are layout parts, edited through Site settings, not through Puck.

## 12.4 Site settings (admin screen)

Contacts (address AR/FR, phones, WhatsApp, emails, social links), default SEO image, navigation menu (order and labels AR/FR, limited to published pages), footer links, maintenance mode switch. Changes are versioned and audited.

## 12.5 Form builder — model

A form = **locked core fields** + **editable custom fields**, organized in steps.

| Part | Editable by admin | Why |
|---|---|---|
| Common contact block (`docs/08` §8.1), privacy acknowledgement, accuracy declaration, honeypot | Labels/help text only (AR/FR); cannot delete, change type or make optional | Needed by the data model, duplicate detection, contact workflow and legal proof |
| Fields used by filters, dashboard and exports (e.g. services, sector, project stage, specializations) | Labels, help text, option labels, order of options; can add options; cannot delete or change type | Reporting and data integrity |
| Custom fields | Everything (add, remove, reorder, step, required, help text, options, conditions) | Flexibility |
| Upload slots | Label, which document type, required/optional, within global limits (PDF/JPG/PNG, 10 MB, 5 files) | Security limits stay global |

Custom field types: short text, long text, number, email, phone (E.164), date, single choice (radio/dropdown), multiple choice (checkboxes/chips), yes/no, wilaya, country, sector, file upload slot, information paragraph (text only). Each field: stable `key` (generated, immutable), labels AR/FR, help AR/FR, required, min/max/length rules, options with stable codes and AR/FR labels, optional "show if" condition on one earlier field (equals / in list).

Form settings: title and intro AR/FR, steps (title AR/FR), confirmation message AR/FR, visible on Join page (yes/no), order on Join page.

Category settings (separate screen): names and descriptions AR/FR, icon, interview required before acceptance (locked on for EXPERT and INVESTOR).

### Categories and form lifecycle

- **Create a category:** code (immutable), names and descriptions AR/FR, icon. The system creates its form in DRAFT with the locked common block (contact details, privacy acknowledgement, accuracy declaration); the admin adds custom questions and upload slots, previews and publishes.
- **One lifecycle, on the form (D-42):** categories have no status of their own. A category accepts submissions only when `forms.status = PUBLISHED` **and** its publication flag (if any) is on. `visible_on_join` only controls the Join-page listing.
- **Lifecycle of a form:** DRAFT → PUBLISHED (new version on each publish) → DISABLED (hidden from the Join page, API refuses new submissions; can be re-enabled) → ARCHIVED (also hidden from the builder list; read-only; can be restored to DISABLED).
- Disabling or archiving never changes, hides or deletes existing submissions; they stay in the list, filters and exports.
- Built-in categories (SERVICE_REQUEST, PROJECT_HOLDER, EXPERT, TRAINER, INVESTOR) cannot be deleted. A custom category can be deleted only while its form has **never been published**; after the first publish it can only be archived (D-55).
- The Join page shows four cards at launch. INVESTOR is a fifth built-in category: it exists in the admin builder (marked "Hidden — legal validation pending") but never appears publicly while its flag is off.
- Custom categories have no typed reporting fields: they are filtered by category, status, date and search text; their answers appear in the detail page and in the Excel export.

## 12.6 Form builder — versioning and data integrity

1. Forms have Draft and Published versions. Publishing freezes a **form version** (`form_versions`, immutable JSON definition + generated zod schema hash).
2. Each submission stores `form_version_id`; the admin detail page renders answers with the labels of that version, so old submissions stay readable after edits.
3. A custom field that already has answers cannot be deleted: it is **retired** (hidden from new submissions, still shown on old ones). Changing a field's type creates a new field.
4. Option codes are immutable; labels can change.
5. The server validates every submission against the exact published version referenced; a submission on an outdated version (form changed during filling) is accepted if that version was published less than 24 hours ago, otherwise the user is asked to reload.
6. Core and reporting fields stay in typed columns (`technical/02`); custom answers go to `submission_custom_answers` (JSONB keyed by field key, with the form version).
7. Excel export includes custom fields of the selected form version(s).

## 12.7 Legal and security gates

- The INVESTOR form can be edited but **cannot be published or shown** while `FEATURE_INVESTOR_FORM=false` (server-enforced).
- Page content must not show prices while `FEATURE_SHOW_PRICES=false`: the Services grid hides prices; a warning is shown if rich text contains "DA"/"دج" followed by digits.
- Rich text and all text props are sanitized server-side (allow-list of tags and attributes); links limited to internal paths, `https:`, `mailto:`, `tel:` and `https://wa.me/`.
- Images uploaded to a separate **public media** bucket after validation (JPG/PNG/WebP ≤ 5 MB), re-encoded, metadata stripped, resized to standard widths; alt text required.
- Every save, publish, unpublish, restore and settings change is audited with before/after version IDs.
- Both administrators can edit and publish (D-05).

## 12.8 Rendering and performance

- **Publishing (D-43, D-54):** one authoritative pointer = the symlink `public_site/current` → `public_site/releases/<release_no>/`. Steps: (1) validate content; (2) create the immutable page version and a `site_releases` row (BUILDING); (3) the worker renders a **complete** release directory (all live pages + the changed page, AR and FR, sitemap) — unchanged pages are hard-linked from the previous release, so this is fast; (4) checks every file (exists, non-empty, title present, both languages) and writes `manifest.json`; (5) atomically replaces the symlink (`ln -s` to a temp name + `rename`), which is the moment visitors see the change; (6) marks the release ACTIVE and updates `pages.published_version_id` from the manifest. If the server stops between (5) and (6), the reconciliation job reads `current/manifest.json` and fixes the database. A failed render never touches `current`. The last 5 releases are kept for one-click rollback (= switch the symlink back).
- **Site-wide releases:** Site-settings changes (menu, footer, contacts), privacy-notice changes and deployments produce a full site release through the same steps; the admin sees one status "Publishing site… / Live / Failed — Retry".
- Published pages are rendered to static HTML by the worker at publish time (Puck `<Render>` + our components, server-side), per language, and written to the `public_site` volume served by Nginx. SEO and speed stay as with build-time prerendering.
- **Forms load live (D-58):** the form island fetches the current published definition from `GET /public/forms/{categoryCode}` (cached 60 s, response carries `formVersionId`), so publishing a form never requires republishing pages. The Form embed block stores only the category code. If the form changes while someone is filling it, the 24-hour rule of §12.6 applies and the applicant sees "This form was updated — please review the new questions".
- A full re-render runs after a deployment (component code changed) and after Site settings changes.
- RTL and CSP proof of concept (milestone M8.1, before any page-builder work): Puck editor canvas with `dir="rtl"` and Arabic content for every block; acceptance = no layout break, correct drag-and-drop, correct text input. If the editor sidebar has RTL issues, the editor UI stays LTR (in French) while the canvas is RTL. The same test checks the editor works under the admin CSP (`docs/06` NFR-S9); if Puck needs inline styles, only `style-src 'unsafe-inline'` is relaxed on the admin editor route, never `script-src`.

## 12.9 Out of scope (Phase 1)

Multi-step page approval workflow, scheduled publishing, A/B tests, custom CSS, third-party embeds (maps use a static image with a link), page-level permissions, payments in forms, AI content generation.
