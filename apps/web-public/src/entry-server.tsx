import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { PageContent, RichTextView, SiteContext, FormEmbed, t, pageHref, whatsappHref, type Lang, type PuckData, type SiteData } from '@aube/blocks';
import { LOGO, LOGO_NEG, Shell } from './layout';

/** Input built by the worker (apps/api/src/cms/release.service.ts). */
export interface RenderInput {
  kind: 'page' | 'apply' | '404' | 'maintenance' | 'preview';
  lang: Lang;
  path: string;
  page?: { slug: string; doc: { data: PuckData; seoTitle: string; seoDescription: string } };
  category?: { code: string; nameAr: string; nameFr: string; descriptionAr: string; descriptionFr: string; icon: string };
  site: SiteData & { privacyNotice?: { version: number; content: string; publishedAt: string } | null };
  alternates: Partial<Record<Lang, string>>;
  publicUrl: string;
}

let assets: { js: string; css: string[] } | null = null;
function clientAssets() {
  if (!assets) {
    const manifest = JSON.parse(readFileSync(new URL('../client/.vite/manifest.json', import.meta.url), 'utf8')) as Record<string, { file: string; css?: string[]; isEntry?: boolean }>;
    const entry = Object.values(manifest).find((m) => m.isEntry)!;
    assets = { js: '/' + entry.file, css: (entry.css ?? []).map((c) => '/' + c) };
  }
  return assets;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function Body({ input }: { input: RenderInput }) {
  const { site, lang } = input;
  switch (input.kind) {
    case 'page':
    case 'preview': {
      const p = input.page!;
      return (
        <>
          <PageContent data={p.doc.data} />
          {p.slug === 'privacy' && site.privacyNotice && (
            <section className="bg-white pb-16">
              <div className="adz-container max-w-3xl">
                <RichTextView source={site.privacyNotice.content} />
                <p className="mt-6 text-xs text-slate">
                  {t(lang, 'النسخة', 'Version')} <span className="ltr">{site.privacyNotice.version}</span>
                </p>
              </div>
            </section>
          )}
        </>
      );
    }
    case 'apply': {
      const c = input.category!;
      return (
        <>
          <section className="border-b border-line bg-white">
            <div className="adz-container py-6">
              <nav className="text-sm text-slate" aria-label="breadcrumb">
                <a className="hover:text-indigo" href={pageHref(lang, 'home')}>
                  {t(lang, 'الرئيسية', 'Accueil')}
                </a>
                <span className="mx-2">/</span>
                <a className="hover:text-indigo" href={pageHref(lang, 'join')}>
                  {t(lang, 'انضم إلينا', 'Rejoignez-nous')}
                </a>
                <span className="mx-2">/</span>
                <span className="font-bold text-indigo">{lang === 'ar' ? c.nameAr : c.nameFr}</span>
              </nav>
            </div>
          </section>
          <FormEmbed categoryCode={c.code} />
        </>
      );
    }
    case '404':
      return (
        <section className="flex min-h-[60vh] items-center bg-mist py-16">
          <div className="adz-container max-w-xl">
            <div className="adz-card p-8 text-center md:p-12">
              <img src={LOGO} alt="AUBE DZ" width={164} height={36} className="mx-auto h-9 w-auto" />
              <p className="ltr mt-6 text-6xl font-extrabold text-indigo">404</p>
              <h1 className="mt-4 text-2xl">{t(lang, 'الصفحة غير موجودة', 'Page introuvable')}</h1>
              <p className="mt-2 text-lg font-bold text-turquoise-text" lang={lang === 'ar' ? 'fr' : 'ar'}>
                {lang === 'ar' ? 'Page introuvable' : 'الصفحة غير موجودة'}
              </p>
              <p className="mt-4 text-sm leading-7 text-slate">
                {t(lang, 'يبدو أن الرابط الذي اتبعته قد تغيّر أو لم يعد متاحا. يمكنك العودة إلى الصفحة الرئيسية.', 'Le lien suivi a peut-être changé ou n’est plus disponible. Vous pouvez revenir à l’accueil.')}
              </p>
              <a className="adz-btn adz-btn-primary mt-8" href={pageHref(lang, 'home')}>
                {t(lang, 'العودة إلى الرئيسية · Accueil', "Retour à l'accueil · الرئيسية")}
              </a>
            </div>
          </div>
        </section>
      );
    case 'maintenance':
      return <Maintenance site={site} lang={lang} />;
  }
}

/** Maintenance card (Stitch design), shown inside the normal header/footer. */
function Maintenance({ site, lang }: { site: RenderInput['site']; lang: Lang }) {
  const c = site.settings.contacts;
  return (
    <section className="flex min-h-[60vh] items-center justify-center bg-mist px-4 py-16">
      <div className="relative w-full max-w-xl overflow-hidden rounded-[14px] bg-night p-8 text-center text-white shadow-pop md:p-12">
        <div aria-hidden="true" className="pointer-events-none absolute -top-10 start-[-60px] h-[140%] w-[120px] rotate-[12deg] bg-[#16304f]" />
        <div className="relative">
          <img src={LOGO_NEG} alt="AUBE DZ" width={164} height={36} className="mx-auto h-9 w-auto" />
          <span className="mx-auto mt-8 grid h-12 w-12 place-items-center rounded-full border-[3px] border-turquoise text-turquoise" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17v3h3l5.3-5.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z" />
            </svg>
          </span>
          <h1 className="mt-5 text-2xl text-white">{t(lang, 'المنصة قيد التحديث حاليا', 'Plateforme en cours de mise à jour')}</h1>
          <p className="mt-2 text-lg font-bold text-turquoise" lang={lang === 'ar' ? 'fr' : 'ar'}>
            {lang === 'ar' ? 'Maintenance en cours' : 'المنصة قيد التحديث حاليا'}
          </p>
          <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-white/85">{lang === 'ar' ? site.settings.maintenanceMessage.ar : site.settings.maintenanceMessage.fr}</p>
          <a href={whatsappHref(c.whatsapp)} target="_blank" rel="noopener noreferrer" className="adz-btn adz-btn-accent mt-8">
            <span className="ltr">{c.phoneDz}</span>
          </a>
        </div>
      </div>
    </section>
  );
}

export function renderDocument(input: RenderInput): string {
  const { lang, site } = input;
  const a = clientAssets();
  const title =
    input.kind === 'page' || input.kind === 'preview'
      ? input.page!.doc.seoTitle || 'AUBE DZ'
      : input.kind === 'apply'
        ? `${lang === 'ar' ? input.category!.nameAr : input.category!.nameFr} — AUBE DZ`
        : input.kind === '404'
          ? t(lang, 'الصفحة غير موجودة — AUBE DZ', 'Page introuvable — AUBE DZ')
          : t(lang, 'صيانة — AUBE DZ', 'Maintenance — AUBE DZ');
  const description = input.page?.doc.seoDescription || (input.kind === 'apply' ? (lang === 'ar' ? input.category!.descriptionAr : input.category!.descriptionFr) : '');
  const body = renderToStaticMarkup(
    <SiteContext.Provider value={{ ...site, isEditing: false }}>
      <Shell site={site} path={input.path} alternates={input.alternates}>
        <Body input={input} />
      </Shell>
    </SiteContext.Provider>,
  );
  const canonical = input.publicUrl + input.path;
  const alt = Object.entries(input.alternates)
    .map(([l, u]) => `<link rel="alternate" hreflang="${l}" href="${esc(u!)}">`)
    .join('');
  const noindex = input.kind === 'preview' || input.kind === '404' || input.kind === 'maintenance';
  return `<!doctype html>
<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${description ? `<meta name="description" content="${esc(description)}">` : ''}
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(canonical)}">${alt}`}
<meta property="og:title" content="${esc(title)}">
${description ? `<meta property="og:description" content="${esc(description)}">` : ''}
<meta property="og:type" content="website">
<meta property="og:locale" content="${lang === 'ar' ? 'ar_DZ' : 'fr_DZ'}">
<meta property="og:image" content="${esc(input.publicUrl)}/assets/brand/og-image.png">
<meta name="theme-color" content="#1B1846">
<link rel="icon" type="image/svg+xml" href="/assets/brand/favicon.svg">
${a.css.map((c) => `<link rel="stylesheet" href="${c}">`).join('')}
<script type="module" src="${a.js}"></script>
</head>
<body>${body}</body>
</html>`;
}
