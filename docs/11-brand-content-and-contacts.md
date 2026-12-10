# 11. Brand, Website Content and Contacts

Source: AUBE DZ Brand Guidelines v2.0 and design tokens. The official files are included in this package under `assets/` (logo SVGs, Tajawal and Montserrat fonts, `tokens.css`). This file overrides any generic color or font suggestion elsewhere, including the body fonts listed in `tokens.css`.

## 11.1 Identity

| Item | Value |
|---|---|
| Legal name | AUBE DZ INVEST PRO (SARL, Algeria, registered July 2026) |
| Brand name | AUBE DZ |
| Mission | من مستهلك إلى منتج — Du consommateur au producteur |
| Taglines | « De l'idée au projet réussi » · « Ancrés en Algérie, ouverts sur le monde » |
| Launch headline | مؤسستك في الجزائر، بلا تأخير وبلا تعقيد — Votre entreprise en Algérie. Sans délai. Sans complication. |
| Promise | محاور واحد، وملف متابَع من الألف إلى الياء — Un seul interlocuteur, un dossier suivi de A à Z. |
| Values | Clarté, Engagement, Proximité, Exigence, Utilité nationale |

## 11.2 Logo

- Logo "A" built from three pieces: indigo bar, turquoise bar, centre arrow, following the 57° rule.
- Use the **French logo** (`assets/brand/logo_fr_flat.svg`, negative version `logo_fr_neg.svg` on dark backgrounds) on all pages, Arabic pages included.
- Symbol only (favicon, app icon): SVG viewBox `253.5 134 46 32.5`.
- Never redraw, recolor or stretch the logo. Minimum height 32 px on screen.

## 11.3 Colors (design tokens)

| Token | Hex | Use |
|---|---|---|
| `indigo` | #2E2A7A | Primary: headings, logo, primary buttons, sidebar |
| `turquoise` | #00B894 | Accent: CTAs, icons, highlights |
| `turquoise-text` | #007A63 | Turquoise text on light backgrounds (contrast) |
| `turquoise-light` | #6FDCC9 | Backgrounds only, never text |
| `night` | #1B1846 | Dark backgrounds, footer |
| `mist` | #F4F5FA | Page background |
| `line` | #DDDCEA | Borders, separators |
| `lilac` | #8E8BB8 | Secondary text on dark backgrounds |
| `slate` | #5B5C77 | Secondary text on light backgrounds |
| `white` | #FFFFFF | Cards |

Status colors (UI only, distinct from brand turquoise): success #1E8E5A, warning #B7791F, danger #C53030, neutral #6B7280. All text/background pairs must reach WCAG AA (4.5:1).

## 11.4 Typography

| Use | Arabic | French |
|---|---|---|
| Headings, buttons, labels | Tajawal 800/700 | Montserrat 800/700 |
| Body text | Tajawal 500 minimum | Montserrat 500 minimum |

AUBE-DZ rule: text is always bold or medium-bold; never light weights; Inter and IBM Plex are not used. Fonts are self-hosted (woff2) in the frontend; no Google Fonts call at runtime. Scale ratio 1.25 (12, 14, 16, 20, 25, 31, 39, 49 px); base spacing 4 px; radii 4/8/14 px and pill; shadows from tokens.

## 11.5 Visual style

Clean institutional style with the brand's signature elements: bold stacked headlines, tilted "chips" (labels rotated using the 57° motif sparingly), turquoise accents on indigo/night backgrounds, phone mockup on the hero. Photos: real Algerian entrepreneurs and the Algiers office (own photos; no stock photos in production, no AI-looking images). No guarantees, returns or financing promises.

## 11.6 Bilingual rules

- Arabic first: Arabic is the default language and appears first wherever both languages are shown together (Arabic large, French smaller underneath).
- Separate pages per language for the website (`/ar`, `/fr`), with a visible switch.
- French terms inside Arabic text (company names, emails) must render correctly in RTL.
- Tone: clear, warm, professional; Arabic in modern standard Arabic with simple wording.

## 11.7 Contacts (website footer and Contact page)

| Item | Value |
|---|---|
| Address | Rue Mohamed Hamlet N°08, Étage 02, Hussein Dey, Alger (Arabic street spelling to be confirmed: شارع محمد حملت) |
| WhatsApp / phone (Algeria) | +213 654 88 00 40 |
| Phone (France) | +33 6 62 36 69 14 |
| Email | contact@aube-dz.com (main) · aubedzinvestpro002@gmail.com (backup) |
| Instagram / TikTok | @aubedz.officiel |
| Link page | linktr.ee/aubedz.officiel |
| Website domain | aube-dz.com |

## 11.8 Website copy skeleton (AR / FR)

| Block | Arabic | French |
|---|---|---|
| Hero title | مؤسستك في الجزائر، بلا تأخير وبلا تعقيد | Votre entreprise en Algérie. Sans délai. Sans complication. |
| Hero subtitle | من الفكرة إلى مشروع ناجح: نرافقك خطوة بخطوة | De l'idée au projet réussi : nous vous accompagnons pas à pas |
| Primary CTA | انضم إلينا | Rejoignez-nous |
| Secondary CTA | اكتشف خدماتنا | Découvrir nos services |
| Promise | محاور واحد، وملف متابَع من الألف إلى الياء | Un seul interlocuteur, un dossier suivi de A à Z |
| Who can join | حامل مشروع · خبير · مكوّن · زبون | Porteur de projet · Expert · Formateur · Client |
| How it works | أرسل طلبك ← ندرسه ← نتواصل معك ← نتفق ← نبدأ العمل | Envoyez votre demande → Étude → Échange → Accord → Lancement |
| Legal partners note | الاستشارة القانونية والمحاسبية عبر محامين وموثقين شركاء | Conseil juridique et comptable via nos avocats et notaires partenaires |
| Confirmation | تم استلام طلبك. رقم طلبك: AUBE-2026-XXXXXX | Votre demande a bien été reçue. Votre référence : AUBE-2026-XXXXXX |

This copy is the initial content of the pages; after go-live it is edited with the page builder (`docs/12`). Contacts are edited once in Site settings and reused by every page. Final copy is validated by the Marketing Manager before go-live.
