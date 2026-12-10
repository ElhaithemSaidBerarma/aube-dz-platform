# Stitch Screen Checklist (v2)

Each screen is generated in Arabic (RTL) first, then French (LTR). Public screens: desktop + mobile. Admin screens: desktop + tablet. IDs are reused as React route/component names.

## Design system
- [ ] DS-01 Tokens and components (AR + FR)

## Public website
- [ ] PUB-01 Home
- [ ] PUB-02 About
- [ ] PUB-03 Services
- [ ] PUB-04 How it works
- [ ] PUB-05 Join (4 cards)
- [ ] PUB-06 Service request form (all steps + review)
- [ ] PUB-07 Project holder form (all steps + review)
- [ ] PUB-08 Expert form (all steps + review)
- [ ] PUB-09 Trainer form (all steps + review)
- [ ] PUB-10 Confirmation with reference
- [ ] PUB-11 Submission / upload error states (upload interrupted with retry, submission retry keeps data, files still scanning message)
- [ ] PUB-12 Contact
- [ ] PUB-13 FAQ, Privacy notice, Legal notice
- [ ] PUB-14 404 and Maintenance
- [ ] Investor form (built later from PUB-07 pattern, hidden at launch)

## Admin portal
- [ ] ADM-01 Login, TOTP code, TOTP enrolment, forgot password, locked (Keycloak theme)
- [ ] ADM-02 Dashboard
- [ ] ADM-03 Submissions list (+ empty, loading, error)
- [ ] ADM-04 Submission detail (5 tabs: Overview, Form data, Documents, Notes & contacts, History)
- [ ] ADM-05 Status change modal (+ "Interview held" checkbox and date for Expert/Investor)
- [ ] ADM-06 Add note / contact note / document modals
- [ ] ADM-07 Document viewer (+ scan pending, infected, scan failed with Retry)
- [ ] ADM-08 Export modal
- [ ] ADM-09 Audit log
- [ ] ADM-10 Session expired, 403, 404, 500, offline
- [ ] ADM-11 Possible duplicates panel + link / keep separate / unlink modals
- [ ] ADM-12 Anonymization confirmation (submission and person, irreversible) + failed state
- [ ] ADM-13 Reopen confirmation (reason required)
- [ ] ADM-14 Large export in progress / ready state; empty audit log; failed jobs list with Retry
- [ ] ADM-15 Admin profile, permission denied, failed email badge

## Page builder and form builder (admin)
- [ ] CMS-01 Pages list (system and custom pages, status, languages, last published)
- [ ] CMS-02 Puck editor shell with AUBE DZ blocks: Arabic RTL canvas and French LTR canvas, block library, properties panel, AR/FR tabs, save/preview/publish
- [ ] CMS-03 Page versions and restore; render status (publishing / live / failed + Retry); lock banner "being edited by…"
- [ ] CMS-04 Media library (upload, alt texts AR/FR, usage)
- [ ] CMS-05 Site settings (contacts, menu, footer, maintenance mode)
- [ ] FB-01 Categories & forms list (built-in and custom, status Draft/Published/Disabled/Archived, visible on Join, "New category")
- [ ] FB-02 Form builder: steps column, field list with drag handles, locked-field badges, properties panel (labels AR/FR, help, required, rules, options, condition), add-field menu
- [ ] FB-03 Form preview (AR/FR, desktop/mobile) and publish confirmation with change summary
- [ ] FB-04 Form settings and Category settings (separate panels; interview switch under Category; Investor hidden badge)
- [ ] FB-05 New category modal and disable / archive / delete confirmations + "already published, archive instead" state
- [ ] FB-06 Applicant notice "This form was updated" (public form)
- [ ] CMS-06 Site-wide publish status (publishing / live / failed + Retry)

## Emails
- [ ] EML-01 Submission received (AR, FR), internal new-submission notice

## Phase 2 concepts (separate Stitch project page)
- [ ] P2 Investor dashboard · Project holder dashboard · Expert assignments + evaluation · Trainer dashboard · Project dossier · Opportunity detail · Express interest · Expense submission · AUBE DZ verification · Investor review · Financial report

## Consistency checks
- [ ] Official logo (French version) everywhere; no placeholder
- [ ] Only brand colors + status colors; light turquoise never used for text
- [ ] Tajawal (AR) and Montserrat (FR), no light weights
- [ ] Real AR/FR text, Western digits, correct RTL mirroring
- [ ] Mixed-direction content checked on every screen: phone numbers, emails, references, dates, file names, French company names inside Arabic, international addresses
- [ ] All names, references, emails and phone numbers in mockups are fictitious
- [ ] Same form controls, buttons, badges, tables everywhere
- [ ] Internal content labelled "Interne — équipe AUBE DZ uniquement"
- [ ] No prices, no investor/funding wording, no guarantees on public screens
- [ ] WCAG AA contrast, visible focus, labels on every field
