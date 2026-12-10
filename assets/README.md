# Official AUBE DZ assets

Copied from the AUBE-DZ project files. Use these files as they are; never redraw the logo or substitute fonts.

| Path | Content |
|---|---|
| `brand/logo_fr_flat.svg` | Official logo, French version (use on all pages, Arabic included) |
| `brand/logo_fr_neg.svg` | Same, negative version for dark backgrounds (night/indigo) |
| `brand/logo_ar_flat.svg`, `brand/logo_ar_neg.svg` | Arabic versions (kept for reference; not used on the platform per brand rule) |
| `fonts/tajawal/` | Tajawal Medium (500), Bold (700), ExtraBold (800) — Arabic |
| `fonts/montserrat/Montserrat[wght].ttf` | Montserrat variable font — French |
| `design-system/tokens.css` | Design tokens v1.0 (colors, spacing, radii, shadows) |
| `design-system/AubeDZ_Design-System.html` | Visual design-system reference |

Notes:
- **Build rule (D-47):** the TTF files here are sources. The build converts them to WOFF2 (Tajawal 500/700/800, Montserrat variable 500–800 only) into `packages/ui/fonts/`; production serves only these WOFF2 files from our domain; CI fails on any external font request. The design-system HTML loads the TTF directly only because it is a local reference page. Both fonts are under the SIL Open Font License.
- Since v2.3, `tokens.css` and the design-system HTML use only the self-hosted Tajawal and Montserrat files of this folder (no Google Fonts, no Inter/IBM Plex), weight 500 minimum (`docs/11` §11.4).
- Favicon: crop the symbol with SVG viewBox `253.5 134 46 32.5` from `logo_fr_flat.svg`.
- Upload `logo_fr_flat.svg` to Google Stitch before generating screens.
